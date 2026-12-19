import { useMemo, useState } from 'react';

const PAGE_SIZE = 10;

const FILTERS = [
  { id: 'all', label: 'Semua' },
  { id: 'hujan', label: 'Prakiraan Hujan' },
  { id: 'servo', label: 'Buka / Tutup Servo' },
  { id: 'suhu', label: 'Kenaikan Suhu' },
];

const TEMP_SENSITIVITY_OPTIONS = [
  { value: 0.5, label: '+0.5°C' },
  { value: 0.8, label: '+0.8°C' },
  { value: 1.2, label: '+1.2°C' },
];

function parseDateWib(raw) {
  if (!raw) return null;
  const s = String(raw).trim();
  let normalized = s.includes(' ') && !s.includes('T') ? s.replace(' ', 'T') : s;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(normalized)) {
    normalized = `${normalized}+07:00`;
  }
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d;
}

function parseSortableTime(raw) {
  if (!raw) return 0;
  const d = parseDateWib(raw);
  if (d) return d.getTime();
  const m = String(raw).match(/(\d{1,2})[:.](\d{2})/);
  if (m) {
    const now = new Date();
    now.setHours(Number(m[1]), Number(m[2]), 0, 0);
    return now.getTime();
  }
  return 0;
}

function formatJamWib(raw) {
  if (!raw) return '-';
  const s = String(raw).trim();
  const d = parseDateWib(s);
  if (d && (s.includes('T') || s.includes('-'))) {
    const hhmm = d.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Jakarta',
    });
    return `${hhmm} WIB`;
  }
  const m = s.match(/(\d{1,2})[:.](\d{2})/);
  if (m) return `${m[1].padStart(2, '0')}.${m[2]} WIB`;
  return s;
}

function formatTanggalPendek(raw) {
  if (!raw) return '';
  const s = String(raw).trim();
  const d = parseDateWib(s);
  if (!d || !(s.includes('T') || s.includes('-'))) return '';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Jakarta',
  });
}

function detectTempSpikes(rows, stepThreshold = 0.8) {
  if (!Array.isArray(rows) || rows.length < 2) return [];
  const winThreshold = Number((stepThreshold + 0.4).toFixed(1));
  const spikes = [];
  let lastSpikeIdxA = -999;
  let lastSpikeIdxB = -999;

  for (let i = 1; i < rows.length; i++) {
    const lookbackIdx = Math.max(0, i - 5);
    const curr = rows[i];
    const prevStep = rows[i - 1];
    const prevWin = rows[lookbackIdx];

    const diffStepA = Number(curr.suhuA) - Number(prevStep.suhuA);
    const diffWinA = Number(curr.suhuA) - Number(prevWin.suhuA);
    const maxDiffA = Math.max(diffStepA, diffWinA);

    if (
      Number.isFinite(maxDiffA) &&
      (diffStepA >= stepThreshold || diffWinA >= winThreshold) &&
      i - lastSpikeIdxA >= 5
    ) {
      const baseTemp = diffStepA >= stepThreshold ? Number(prevStep.suhuA) : Number(prevWin.suhuA);
      const baseTime = diffStepA >= stepThreshold ? prevStep.waktu : prevWin.waktu;
      spikes.push({
        id: `suhu-a-${curr.id ?? i}`,
        category: 'suhu',
        timestamp: parseSortableTime(curr.rawTimestamp || curr.waktu),
        waktu: formatJamWib(curr.rawTimestamp || curr.waktu),
        tanggal: formatTanggalPendek(curr.rawTimestamp),
        sumber: 'Wadah A',
        status: 'Suhu Naik',
        tone: 'warn',
        pelaku: 'Sensor DHT22',
        keterangan: `Suhu naik drastis +${maxDiffA.toFixed(1)}°C (${baseTemp.toFixed(1)}°C pukul ${baseTime} ke ${Number(curr.suhuA).toFixed(1)}°C).`,
      });
      lastSpikeIdxA = i;
    }

    const diffStepB = Number(curr.suhuB) - Number(prevStep.suhuB);
    const diffWinB = Number(curr.suhuB) - Number(prevWin.suhuB);
    const maxDiffB = Math.max(diffStepB, diffWinB);

    if (
      Number.isFinite(maxDiffB) &&
      (diffStepB >= stepThreshold || diffWinB >= winThreshold) &&
      i - lastSpikeIdxB >= 5
    ) {
      const baseTemp = diffStepB >= stepThreshold ? Number(prevStep.suhuB) : Number(prevWin.suhuB);
      const baseTime = diffStepB >= stepThreshold ? prevStep.waktu : prevWin.waktu;
      spikes.push({
        id: `suhu-b-${curr.id ?? i}`,
        category: 'suhu',
        timestamp: parseSortableTime(curr.rawTimestamp || curr.waktu),
        waktu: formatJamWib(curr.rawTimestamp || curr.waktu),
        tanggal: formatTanggalPendek(curr.rawTimestamp),
        sumber: 'Wadah B',
        status: 'Suhu Naik',
        tone: 'warn',
        pelaku: 'Sensor DHT22',
        keterangan: `Suhu naik drastis +${maxDiffB.toFixed(1)}°C (${baseTemp.toFixed(1)}°C pukul ${baseTime} ke ${Number(curr.suhuB).toFixed(1)}°C).`,
      });
      lastSpikeIdxB = i;
    }
  }

  return spikes;
}

