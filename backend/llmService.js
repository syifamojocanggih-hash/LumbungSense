import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENV_PATH = path.resolve(__dirname, '..', '.env');

function loadDotEnv() {
  if (!fs.existsSync(ENV_PATH)) return;
  try {
    const raw = fs.readFileSync(ENV_PATH, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
      if (key && process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  } catch {
    // abaikan jika .env tidak dapat dibaca
  }
}

loadDotEnv();

async function detectOllamaModel(ollamaUrl) {
  try {
    const res = await fetch(`${ollamaUrl}/api/tags`, { signal: AbortSignal.timeout(2000) });
    if (!res.ok) return null;
    const data = await res.json();
    const names = (data?.models || []).map((m) => m.name).filter(Boolean);
    if (names.length === 0) return null;
    // Utamakan model umum jika ada (hindari model fine-tune aplikasi lain bila ada alternatif)
    const preferred = names.find((n) => /qwen|llama|gemma|mistral|deepseek/i.test(n));
    return preferred || names[0];
  } catch {
    return null;
  }
}

export async function getLlmConfig() {
  loadDotEnv();
  const forcedProvider = String(process.env.LLM_PROVIDER || '').trim().toLowerCase();
  const geminiKey = String(process.env.GEMINI_API_KEY || '').trim();
  const geminiModel = String(process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();

  const openaiKey = String(process.env.LLM_API_KEY || '').trim();
  const openaiBase = String(process.env.LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const openaiModel = String(process.env.LLM_MODEL || 'gpt-4o-mini').trim();

  const ollamaUrl = String(process.env.OLLAMA_URL || 'http://127.0.0.1:11434').replace(/\/+$/, '');
  const configuredOllamaModel = String(process.env.OLLAMA_MODEL || '').trim();

  if (forcedProvider === 'gemini' || (!forcedProvider && geminiKey)) {
    return {
      ready: Boolean(geminiKey),
      provider: 'gemini',
      label: 'Gemini API',
      model: geminiModel,
      apiKey: geminiKey,
    };
  }

  if (forcedProvider === 'openai' || (!forcedProvider && openaiKey)) {
    return {
      ready: Boolean(openaiKey),
      provider: 'openai',
      label: 'OpenAI-Compatible API',
      model: openaiModel,
      baseUrl: openaiBase,
      apiKey: openaiKey,
    };
  }

  const detectedOllama = configuredOllamaModel || (await detectOllamaModel(ollamaUrl));
  if (forcedProvider === 'ollama' || detectedOllama) {
    return {
      ready: Boolean(detectedOllama),
      provider: 'ollama',
      label: 'Ollama Lokal',
      model: detectedOllama || 'belum-ada-model',
      baseUrl: ollamaUrl,
      isForeignHint: detectedOllama ? /campusflow/i.test(detectedOllama) : false,
    };
  }

  return {
    ready: false,
    provider: 'none',
    label: 'Belum dikonfigurasi',
    model: '',
  };
}

function summarizeStats(logs, rhAmbang) {
  if (!Array.isArray(logs) || logs.length === 0) return null;
  const mean = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
  const rhA = logs.map((r) => Number(r.rh_A)).filter(Number.isFinite);
  const rhB = logs.map((r) => Number(r.rh_B)).filter(Number.isFinite);
  const tA = logs.map((r) => Number(r.suhu_A)).filter(Number.isFinite);
  const tB = logs.map((r) => Number(r.suhu_B)).filter(Number.isFinite);

  const fmt = (n) => (Number.isFinite(n) ? Number(n.toFixed(2)) : null);
  const latest = logs[logs.length - 1];

  return {
    jumlahSampel: logs.length,
    sampelTerakhir: {
      timestamp: latest.timestamp,
      rhA: latest.rh_A,
      suhuA: latest.suhu_A,
      rhB: latest.rh_B,
      suhuB: latest.suhu_B,
      rssi: latest.RSSI,
      uptimeDetik: latest.uptime,
    },
    wadahA: rhA.length
      ? {
          rataRh: fmt(mean(rhA)),
          minRh: fmt(Math.min(...rhA)),
          maxRh: fmt(Math.max(...rhA)),
          rataSuhu: tA.length ? fmt(mean(tA)) : null,
          persenDiAtasAmbang: Math.round((rhA.filter((v) => v > rhAmbang).length / rhA.length) * 100),
        }
      : null,
    wadahB: rhB.length
      ? {
          rataRh: fmt(mean(rhB)),
          minRh: fmt(Math.min(...rhB)),
          maxRh: fmt(Math.max(...rhB)),
          rataSuhu: tB.length ? fmt(mean(tB)) : null,
          persenDiAtasAmbang: Math.round((rhB.filter((v) => v > rhAmbang).length / rhB.length) * 100),
        }
      : null,
  };
}

export function buildSystemPrompt({ db, decision, evaluation, bmkg }) {
  const rhAmbang = Number(db.config?.rhAmbang ?? 70);
  const deltaMin = Number(db.config?.deltaMin ?? 4);
  const stats = summarizeStats(db.logs, rhAmbang);

  const contextPayload = {
    statusDataset: db.isSampleDataset ? 'DATA_CONTOH_AWAL (belum data sensor live)' : 'DATA_SENSOR_NYATA',
    konfigurasi: {
      rhAmbang,
      deltaMin,
      intervalDetik: db.config?.sampleIntervalSec ?? 60,
      durasiUjiJam: db.config?.experimentHours ?? 1,
      modeKoneksi: db.config?.connectionMode ?? 'local',
    },
    keputusanBackendSaatIni: decision,
    bmkg: bmkg
      ? {
          lokasi: bmkg.locationLabel || bmkg.adm4,
          rhLuar: bmkg.rhLuar,
          suhuLuar: bmkg.suhuLuar,
          kondisi: bmkg.kondisi,
          hujan: bmkg.hujan,
          usiaMenit: bmkg.usiaMenit,
        }
      : null,
    statistikSensor: stats,
    evaluasiModelML: evaluation
      ? {
          jumlahTitikUji: evaluation.sampleEvaluated,
          model: evaluation.models,
          olsParams: evaluation.olsParams,
          proyeksi60m: evaluation.projection60m,
        }
      : null,
    aksiTerbaru: (db.actions || []).slice(0, 6).map((a) => ({
      waktu: a.waktu,
      node: a.node,
      aksi: a.aksi,
      sumber: a.sumber,
      catatan: a.catatan,
    })),
    gangguanTerbaru: (db.incidents || []).slice(0, 5),
  };

  return `Kamu adalah AI BungSense, asisten cerdas mikro-iklim & AIoT untuk proyek LumbungSense (ahli penyimpanan pasca-panen beras, gabah, dan jagung).
Jawab selalu dalam Bahasa Indonesia yang ramah, ringkas, jelas, objektif, dan mudah dipahami petugas jaga maupun juri kompetisi Inovastra-Ku.

ATURAN WAJIB:
1. HANYA gunakan angka yang ada di KONTEKS DATA AKTUAL di bawah ini. Jangan pernah mengarang pembacaan sensor atau memalsukan hasil eksperimen.
2. Jika statusDataset bernilai DATA_CONTOH_AWAL, selalu ingatkan bahwa angka masih contoh awal.
3. Jangan mengklaim mengambil alih kendali servo otomatis; keputusan fisik tetap mengikuti aturan deterministik backend (ambang RH, selisih Delta terhadap RH luar BMKG, dan status hujan).
4. Berikan saran praktis & alasan ilmiah singkat (misal risiko jamur/bau apek pada RH tinggi > 70% dan mengapa ventilasi saat udara luar lebih lembap/hujan justru memperburuk kelembapan).
5. Saat menjawab poin-poin, gunakan format daftar bernomor (1., 2., 3.) agar mudah dibaca. Hindari simbol em dash.

KONTEKS DATA AKTUAL:
${JSON.stringify(contextPayload, null, 2)}`;
}

export async function generateLlmReply({ systemPrompt, messages }) {
  const cfg = await getLlmConfig();
  if (!cfg.ready) {
    throw new Error(
      'LLM belum dikonfigurasi. Isi GEMINI_API_KEY di file .env (rekomendasi) atau jalankan Ollama dengan model umum (mis. qwen2.5:7b).'
    );
  }

  if (cfg.provider === 'gemini') {
    const contents = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(m.content || '') }],
    }));

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: { temperature: 0.3, maxOutputTokens: 700 },
        }),
        signal: AbortSignal.timeout(30000),
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error?.message || `Gemini API mengembalikan HTTP ${res.status}.`);
    }
    const text = (data?.candidates?.[0]?.content?.parts || [])
      .map((p) => p.text || '')
      .join('')
      .trim();
    if (!text) throw new Error('Gemini tidak mengembalikan teks jawaban.');
    return { text, provider: cfg.provider, label: cfg.label, model: cfg.model };
  }

  if (cfg.provider === 'openai') {
    const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: cfg.model,
        temperature: 0.3,
        max_tokens: 700,
        messages: [{ role: 'system', content: systemPrompt }, ...messages],
      }),
      signal: AbortSignal.timeout(30000),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error?.message || `API LLM mengembalikan HTTP ${res.status}.`);
    }
    const text = String(data?.choices?.[0]?.message?.content || '').trim();
    if (!text) throw new Error('API LLM tidak mengembalikan teks jawaban.');
    return { text, provider: cfg.provider, label: cfg.label, model: cfg.model };
  }

  // Ollama lokal
  const res = await fetch(`${cfg.baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: cfg.model,
      stream: false,
      options: { temperature: 0.3 },
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
    }),
    signal: AbortSignal.timeout(45000),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Ollama mengembalikan HTTP ${res.status}.`);
  }
  const text = String(data?.message?.content || '').trim();
  if (!text) throw new Error('Ollama tidak mengembalikan teks jawaban.');
  return { text, provider: cfg.provider, label: cfg.label, model: cfg.model };
}
