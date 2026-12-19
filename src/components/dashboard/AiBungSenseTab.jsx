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
      <style>{`
        @keyframes lsAiOrbit {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes lsAiFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-3px); }
        }
        @keyframes lsAiGrainSway {
          0%, 100% { opacity: 0.72; }
          50% { opacity: 1; }
        }
        .ls-ai-orbit {
          transform-origin: center;
          animation: lsAiOrbit 38s linear infinite;
        }
        .ls-ai-orbit-rev {
          transform-origin: center;
          animation: lsAiOrbit 52s linear infinite reverse;
        }
        .ls-ai-float {
          animation: lsAiFloat 4.8s ease-in-out infinite;
        }
        .ls-ai-grain {
          animation: lsAiGrainSway 5.6s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .ls-ai-orbit,
          .ls-ai-orbit-rev,
          .ls-ai-float,
          .ls-ai-grain {
            animation: none !important;
          }
        }
      `}</style>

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
      <div className="flex w-full flex-col overflow-hidden rounded-2xl border border-[#E5E0D5] bg-white shadow-[0_2px_10px_rgba(22,24,21,0.04)]">
          {/* Full-width Header Bar (clean surface, no border-clashing lines) */}
          <div className="relative flex flex-wrap items-center justify-between gap-2 overflow-hidden border-b border-[#EFE3D8] bg-gradient-to-r from-[#FAF3ED] via-[#FCF7F1] to-[#F7EDE2] px-4 py-3 sm:gap-2.5 sm:px-6 sm:py-4">
            <div className="relative z-10 flex min-w-0 items-center gap-2 sm:gap-3">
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

              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#C4541E] to-[#9E3A0E] text-white shadow-[0_2px_6px_rgba(178,70,20,0.28)] ring-1 ring-[#B24614]/15">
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

            <div className="relative z-10 flex items-center gap-2">
              {!isChatting && (
                <button
                  type="button"
                  disabled={isTyping}
                  onClick={() =>
                    void sendMessage('Buat ringkasan analisis kondisi Wadah A vs Wadah B saat ini.', {
                      isSummary: true,
                    })
                  }
                  className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full bg-[#161815] px-4 text-xs font-bold text-white transition-colors hover:bg-[#B24614] disabled:opacity-50 sm:min-h-[38px] sm:px-5"
                >
                  <span>Ringkasan AI</span>
                </button>
              )}

              {!isChatting && messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setIsFullChatMode(true)}
                  className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border border-[#E5E0D5] bg-white px-3.5 text-xs font-bold text-[#161815] transition-colors hover:bg-[#F5F2EB] sm:min-h-[38px] sm:px-4"
                >
                  <span>Lanjutkan Chat</span>
                  <Icon name="arrowRight" className="h-3.5 w-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={handleResetSession}
                title="Mulai obrolan baru"
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border border-[#E5E0D5] bg-white px-3.5 text-xs font-bold text-[#161815] transition-colors hover:bg-[#F5F2EB] sm:min-h-[38px] sm:px-4"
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
                className={`relative flex-1 overflow-y-auto ${
                  isChatting
                    ? 'max-h-[62dvh] min-h-[380px] space-y-5 p-4 sm:max-h-[620px] sm:min-h-[460px] sm:p-6'
                    : 'max-h-[620px]'
                }`}
              >
                {!isChatting ? (
                  <div
                    className="relative overflow-hidden px-5 py-5 sm:px-8 sm:py-8"
                    style={{
                      background:
                        'linear-gradient(180deg, #FFFDF8 0%, #FAF4EA 58%, #FFFFFF 100%)',
                    }}
                  >
                    {/* Decorative LumbungSense Background Artwork */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 920 460"
                      preserveAspectRatio="xMidYMid slice"
                      className="pointer-events-none absolute inset-0 h-full w-full"
                    >
                      <defs>
                        <radialGradient id="lsAiGlowWarm" cx="84%" cy="16%" r="44%">
                          <stop offset="0%" stopColor="#E8C98E" stopOpacity="0.28" />
                          <stop offset="60%" stopColor="#E5BFB0" stopOpacity="0.08" />
                          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                        </radialGradient>
                        <radialGradient id="lsAiGlowRust" cx="12%" cy="88%" r="38%">
                          <stop offset="0%" stopColor="#B24614" stopOpacity="0.09" />
                          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                        </radialGradient>
                        <pattern
                          id="lsAiDotGrid"
                          x="0"
                          y="0"
                          width="22"
                          height="22"
                          patternUnits="userSpaceOnUse"
                        >
                          <circle cx="2" cy="2" r="1" fill="#C58315" fillOpacity="0.2" />
                        </pattern>
                        <linearGradient id="lsAiDotMask" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
                          <stop offset="52%" stopColor="#FFFFFF" stopOpacity="0.18" />
                          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.85" />
                        </linearGradient>
                        <mask id="lsAiGridFade">
                          <rect width="920" height="460" fill="url(#lsAiDotMask)" />
                        </mask>
                      </defs>

                      {/* Warm soft washes */}
                      <rect width="920" height="460" fill="url(#lsAiGlowWarm)" />
                      <rect width="920" height="460" fill="url(#lsAiGlowRust)" />
                      <rect
                        width="920"
                        height="460"
                        fill="url(#lsAiDotGrid)"
                        mask="url(#lsAiGridFade)"
                      />

                      {/* Subtle right-side terraced contour arcs (anchored to bottom-right, clear of top border) */}
                      <g fill="none" stroke="#C58315" strokeOpacity="0.16" strokeWidth="1.2">
                        <path d="M540,460 C600,320 725,215 920,168" />
                        <path d="M610,460 C662,342 768,255 920,214" />
                        <path d="M680,460 C724,366 806,296 920,262" />
                        <path d="M750,460 C786,390 844,338 920,312" />
                      </g>

                      {/* Bottom geometric lumbung (granary) planes */}
                      <polygon
                        points="0,460 0,408 215,368 420,460"
                        fill="#E8D8C3"
                        fillOpacity="0.28"
                      />
                      <polygon
                        points="190,460 390,404 615,460"
                        fill="#DFCAB0"
                        fillOpacity="0.2"
                      />
                      <polygon
                        points="590,460 775,374 920,418 920,460"
                        fill="#E5CFAF"
                        fillOpacity="0.26"
                      />

                      {/* Airflow dashed hairline */}
                      <path
                        d="M0,418 L245,378 L500,432 L765,364 L920,398"
                        fill="none"
                        stroke="#B24614"
                        strokeOpacity="0.18"
                        strokeWidth="1.1"
                        strokeDasharray="4 6"
                      />

                      {/* Rice-grain decorative motif (left & right bottom corners) */}
                      <g className="ls-ai-grain" fill="#B24614" fillOpacity="0.14">
                        <ellipse cx="42" cy="422" rx="14" ry="4.6" transform="rotate(-28 42 422)" />
                        <ellipse cx="70" cy="433" rx="12" ry="4" transform="rotate(18 70 433)" />
                        <ellipse cx="98" cy="418" rx="12.5" ry="4.1" transform="rotate(-20 98 418)" />
                      </g>
                      <g className="ls-ai-grain" fill="#C58315" fillOpacity="0.18">
                        <ellipse cx="834" cy="428" rx="12" ry="4" transform="rotate(24 834 428)" />
                        <ellipse cx="862" cy="416" rx="13.5" ry="4.5" transform="rotate(-22 862 416)" />
                        <ellipse cx="888" cy="432" rx="11" ry="3.8" transform="rotate(16 888 432)" />
                      </g>
                    </svg>

                    {/* Content */}
                    <div className="relative z-10 space-y-4 sm:space-y-6">
                      {/* Welcome Hero Row: centered on mobile/PWA, split with emblem on desktop */}
                      <div className="flex flex-col-reverse items-center gap-3.5 text-center sm:flex-row sm:items-center sm:justify-between sm:gap-8 sm:text-left">
                        <div className="min-w-0 flex-1 space-y-2 sm:space-y-2.5">
                          <h3 className="text-xl leading-tight font-extrabold tracking-tight text-[#161815] sm:text-[26px]">
                            Halo, {firstName}!
                            <span className="mt-0.5 block text-[#B24614] sm:mt-0 sm:inline sm:text-[#161815]">
                              {' '}Mau cek apa hari ini?
                            </span>
                          </h3>
                          <p className="mx-auto max-w-xs text-xs leading-relaxed text-[#555852] sm:mx-0 sm:max-w-lg sm:text-sm">
                            <span className="sm:hidden">
                              Tulis pertanyaanmu di kolom bawah.
                            </span>
                            <span className="hidden sm:inline">
                              Pilih pertanyaan cepat di bawah atau tulis pertanyaanmu sendiri.
                            </span>
                          </p>

                          {/* Compact decorative capability tags (non-status, cohesive across mobile & desktop) */}
                          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1 sm:justify-start sm:gap-2 sm:pt-1.5">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5BFB0]/80 bg-white/85 px-3 py-1 text-[11px] font-semibold text-[#8C3A14] shadow-2xs backdrop-blur-[2px]">
                              <Icon name="activity" className="h-3 w-3 text-[#B24614]" />
                              <span>Sensor Live</span>
                            </span>
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CBD6DF] bg-white/85 px-3 py-1 text-[11px] font-semibold text-[#3C5365] shadow-2xs backdrop-blur-[2px]">
                              <Icon name="cloud" className="h-3 w-3 text-[#4B6478]" />
                              <span>Cuaca BMKG</span>
                            </span>
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E8C98E] bg-white/85 px-3 py-1 text-[11px] font-semibold text-[#9A630A] shadow-2xs backdrop-blur-[2px]">
                              <Icon name="trend" className="h-3 w-3 text-[#C58315]" />
                              <span>Proyeksi 60 mnt</span>
                            </span>
                          </div>
                        </div>

                        {/* Featured Original LumbungSense AI Emblem */}
                        <div
                          aria-hidden="true"
                          className="relative flex h-24 w-24 shrink-0 items-center justify-center select-none sm:h-32 sm:w-32"
                        >
                          <svg
                            viewBox="0 0 140 140"
                            className="absolute inset-0 h-full w-full"
                          >
                            {/* Outer slow-orbiting dashed sensor ring */}
                            <circle
                              cx="70"
                              cy="70"
                              r="62"
                              fill="none"
                              stroke="#C58315"
                              strokeOpacity="0.34"
                              strokeWidth="1.2"
                              strokeDasharray="4 6"
                              className="ls-ai-orbit"
                            />
                            {/* Inner reverse arc ring */}
                            <circle
                              cx="70"
                              cy="70"
                              r="50"
                              fill="rgba(255,253,248,0.72)"
                              stroke="#B24614"
                              strokeOpacity="0.22"
                              strokeWidth="1"
                              strokeDasharray="18 10"
                              className="ls-ai-orbit-rev"
                            />
                            {/* Cardinal sensor ticks */}
                            <g stroke="#B24614" strokeOpacity="0.38" strokeWidth="1.6" strokeLinecap="round">
                              <line x1="70" y1="3" x2="70" y2="11" />
                              <line x1="70" y1="129" x2="70" y2="137" />
                              <line x1="3" y1="70" x2="11" y2="70" />
                              <line x1="129" y1="70" x2="137" y2="70" />
                            </g>
                            {/* Small flanking rice-grain leaves */}
                            <g fill="#C58315" fillOpacity="0.45">
                              <ellipse cx="22" cy="34" rx="6.5" ry="2.4" transform="rotate(-38 22 34)" />
                              <ellipse cx="118" cy="106" rx="6.5" ry="2.4" transform="rotate(-38 118 106)" />
                            </g>
                            <circle cx="116" cy="30" r="3" fill="#B24614" fillOpacity="0.55" />
                            <circle cx="24" cy="110" r="2.5" fill="#4B6478" fillOpacity="0.45" />
                          </svg>

                          {/* Core terracotta-to-amber badge with custom lumbung + signal glyph */}
                          <div className="ls-ai-float relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#C85A21] via-[#B24614] to-[#8F350D] text-white shadow-[0_8px_20px_rgba(178,70,20,0.28)] ring-4 ring-white/90 sm:h-[72px] sm:w-[72px]">
                            <svg
                              viewBox="0 0 36 36"
                              fill="none"
                              className="h-9 w-9 sm:h-10 sm:w-10"
                              aria-hidden="true"
                            >
                              {/* Stylized lumbung roof silhouette */}
                              <path
                                d="M6 17.5L18 7.5L30 17.5"
                                stroke="#FFF6EA"
                                strokeWidth="2.3"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                              {/* Granary body */}
                              <path
                                d="M10 17.5L11.5 27.5H24.5L26 17.5"
                                stroke="#FFF6EA"
                                strokeOpacity="0.92"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                              {/* Sensor pulse / wave inside */}
                              <path
                                d="M13 22.5H15.5L17 19.5L19 25L20.5 22.5H23"
                                stroke="#FCD48B"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                              {/* Spark accent above peak */}
                              <path
                                d="M18 3.2L18.8 5.2L20.8 6L18.8 6.8L18 8.8L17.2 6.8L15.2 6L17.2 5.2L18 3.2Z"
                                fill="#FCD48B"
                              />
                            </svg>
                          </div>
                        </div>
                      </div>

                      {/* Mobile-only subtle ornamental divider */}
                      <div className="flex flex-col items-center gap-2 pb-1 sm:hidden">
                        <div className="flex w-full max-w-[180px] items-center gap-2.5">
                          <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#DEC7AC]" />
                          <svg
                            viewBox="0 0 16 16"
                            className="h-3 w-3 text-[#C58315]"
                            fill="currentColor"
                            aria-hidden="true"
                          >
                            <path d="M8 1l1.6 5.4L15 8l-5.4 1.6L8 15l-1.6-5.4L1 8l5.4-1.6L8 1z" />
                          </svg>
                          <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#DEC7AC]" />
                        </div>
                        <p className="max-w-[260px] text-center text-[11px] leading-snug text-[#756F65]">
                          Tekan <span className="font-bold text-[#161815]">Ringkasan AI</span> untuk analisa cepat Wadah A vs B.
                        </p>
                      </div>

                      {/* Desktop Quick Prompt Grid (hidden on mobile/PWA) */}
                      <div className="hidden gap-3 sm:grid sm:grid-cols-2">
                        {CHAT_RECOMMENDATIONS.map((rec) => (
                          <button
                            key={rec.id}
                            type="button"
                            disabled={isTyping}
                            onClick={() => void sendMessage(rec.prompt)}
                            className={`group relative flex w-full cursor-pointer items-center justify-between gap-3 overflow-hidden rounded-2xl border border-[#E5E0D5] bg-white/95 p-4 text-left shadow-[0_1px_3px_rgba(22,24,21,0.03)] backdrop-blur-[2px] transition-all hover:border-[#B24614]/50 hover:bg-[#FFFBF6] active:scale-[0.99] disabled:opacity-50 ${
                              rec.spanFull ? 'sm:col-span-2' : ''
                            }`}
                          >
                            {rec.spanFull && (
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-y-3 left-0 w-1 rounded-r-full bg-gradient-to-b from-[#C58315] to-[#B24614] opacity-80 transition-opacity group-hover:opacity-100"
                              />
                            )}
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
                              className="h-4 w-4 shrink-0 text-[#8A867C] transition-transform group-hover:translate-x-0.5 group-hover:text-[#B24614]"
                            />
                          </button>
                        ))}
                      </div>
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
              <div className="border-t border-[#EAE2D6] bg-[#FFFDF9]/90 px-4 pt-3.5 pb-4 sm:px-6 sm:pb-5">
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
        className="relative overflow-hidden rounded-2xl border border-[#E5E0D5] bg-white p-5 shadow-[0_1px_2px_rgba(22,24,21,0.03)] sm:p-6"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 360 120"
          className="pointer-events-none absolute right-0 bottom-0 h-24 w-72 opacity-80"
        >
          <g fill="none" stroke="#C58315" strokeOpacity="0.13" strokeWidth="1.2">
            <path d="M130,120 C185,78 260,52 360,42" />
            <path d="M195,120 C240,88 295,68 360,60" />
            <path d="M260,120 C292,98 325,84 360,78" />
          </g>
        </svg>

        <div className="relative z-10 flex items-center justify-between gap-2 border-b border-[#EFECE4] pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FAF0E8] text-[#B24614]">
              <Icon name="msg" className="h-3.5 w-3.5" />
            </span>
            <h3 className="text-[15px] font-bold tracking-tight text-[#161815]">
              Riwayat Chat
            </h3>
          </div>
          <span className="text-[11px] font-semibold tracking-wider text-[#555852] uppercase tabular-nums">
            {sessions.length} tersimpan
          </span>
        </div>

        {sessions.length === 0 ? (
          <div className="relative z-10 mt-4 flex flex-col items-center gap-2 rounded-xl border border-dashed border-[#E5DDD0] bg-[#FBF9F5] px-4 py-6 text-center sm:flex-row sm:gap-3.5 sm:text-left">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E8C98E]/80 bg-[#FFF9EE] text-[#B24614]">
              <Icon name="sparkle" className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-[#161815]">
                Belum ada riwayat obrolan
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-[#756F65]">
                Kirim pertanyaan ke AI BungSense di atas agar diskusi tersimpan otomatis di sini.
              </p>
            </div>
          </div>
        ) : (
          <ul className="relative z-10 mt-3 space-y-2">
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