export default function LogAuditTab({
  bmkg,
  actionLogs,
  rows,
  incidents,
  nodeInput,
  setNodeInput,
  aksiInput,
  setAksiInput,
  catatanInput,
  setCatatanInput,
  onAddAction,
  onExportCsv,
}) {
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [showManualForm, setShowManualForm] = useState(false);
  const [tempThreshold, setTempThreshold] = useState(0.8);

  const auditEntries = useMemo(() => {
    const items = [];

    // 1. Prakiraan Hujan BMKG (jam potensi hujan pemicu kelembapan)
    const nowMs = Date.now();
    const slots = Array.isArray(bmkg?.slots) ? bmkg.slots : [];
    const rainSlots = slots.filter((s) =>
      String(s?.kondisi || '').toLowerCase().includes('hujan')
    );

    if (rainSlots.length > 0) {
      rainSlots.forEach((slot, idx) => {
        const slotMs = parseSortableTime(slot.waktuSlot);
        const rhTxt = Number.isFinite(Number(slot.rhLuar)) ? `RH luar ${slot.rhLuar}%` : '';
        const tTxt = Number.isFinite(Number(slot.suhuLuar)) ? `Suhu ${slot.suhuLuar}°C` : '';
        const extra = [rhTxt, tTxt].filter(Boolean).join(', ');
        const statusWaktu =
          slotMs > nowMs + 15 * 60 * 1000
            ? 'akan terjadi'
            : Math.abs(slotMs - nowMs) <= 90 * 60 * 1000
              ? 'sedang/dekat'
              : 'prakiraan sebelumnya';
        items.push({
          id: `bmkg-rain-${slot.waktuSlot || idx}`,
          category: 'hujan',
          timestamp: slotMs,
          waktu: formatJamWib(slot.waktuSlot),
          tanggal: formatTanggalPendek(slot.waktuSlot),
          sumber: 'BMKG',
          status: 'Hujan',
          tone: 'rain',
          pelaku: 'Prakiraan BMKG',
          keterangan: `${slot.kondisi} (${statusWaktu}) pukul ${formatJamWib(slot.waktuSlot)}${extra ? ` (${extra})` : ''}. Berpotensi menaikkan kelembapan jika wadah dibuka.`,
        });
      });
    } else if (bmkg?.hujan) {
      items.push({
        id: 'bmkg-rain-current',
        category: 'hujan',
        timestamp: parseSortableTime(bmkg.waktuSlot) || nowMs,
        waktu: formatJamWib(bmkg.waktuSlot),
        tanggal: formatTanggalPendek(bmkg.waktuSlot),
        sumber: 'BMKG',
        status: 'Hujan',
        tone: 'rain',
        pelaku: 'Prakiraan BMKG',
        keterangan: `${bmkg.kondisi || 'Hujan'} (RH luar ${bmkg.rhLuar ?? '-'}%). Tahan bukaan wadah agar udara lembap tidak masuk.`,
      });
    }

    // 2. Buka / Tutup Servo & Aksi Sistem
    (actionLogs || []).forEach((act, idx) => {
      const upperAksi = String(act.aksi || '').toUpperCase();
      const isOpen = upperAksi.includes('BUKA');
      items.push({
        id: `servo-${act.id ?? idx}`,
        category: 'servo',
        timestamp: parseSortableTime(act.timestamp || act.waktu),
        waktu: formatJamWib(act.timestamp || act.waktu),
        tanggal: formatTanggalPendek(act.timestamp),
        sumber: act.node || 'Wadah B',
        status: isOpen ? 'BUKA' : 'TUTUP',
        tone: isOpen ? 'open' : 'closed',
        pelaku: act.pencatat || 'Sistem',
        keterangan: act.catatan || `Aksi ${act.aksi} pada ${act.node}.`,
      });
    });

    // 3. Kenaikan Suhu Drastis dari Sensor (ambang dinamis)
    detectTempSpikes(rows, tempThreshold).forEach((s) => items.push(s));

    // 4. Catatan Gangguan Lama (jika ada tersimpan di DB)
    (incidents || []).forEach((inc, idx) => {
      items.push({
        id: `inc-${inc.id ?? idx}`,
        category: 'suhu',
        timestamp: parseSortableTime(inc.timestamp || inc.waktu),
        waktu: formatJamWib(inc.timestamp || inc.waktu),
        tanggal: formatTanggalPendek(inc.timestamp),
        sumber: 'Sistem',
        status: 'Catatan',
        tone: 'closed',
        pelaku: 'Petugas',
        keterangan: inc.keterangan || '',
      });
    });

    // Urutkan terbaru di atas (timestamp terbesar dulu)
    return items.sort((a, b) => b.timestamp - a.timestamp);
  }, [bmkg, actionLogs, rows, incidents, tempThreshold]);

  const counts = useMemo(
    () => ({
      all: auditEntries.length,
      hujan: auditEntries.filter((e) => e.category === 'hujan').length,
      servo: auditEntries.filter((e) => e.category === 'servo').length,
      suhu: auditEntries.filter((e) => e.category === 'suhu').length,
    }),
    [auditEntries]
  );

  const filtered = useMemo(
    () => (filter === 'all' ? auditEntries : auditEntries.filter((e) => e.category === filter)),
    [auditEntries, filter]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(startIdx, startIdx + PAGE_SIZE);
  const endIdx = Math.min(startIdx + pageItems.length, filtered.length);

  const badgeClass = (tone) => {
    switch (tone) {
      case 'rain':
        return 'bg-[#EDF3F7] text-[#2C4B66] border border-[#CBD8E2]';
      case 'open':
        return 'bg-[#FFF9EE] text-[#9A630A] border border-[#E8C98E]';
      case 'warn':
        return 'bg-[#FDF6F2] text-[#C05621] border border-[#E5BFB0]';
      default:
        return 'bg-[#F5F2EB] text-[#555852] border border-[#E5E0D5]';
    }
  };

  const handleFormSubmit = async (e) => {
    await onAddAction(e);
    setShowManualForm(false);
    setPage(1);
  };

  const handleExportFilteredAudit = () => {
    if (filtered.length === 0) {
      if (onExportCsv) onExportCsv();
      return;
    }
    const header = 'waktu,tanggal,sumber,peristiwa,pencatat,keterangan';
    const esc = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const body = filtered
      .map((r) => [r.waktu, r.tanggal, r.sumber, r.status, r.pelaku, r.keterangan].map(esc).join(','))
      .join('\n');
    const blob = new Blob([`${header}\n${body}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `log_audit_${filter}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-label="Log audit sistem" className="space-y-5">
      {/* Ringkasan Kategori Audit */}
      <div className="grid gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border border-[#E5E0D5] bg-white p-5 shadow-[0_1px_2px_rgba(22,24,21,0.03)]">
          <p className="text-xs font-medium text-[#555852]">Prakiraan Hujan (BMKG)</p>
          <p className="mt-1.5 text-2xl leading-none font-extrabold text-[#2C4B66] tabular-nums">
            {counts.hujan}
            <span className="ml-1 text-xs font-semibold text-[#555852]">slot</span>
          </p>
        </article>
        <article className="rounded-2xl border border-[#E5E0D5] bg-white p-5 shadow-[0_1px_2px_rgba(22,24,21,0.03)]">
          <p className="text-xs font-medium text-[#555852]">Aksi Buka / Tutup Servo</p>
          <p className="mt-1.5 text-2xl leading-none font-extrabold text-[#161815] tabular-nums">
            {counts.servo}
            <span className="ml-1 text-xs font-semibold text-[#555852]">kali</span>
          </p>
        </article>
        <article className="rounded-2xl border border-[#E5E0D5] bg-white p-5 shadow-[0_1px_2px_rgba(22,24,21,0.03)]">
          <p className="text-xs font-medium text-[#555852]">Kenaikan Suhu Drastis</p>
          <p className="mt-1.5 text-2xl leading-none font-extrabold text-[#C05621] tabular-nums">
            {counts.suhu}
            <span className="ml-1 text-xs font-semibold text-[#555852]">kejadian</span>
          </p>
        </article>
      </div>

      {/* Tabel Utama Log Audit */}
      <div className="overflow-hidden rounded-2xl border border-[#E5E0D5] bg-white shadow-[0_1px_2px_rgba(22,24,21,0.03)]">
        <div className="flex flex-col justify-between gap-3 border-b border-[#EFECE4] px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h1 className="text-[15px] font-bold tracking-tight text-[#161815]">
              Log Audit
            </h1>
            <p className="mt-0.5 text-xs text-[#555852]">
              Otomatis mengikuti data live BMKG, servo, dan sensor DHT22 (sinkron real-time).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowManualForm((v) => !v)}
              className="min-h-[34px] cursor-pointer rounded-xl border border-[#D4CEC0] bg-white px-3.5 text-xs font-semibold text-[#161815] transition-colors hover:border-[#161815] hover:bg-[#FBF9F5]"
            >
              {showManualForm ? 'Tutup Form' : '+ Catat Aksi'}
            </button>
            {filtered.length > 0 && (
              <button
                type="button"
                onClick={handleExportFilteredAudit}
                className="min-h-[34px] cursor-pointer rounded-xl border border-[#D4CEC0] bg-white px-3.5 text-xs font-semibold text-[#161815] transition-colors hover:border-[#161815] hover:bg-[#FBF9F5]"
              >
                Ekspor CSV
              </button>
            )}
          </div>
        </div>

        {/* Form Tambah Aksi Manual (opsional, tersembunyi agar tampilan bersih) */}
        {showManualForm && (
          <form
            onSubmit={handleFormSubmit}
            className="grid gap-3 border-b border-[#EFECE4] bg-[#FBF9F5] px-5 py-4 sm:grid-cols-4 sm:px-6"
          >
            <select
              value={nodeInput}
              onChange={(e) => setNodeInput(e.target.value)}
              aria-label="Pilih wadah"
              className="min-h-[40px] rounded-xl border border-[#E5E0D5] bg-white px-3 text-xs font-semibold text-[#161815] focus:border-[#C58315] focus:outline-none"
            >
              <option value="Wadah A">Wadah A</option>
              <option value="Wadah B">Wadah B</option>
            </select>
            <select
              value={aksiInput}
              onChange={(e) => setAksiInput(e.target.value)}
              aria-label="Pilih tindakan"
              className="min-h-[40px] rounded-xl border border-[#E5E0D5] bg-white px-3 text-xs font-semibold text-[#161815] focus:border-[#C58315] focus:outline-none"
            >
              <option value="BUKA">BUKA</option>
              <option value="TUTUP">TUTUP</option>
            </select>
            <input
              type="text"
              value={catatanInput}
              onChange={(e) => setCatatanInput(e.target.value)}
              placeholder="Catatan singkat..."
              className="min-h-[40px] rounded-xl border border-[#E5E0D5] bg-white px-3.5 text-xs text-[#161815] placeholder:text-[#8A867C] focus:border-[#C58315] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-xl bg-[#161815] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#C58315]"
            >
              Simpan
            </button>
          </form>
        )}

        {/* Filter Kategori & Sensitivitas Lonjakan Suhu */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE4] px-5 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            {FILTERS.map((f) => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setFilter(f.id);
                    setPage(1);
                  }}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#161815] text-white'
                      : 'bg-[#F5F2EB] text-[#555852] hover:bg-[#EAE5D9] hover:text-[#161815]'
                  }`}
                >
                  {f.label}{' '}
                  <span className={active ? 'text-[#E5E0D5]' : 'text-[#8A867C]'}>
                    ({counts[f.id]})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 text-[11px]">
            <span className="font-medium text-[#555852]">Batas lonjakan suhu:</span>
            <div className="inline-flex rounded-lg border border-[#E5E0D5] bg-[#FBF9F5] p-0.5">
              {TEMP_SENSITIVITY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setTempThreshold(opt.value);
                    setPage(1);
                  }}
                  className={`cursor-pointer rounded-md px-2 py-0.5 font-semibold tabular-nums transition-colors ${
                    tempThreshold === opt.value
                      ? 'bg-[#C05621] text-white'
                      : 'text-[#555852] hover:text-[#161815]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Isi Tabel */}
        {pageItems.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-[#555852]">
            Belum ada kejadian audit pada kategori ini.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs sm:text-[13px]">
              <thead className="border-b border-[#E5E0D5] bg-[#FBF9F5] text-[11px] font-semibold tracking-wider text-[#555852] uppercase">
                <tr>
                  <th className="px-5 py-3 sm:px-6">Waktu</th>
                  <th className="px-4 py-3">Sumber</th>
                  <th className="px-4 py-3">Peristiwa</th>
                  <th className="px-4 py-3">Pencatat</th>
                  <th className="px-5 py-3 sm:px-6">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4]">
                {pageItems.map((entry) => (
                  <tr key={entry.id} className="transition-colors hover:bg-[#FBF9F5]">
                    <td className="px-5 py-3.5 whitespace-nowrap sm:px-6">
                      <span className="block font-semibold text-[#161815] tabular-nums">
                        {entry.waktu}
                      </span>
                      {entry.tanggal && (
                        <span className="block text-[11px] text-[#8A867C]">{entry.tanggal}</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-medium whitespace-nowrap text-[#343631]">
                      {entry.sumber}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeClass(entry.tone)}`}
                      >
                        {entry.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-[#555852]">
                      {entry.pelaku}
                    </td>
                    <td className="px-5 py-3.5 leading-relaxed text-[#343631] sm:px-6">
                      {entry.keterangan}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination (Maks 10 per halaman) */}
        {filtered.length > PAGE_SIZE && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFECE4] bg-[#FBF9F5] px-5 py-3.5 sm:px-6">
            <p className="text-xs text-[#555852] tabular-nums">
              Menampilkan <strong className="text-[#161815]">{startIdx + 1}</strong> hingga{' '}
              <strong className="text-[#161815]">{endIdx}</strong> dari{' '}
              <strong className="text-[#161815]">{filtered.length}</strong> kejadian
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Halaman sebelumnya"
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#D4CEC0] bg-white px-3 text-xs font-semibold text-[#161815] transition-colors hover:border-[#161815] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M15 18l-6-6 6-6" />
                </svg>
                <span>Sebelumnya</span>
              </button>
              <span className="px-2 text-xs font-bold text-[#161815] tabular-nums">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Halaman berikutnya"
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#D4CEC0] bg-white px-3 text-xs font-semibold text-[#161815] transition-colors hover:border-[#161815] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span>Berikutnya</span>
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
