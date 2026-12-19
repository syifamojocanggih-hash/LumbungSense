import React, { useEffect, useMemo, useRef, useState } from 'react';
import { apiClient } from '../../utils/apiClient';

const STORAGE_SESSIONS_PREFIX = 'lumbungsense_bungsense_history_v1';
const STORAGE_ACTIVE_PREFIX = 'lumbungsense_bungsense_active_v1';
const STORAGE_WIDTH_KEY = 'lumbungsense_bungsense_sidebar_width_v1';
const MAX_SAVED_SESSIONS = 20;

const CHAT_RECOMMENDATIONS = [
  {
    id: 'rec-1',
    icon: 'decision',
    category: 'REKOMENDASI',
    prompt: 'Kenapa Wadah B disarankan tutup atau buka saat ini?',
  },
  {
    id: 'rec-2',
    icon: 'compare',
    category: 'PERBANDINGAN',
    prompt: 'Bandingkan kelembapan Wadah A dan Wadah B berdasarkan data terbaru',
  },
  {
    id: 'rec-3',
    icon: 'shield',
    category: 'RISIKO',
    prompt: 'Apa risiko jamur atau bau apek pada suhu dan RH komoditas saat ini?',
  },
  {
    id: 'rec-4',
    icon: 'trend',
    category: 'PREDIKSI',
    prompt: 'Model prediksi mana yang paling akurat dan bagaimana proyeksi 60 menit ke depan?',
  },
  {
    id: 'rec-5',
    icon: 'doc',
    category: 'LAPORAN',
    spanFull: true,
    prompt: 'Buat ringkasan analisis mikro-iklim singkat untuk bahan laporan BAB IV',
  },
];

function Icon({ name, className = 'w-4 h-4' }) {
  switch (name) {
    case 'sparkle':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
          <path d="M19 15l.7 1.8L21.5 17.5l-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7L19 15z" />
        </svg>
      );
    case 'box':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
          <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
        </svg>
      );
    case 'cloud':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
        </svg>
      );
    case 'activity':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 12h4l3-7 4 14 3-7h4" />
        </svg>
      );
    case 'shield':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case 'decision':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 18h6m-5 3h4M12 3a6 6 0 0 0-3.8 10.6c.7.6 1.3 1.5 1.5 2.4h4.6c.2-.9.8-1.8 1.5-2.4A6 6 0 0 0 12 3Z" />
        </svg>
      );
    case 'compare':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 20V10M12 20V4M6 20v-6" />
        </svg>
      );
    case 'trend':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
          <polyline points="16 7 22 7 22 13" />
        </svg>
      );
    case 'doc':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
          <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" />
        </svg>
      );
    case 'arrowRight':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12h14m-6-6 6 6-6 6" />
        </svg>
      );
    case 'arrowLeft':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 12H5m6 6-6-6 6-6" />
        </svg>
      );
    case 'panelLeft':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="M9 3v18" />
        </svg>
      );
    case 'reset':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5" />
        </svg>
      );
    case 'plus':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    case 'msg':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" />
        </svg>
      );
    case 'trash':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
        </svg>
      );
    case 'close':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      );
    default:
      return null;
  }
}

function getScopedKey(prefix, user) {
  const uid = String(user?.email || user?.id || 'guest').toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  return `${prefix}_${uid}`;
}

function loadSessions(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveSessions(key, sessions) {
  try {
    localStorage.setItem(key, JSON.stringify(sessions.slice(0, MAX_SAVED_SESSIONS)));
  } catch {
    // abaikan jika kuota storage penuh
  }
}

function createSessionId() {
  return `ls-chat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function deriveTitle(msgs) {
  const firstUser = msgs.find((m) => m.role === 'user')?.content?.trim();
  if (!firstUser) return 'Obrolan AI BungSense';
  return firstUser.length > 48 ? `${firstUser.slice(0, 48)}...` : firstUser;
}

function formatSessionDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  });
}

function renderInlineBold(text) {
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-bold text-[#161815]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={i}>{part.replace(/\*\*/g, '')}</React.Fragment>;
  });
}

function renderFormattedText(rawText) {
  const normalized = String(rawText || '')
    .replace(/\r\n/g, '\n')
    .replace(/([:.!?])\s+(\d+\.\s+)/g, '$1\n$2')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const blocks = normalized.split(/\n+/);
  return (
    <div className="space-y-2 leading-relaxed">
      {blocks.map((block, idx) => {
        const trimmed = block.trim();
        if (!trimmed) return null;
        const isNumberedItem = /^\d+\.\s+/.test(trimmed);
        const isBulletItem = /^[-*]\s+/.test(trimmed);
        if (isBulletItem) {
          return (
            <p key={idx} className="border-l-2 border-[#E8C98E] py-0.5 pl-3">
              {renderInlineBold(trimmed.replace(/^[-*]\s+/, ''))}
            </p>
          );
        }
        return (
          <p key={idx} className={isNumberedItem ? 'border-l-2 border-[#E8C98E] py-0.5 pl-3' : ''}>
            {renderInlineBold(trimmed)}
          </p>
        );
      })}
    </div>
  );
}

function inferActionRoute(text) {
  if (!text) return null;
  if (/mae|rmse|ols|prediksi|bmkg|csv|target t4|validitas/i.test(text)) {
    return { target: 'data', label: 'Buka Data & BMKG' };
  }
  if (/servo|buka wadah|tutup wadah|keputusan saat ini/i.test(text)) {
    return { target: 'live', label: 'Buka Pemantauan Live' };
  }
  if (/catat aksi|log aksi|petugas jaga/i.test(text)) {
    return { target: 'aksi', label: 'Buka Log Aksi' };
  }
  return null;
}

export default function AiBungSenseTab({
  user,
  rows,
  latest,
  metrics,
  bmkg,
  rhAmbang,
  deltaMin,
  shouldOpenB,
  saranAlasan,
  onNavigateTab,
}) {
  const firstName = String(user?.name || 'Petugas').trim().split(/\s+/)[0];
  const sessionsKey = useMemo(() => getScopedKey(STORAGE_SESSIONS_PREFIX, user), [user]);
  const activeKey = useMemo(() => getScopedKey(STORAGE_ACTIVE_PREFIX, user), [user]);

  const [sessions, setSessions] = useState(() => loadSessions(sessionsKey));
  const [activeSessionId, setActiveSessionId] = useState(() => createSessionId());
  const [messages, setMessages] = useState([]);
  const [isFullChatMode, setIsFullChatMode] = useState(false);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [showSlowNotice, setShowSlowNotice] = useState(false);

  const [showHistoryPanel, setShowHistoryPanel] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    try {
      const saved = Number(localStorage.getItem(STORAGE_WIDTH_KEY));
      if (Number.isFinite(saved) && saved >= 200 && saved <= 440) return saved;
    } catch {
      // abaikan
    }
    return 272;
  });
  const [isResizingSidebar, setIsResizingSidebar] = useState(false);
  const [isDesktopViewport, setIsDesktopViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  const splitRef = useRef(null);
  const chatEndRef = useRef(null);

  useEffect(() => {
    setSessions(loadSessions(sessionsKey));
  }, [sessionsKey]);

  useEffect(() => {
    const onResize = () => setIsDesktopViewport(window.innerWidth >= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!isResizingSidebar) return;
    const onMouseMove = (e) => {
      const rect = splitRef.current?.getBoundingClientRect();
      if (!rect) return;
      const next = Math.min(440, Math.max(200, Math.round(e.clientX - rect.left)));
      setSidebarWidth(next);
    };
    const onMouseUp = () => setIsResizingSidebar(false);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [isResizingSidebar]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_WIDTH_KEY, String(sidebarWidth));
    } catch {
      // abaikan
    }
  }, [sidebarWidth]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  useEffect(() => {
    if (!isTyping) {
      setShowSlowNotice(false);
      return;
    }
    const t = setTimeout(() => setShowSlowNotice(true), 3200);
    return () => clearTimeout(t);
  }, [isTyping]);

  const persistSession = (sessionId, nextMsgs) => {
    if (!nextMsgs.length) return;
    try {
      localStorage.setItem(activeKey, sessionId);
    } catch {
      // abaikan
    }
    setSessions((prev) => {
      const updated = {
        id: sessionId,
        title: deriveTitle(nextMsgs),
        updatedAt: new Date().toISOString(),
        messages: nextMsgs,
      };
      const next = [updated, ...prev.filter((s) => s.id !== sessionId)].slice(0, MAX_SAVED_SESSIONS);
      saveSessions(sessionsKey, next);
      return next;
    });
  };

  const sessionTimestampLabel = useMemo(() => {
    return new Date()
      .toLocaleString('id-ID', {
        day: 'numeric',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Jakarta',
      })
      .toUpperCase();
  }, []);

  const handleResetSession = () => {
    setActiveSessionId(createSessionId());
    setMessages([]);
    setIsFullChatMode(false);
    setInputText('');
    setIsTyping(false);
    try {
      localStorage.removeItem(activeKey);
    } catch {
      // abaikan
    }
  };

  const handleSelectSession = (session) => {
    setActiveSessionId(session.id);
    setMessages(session.messages || []);
    setIsFullChatMode(true);
    if (!isDesktopViewport) setShowHistoryPanel(false);
    try {
      localStorage.setItem(activeKey, session.id);
    } catch {
      // abaikan
    }
  };

  const handleDeleteSession = (sessionId, e) => {
    e.stopPropagation();
    setSessions((prev) => {
      const next = prev.filter((s) => s.id !== sessionId);
      saveSessions(sessionsKey, next);
      return next;
    });
    if (sessionId === activeSessionId) {
      handleResetSession();
    }
  };

  const sendMessage = async (promptText, { isSummary = false } = {}) => {
    const cleanText = String(promptText || '').trim();
    if (!cleanText || isTyping) return;

    const startingFresh = !isFullChatMode && messages.length > 0;
    const targetSessionId = startingFresh ? createSessionId() : activeSessionId;
    if (startingFresh) setActiveSessionId(targetSessionId);

    const baseMessages = startingFresh ? [] : messages;
    const recentHistory = baseMessages
      .filter((m) => !m.isError)
      .slice(-8)
      .map((m) => ({
        role: m.role,
        content: String(m.content || '').slice(0, 1200),
      }));

    const userMsg = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: cleanText,
    };
    const withUser = [...baseMessages, userMsg];

    setInputText('');
    setMessages(withUser);
    setIsFullChatMode(true);
    setIsTyping(true);
    persistSession(targetSessionId, withUser);

    try {
      const res = isSummary
        ? await apiClient.llmAnalyze()
        : await apiClient.llmChat(cleanText, recentHistory);

      const replyMsg = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: String(res?.text || '').trim() || 'Server tidak mengembalikan teks jawaban.',
        meta: res?.label ? `${res.label}${res.model ? ` (${res.model})` : ''}` : undefined,
      };
      const nextMsgs = [...withUser, replyMsg];
      setMessages(nextMsgs);
      persistSession(targetSessionId, nextMsgs);
    } catch (err) {
      const errMsg = {
        id: `err-${Date.now()}`,
        role: 'assistant',
        isError: true,
        content:
          err?.message ||
          'AI BungSense belum terhubung ke penyedia LLM. Isi GEMINI_API_KEY di file .env lalu muat ulang backend.',
      };
      const nextMsgs = [...withUser, errMsg];
      setMessages(nextMsgs);
      persistSession(targetSessionId, nextMsgs);
    } finally {
      setIsTyping(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!inputText.trim() || isTyping) return;
    void sendMessage(inputText.trim());
  };

  const isChatting = isFullChatMode && messages.length > 0;

  return (
    <div className="w-full space-y-6 pb-8 font-sans">
      {/* 1. TOP PAGE HEADER (Reference: CampusFlow CoachView) */}
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-[#161815] sm:text-3xl">
          Tanya kondisi lumbungmu.
        </h2>
        <p className="mt-1.5 text-sm text-[#555852]">
          Diskusikan data sensor aktual, cuaca BMKG, dan proyeksi model bersama AI BungSense.
        </p>
      </div>

      {/* 2. FULL-WIDTH CHAT PANEL */}
      <div className="flex w-full flex-col overflow-hidden rounded-2xl border border-[#E5E0D5] bg-white shadow-[0_1px_2px_rgba(22,24,21,0.03)]">
          {/* Full-width Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#EFE3D8] bg-[#FAF3ED] px-4 py-3.5 sm:px-6 sm:py-4">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              {isChatting && (
                <button
                  type="button"
                  onClick={() => setShowHistoryPanel((v) => !v)}
                  title={showHistoryPanel ? 'Sembunyikan riwayat' : 'Tampilkan riwayat'}
                  aria-label="Toggle sidebar riwayat"
                  className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full shadow-2xs transition-all active:scale-95 ${
                    showHistoryPanel
                      ? 'bg-[#161815] text-white'
                      : 'bg-white text-[#161815] hover:bg-[#F5F2EB]'
                  }`}
                >
                  <Icon name="panelLeft" className="h-4 w-4" />
                </button>
              )}
              {isChatting && (
                <button
                  type="button"
                  onClick={() => setIsFullChatMode(false)}
                  title="Kembali ke tampilan awal"
                  aria-label="Kembali ke tampilan awal"
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-[#161815] shadow-2xs transition-all hover:bg-[#F5F2EB] active:scale-95"
                >
                  <Icon name="arrowLeft" className="h-4 w-4" />
                </button>
              )}

              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#B24614] text-white shadow-2xs">
                <Icon name="sparkle" className="h-5 w-5" />
              </div>

              <div className="min-w-0">
                <h3 className="text-base leading-tight font-extrabold text-[#161815]">
                  AI BungSense
                </h3>
                <p className="mt-0.5 text-xs text-[#555852]">
                  Asisten mikro-iklim berbasis data sensor &amp; BMKG
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {!isChatting && (
                <button
                  type="button"
                  disabled={isTyping}
                  onClick={() =>
                    void sendMessage('Buat ringkasan analisis kondisi Wadah A vs Wadah B saat ini.', {
                      isSummary: true,
                    })
                  }
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full bg-[#161815] px-5 text-xs font-bold text-white transition-colors hover:bg-[#B24614] disabled:opacity-50"
                >
                  <span>Ringkasan AI</span>
                </button>
              )}

              {!isChatting && messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setIsFullChatMode(true)}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-[#E5E0D5] bg-white px-4 text-xs font-bold text-[#161815] transition-colors hover:bg-[#F5F2EB]"
                >
                  <span>Lanjutkan Chat</span>
                  <Icon name="arrowRight" className="h-3.5 w-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={handleResetSession}
                title="Mulai obrolan baru"
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-[#E5E0D5] bg-white px-4 text-xs font-bold text-[#161815] transition-colors hover:bg-[#F5F2EB]"
              >
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Split Body: History Sidebar (only while chatting) + Chat Column */}
          <div
            ref={splitRef}
            className={`flex min-h-0 flex-1 flex-col md:flex-row ${
              isResizingSidebar ? 'select-none' : ''
            }`}
          >
            {isChatting && showHistoryPanel && (
              <>
                <aside
                  style={isDesktopViewport ? { width: `${sidebarWidth}px` } : undefined}
                  className="flex max-h-60 w-full flex-col border-b border-[#E5E0D5] bg-[#FBF9F5] md:max-h-[680px] md:shrink-0 md:border-b-0"
                >
                  <div className="flex items-center gap-2 border-b border-[#E5E0D5] p-3.5">
                    <button
                      type="button"
                      onClick={handleResetSession}
                      className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#161815] px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-[#C58315]"
                    >
                      <Icon name="plus" className="h-3.5 w-3.5" />
                      <span>Obrolan Baru</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowHistoryPanel(false)}
                      title="Tutup riwayat"
                      className="cursor-pointer rounded-xl border border-[#E5E0D5] bg-white p-2 text-[#555852] md:hidden"
                    >
                      <Icon name="close" className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between px-3.5 pt-3 pb-1.5">
                    <span className="text-[11px] font-bold tracking-wider text-[#555852] uppercase">
                      Riwayat Obrolan
                    </span>
                    <span className="text-[11px] font-semibold text-[#555852]">
                      {sessions.length}
                    </span>
                  </div>

                  <div className="flex-1 space-y-1 overflow-y-auto px-2.5 pb-3">
                    {sessions.length === 0 ? (
                      <p className="px-2 py-4 text-center text-xs leading-relaxed text-[#555852]">
                        Belum ada riwayat obrolan. Mulai tanya untuk menyimpannya otomatis.
                      </p>
                    ) : (
                      sessions.map((session) => {
                        const isActive = session.id === activeSessionId && messages.length > 0;
                        return (
                          <div
                            key={session.id}
                            onClick={() => handleSelectSession(session)}
                            className={`group flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition-all ${
                              isActive
                                ? 'border-[#E8C98E] bg-[#FFF9EE] text-[#161815]'
                                : 'border-transparent text-[#161815] hover:bg-[#F5F2EB]'
                            }`}
                          >
                            <div className="flex min-w-0 items-start gap-2 text-left">
                              <Icon name="msg" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8A867C]" />
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-[#161815]">
                                  {session.title}
                                </p>
                                <p className="mt-0.5 text-[10px] text-[#555852]">
                                  {formatSessionDate(session.updatedAt)} · {session.messages.length} pesan
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => handleDeleteSession(session.id, e)}
                              title="Hapus riwayat ini"
                              className="shrink-0 cursor-pointer rounded-lg p-1 text-[#8A867C] transition-all hover:bg-red-50 hover:text-red-600 md:opacity-0 md:group-hover:opacity-100"
                            >
                              <Icon name="trash" className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </aside>

                <div
                  role="separator"
                  aria-orientation="vertical"
                  title="Tarik untuk ubah lebar riwayat (klik ganda untuk reset)"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setIsResizingSidebar(true);
                  }}
                  onDoubleClick={() => setSidebarWidth(272)}
                  className={`hidden w-1.5 shrink-0 cursor-col-resize border-r border-[#E5E0D5] transition-colors md:block ${
                    isResizingSidebar ? 'bg-[#C58315]/60' : 'bg-transparent hover:bg-[#E8C98E]'
                  }`}
                />
              </>
            )}

            {/* Main Chat Column */}
            <div className="flex min-w-0 flex-1 flex-col">
              <div
                className={`flex-1 space-y-5 overflow-y-auto p-4 sm:p-6 ${
                  isChatting
                    ? 'max-h-[62dvh] min-h-[380px] sm:max-h-[620px] sm:min-h-[460px]'
                    : 'max-h-[600px]'
                }`}
              >
                {!isChatting ? (
                  <div className="space-y-5 px-1 py-2 text-left sm:px-2 sm:py-3">
                    <div>
                      <h3 className="text-xl font-extrabold tracking-tight text-[#161815] sm:text-2xl">
                        Halo, {firstName}! Mau cek apa hari ini?
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#555852] sm:hidden">
                        Tulis pertanyaanmu di kolom bawah.
                      </p>
                      <p className="mt-1 hidden text-sm leading-relaxed text-[#555852] sm:block">
                        Pilih pertanyaan cepat di bawah atau tulis sendiri.
                      </p>
                    </div>

                    <div className="hidden gap-3 sm:grid sm:grid-cols-2">
                      {CHAT_RECOMMENDATIONS.map((rec) => (
                        <button
                          key={rec.id}
                          type="button"
                          disabled={isTyping}
                          onClick={() => void sendMessage(rec.prompt)}
                          className={`group flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#E5E0D5] bg-white p-4 text-left shadow-2xs transition-all hover:border-[#B24614]/50 hover:bg-[#FAF3ED]/50 active:scale-[0.99] disabled:opacity-50 ${
                            rec.spanFull ? 'sm:col-span-2' : ''
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3.5">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FAF0E8] text-[#B24614] transition-colors group-hover:bg-[#B24614] group-hover:text-white">
                              <Icon name={rec.icon} className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <span className="block text-[10px] font-bold tracking-wider text-[#B24614] uppercase">
                                {rec.category}
                              </span>
                              <span className="mt-0.5 block text-xs leading-snug font-bold text-[#161815] sm:text-[13px]">
                                {rec.prompt}
                              </span>
                            </div>
                          </div>
                          <Icon
                            name="arrowRight"
                            className="h-4 w-4 shrink-0 text-[#8A867C] transition-colors group-hover:text-[#B24614]"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="text-center">
                      <span className="text-[11px] font-bold tracking-wider text-[#8A867C] uppercase">
                        {sessionTimestampLabel} WIB
                      </span>
                    </div>

                    {messages.map((msg) => {
                      const isUser = msg.role === 'user';
                      const route = !isUser && !msg.isError ? inferActionRoute(msg.content) : null;
                      return (
                        <div
                          key={msg.id}
                          className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`text-left text-sm leading-relaxed shadow-2xs ${
                              isUser
                                ? 'max-w-xl whitespace-pre-line rounded-2xl rounded-br-md bg-[#161815] p-4 text-white sm:rounded-3xl'
                                : msg.isError
                                  ? 'max-w-2xl space-y-2 rounded-2xl border border-[#E5BFB0] bg-[#FDF6F2] p-4 text-[#8C3A14]'
                                  : 'max-w-3xl space-y-3 rounded-2xl rounded-bl-md border border-[#E5E0D5] bg-[#FBF9F5] p-5 text-[#161815] sm:rounded-3xl'
                            }`}
                          >
                            {isUser ? msg.content : renderFormattedText(msg.content)}

                            {!isUser && msg.meta && (
                              <p className="text-[10px] font-semibold text-[#8A867C]">
                                Dijawab via {msg.meta}
                              </p>
                            )}

                            {route && onNavigateTab && (
                              <div className="pt-1">
                                <button
                                  type="button"
                                  onClick={() => onNavigateTab(route.target)}
                                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#161815] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#C58315]"
                                >
                                  <span>{route.label}</span>
                                  <Icon name="arrowRight" className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {isTyping && (
                      <div className="flex justify-start">
                        <div className="flex items-center gap-2.5 rounded-2xl border border-[#E5E0D5] bg-[#FBF9F5] px-4 py-3 shadow-2xs">
                          <div className="flex items-center gap-1.5">
                            <span className="h-2 w-2 animate-pulse rounded-full bg-[#C58315]" />
                            <span className="h-2 w-2 animate-pulse rounded-full bg-[#C58315] [animation-delay:150ms]" />
                            <span className="h-2 w-2 animate-pulse rounded-full bg-[#C58315] [animation-delay:300ms]" />
                          </div>
                          {showSlowNotice && (
                            <span className="text-xs font-medium text-[#555852]">
                              AI BungSense sedang membaca data...
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </>
                )}
              </div>

              {/* Pill Chat Composer (Reference: CampusFlow CoachView) */}
              <div className="border-t border-[#E5E0D5] px-4 pt-3 pb-4 sm:px-6 sm:pb-5">
                <form
                  onSubmit={handleSubmit}
                  className="flex items-center gap-2 rounded-full border border-[#E5E0D5] bg-white py-2 pr-2 pl-4 shadow-2xs transition-colors focus-within:border-[#B24614] sm:pl-5"
                >
                  <input
                    type="text"
                    maxLength={500}
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder="Tanya kondisi wadah, cuaca BMKG, atau hasil prediksi..."
                    className="min-w-0 flex-1 bg-transparent text-xs text-[#161815] placeholder:text-[#8A867C] focus:outline-none sm:text-sm"
                  />
                  {inputText.length >= 400 && (
                    <span className="shrink-0 text-[10px] font-semibold text-[#555852]">
                      {inputText.length}/500
                    </span>
                  )}
                  <button
                    type="submit"
                    disabled={!inputText.trim() || isTyping}
                    title="Kirim pertanyaan"
                    aria-label="Kirim pertanyaan"
                    className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#B24614] text-white transition-colors hover:bg-[#96390F] active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 sm:h-10 sm:w-10"
                  >
                    <Icon name="arrowRight" className="h-4 w-4" />
                  </button>
                </form>
                <p className="mt-2 text-center text-[10px] text-[#8A867C]">
                  AI BungSense menggunakan data sensor, cuaca BMKG, dan log aksi aktual di server.
                  Tidak mengendalikan servo secara langsung.
                </p>
              </div>
            </div>
          </div>
      </div>

      {/* 3. RIWAYAT CHAT (Semua obrolan tersimpan, di bawah kotak chat AI) */}
      <section
        aria-label="Riwayat chat AI BungSense"
        className="rounded-2xl border border-[#E5E0D5] bg-white p-5 shadow-[0_1px_2px_rgba(22,24,21,0.03)] sm:p-6"
      >
        <div className="flex items-center justify-between gap-2 border-b border-[#EFECE4] pb-3.5">
          <h3 className="text-[15px] font-bold tracking-tight text-[#161815]">
            Riwayat Chat
          </h3>
          <span className="text-[11px] font-semibold tracking-wider text-[#555852] uppercase tabular-nums">
            {sessions.length} tersimpan
          </span>
        </div>

        {sessions.length === 0 ? (
          <p className="pt-4 text-xs text-[#8A867C]">
            Belum ada riwayat obrolan. Kirim pertanyaan ke AI BungSense untuk menyimpannya di sini.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {sessions.map((s) => {
              const isActive = s.id === activeSessionId && isChatting;
              return (
                <li key={s.id}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSelectSession(s)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectSession(s);
                      }
                    }}
                    className={`group flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                      isActive
                        ? 'border-[#E5BFB0] bg-[#FAF3ED]'
                        : 'border-[#EFECE4] bg-[#FBF9F5] hover:border-[#E5BFB0] hover:bg-[#FAF3ED]/60'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-[#161815] sm:text-[13px]">
                        {s.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#555852] tabular-nums">
                        {s.messages.length} pesan
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-[11px] font-medium text-[#555852] tabular-nums">
                        {formatSessionDate(s.updatedAt)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteSession(s.id, e)}
                        title="Hapus riwayat ini"
                        aria-label={`Hapus obrolan ${s.title}`}
                        className="cursor-pointer rounded-lg p-1.5 text-[#8A867C] transition-colors hover:bg-red-50 hover:text-red-600"
                      >
                        <Icon name="trash" className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
