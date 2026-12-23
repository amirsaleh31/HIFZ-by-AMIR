import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  Lock,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { LiveAudioMonitor, type AudioMonitorSnapshot } from '../lib/audio-monitor';
import {
  VERIFIED_RECITERS,
  buildEveryAyahUrl,
  getReciterByFolder,
} from '../lib/audio-recitation';
import { db } from '../lib/firebase';
import {
  deleteLocalClip,
  listLocalClips,
  saveLocalClip,
  type LocalRecitationClip,
} from '../lib/local-audio';
import { loadVerifiedQuran, type VerifiedQuranState } from '../lib/quran-loader';
import {
  loadRecitationReport,
  syncSmartRecitationSession,
  type RecitationReportSummary,
} from '../lib/recitation-sync';
import {
  DEFAULT_ESCALATION_CONFIG,
  canMarkRangeAsMastered,
  computeHintText,
  createInitialEngineState,
  errorTypeLabelAr,
  extractNewTranscriptWords,
  processSpokenWord,
  registerPauseTimeout,
  tokenizeVerifiedAyahs,
  type AudioQualityLevel,
  type EngineState,
  type EscalationConfig,
  type RecitationMode,
} from '../lib/smart-recitation-engine';

interface SpeechResultAlternativeLike {
  transcript: string;
  confidence?: number;
}

interface SpeechResultLike {
  isFinal?: boolean;
  length: number;
  [index: number]: SpeechResultAlternativeLike;
}

interface SpeechEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SessionPhase = 'idle' | 'active' | 'paused' | 'ended';
type PageTab = 'live' | 'report';

const IDLE_AUDIO: AudioMonitorSnapshot = {
  level: 0,
  noiseFloor: 0.015,
  isSpeaking: false,
  isClipping: false,
  quality: 'good',
  silenceSeconds: 0,
};

export function RecitePage() {
  const { user, profile, settings } = useAuth();
  const isKid = profile?.ageGroup === 'kids';

  // Core verified Quran state
  const [quran, setQuran] = useState<VerifiedQuranState | null>(null);
  const [surahNumber, setSurahNumber] = useState<number>(1);
  const [startAyah, setStartAyah] = useState<number>(1);
  const [endAyah, setEndAyah] = useState<number>(7);

  // Page tab & settings
  const [tab, setTab] = useState<PageTab>('live');
  const [showSettings, setShowSettings] = useState(false);
  const [mode, setMode] = useState<RecitationMode>('memorize');
  const [speechLang, setSpeechLang] = useState<string>('ar-SA');
  const [reciterFolder, setReciterFolder] = useState<string>('Alafasy_128kbps');
  const [pauseWaitSec, setPauseWaitSec] = useState<number>(6);
  const [maxHelpLevel, setMaxHelpLevel] = useState<number>(4);
  const [escalation, setEscalation] = useState<EscalationConfig>(DEFAULT_ESCALATION_CONFIG);
  const [saveAudioLocally, setSaveAudioLocally] = useState<boolean>(false);
  const [privacyAccepted, setPrivacyAccepted] = useState<boolean>(false);
  const [revealInTestMode, setRevealInTestMode] = useState<boolean>(false);

  // Live session & engine state
  const [phase, setPhase] = useState<SessionPhase>('idle');
  const [engine, setEngine] = useState<EngineState>(() => createInitialEngineState());
  const [audioSnap, setAudioSnap] = useState<AudioMonitorSnapshot>(IDLE_AUDIO);
  const [liveTranscript, setLiveTranscript] = useState<string>('');
  const [speechSupported, setSpeechSupported] = useState<boolean>(true);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [recError, setRecError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState<string>('');

  // Reciter playback for progressive help
  const [playingHelpAudio, setPlayingHelpAudio] = useState<boolean>(false);
  const helpAudioRef = useRef<HTMLAudioElement | null>(null);

  // Persistence & reports
  const [clips, setClips] = useState<Array<LocalRecitationClip & { url: string }>>([]);
  const [savingSession, setSavingSession] = useState<boolean>(false);
  const [saveFeedback, setSaveFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [report, setReport] = useState<RecitationReportSummary | null>(null);
  const [loadingReport, setLoadingReport] = useState<boolean>(false);

  // Refs to prevent stale closures inside continuous ASR callbacks
  const phaseRef = useRef<SessionPhase>('idle');
  const modeRef = useRef<RecitationMode>('memorize');
  const maxHelpRef = useRef<number>(4);
  const pauseWaitRef = useRef<number>(6);
  const escalationRef = useRef<EscalationConfig>(DEFAULT_ESCALATION_CONFIG);
  const qualityRef = useRef<AudioQualityLevel>('good');
  const streamRef = useRef<MediaStream | null>(null);
  const monitorRef = useRef<LiveAudioMonitor>(new LiveAudioMonitor());
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef<number>(0);
  const processedResultTextRef = useRef<Map<number, string>>(new Map());
  const shouldRestartAsrRef = useRef<boolean>(false);
  const tokensRef = useRef<ReturnType<typeof tokenizeVerifiedAyahs>>([]);
  const engineRef = useRef<EngineState>(engine);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);
  useEffect(() => {
    maxHelpRef.current = maxHelpLevel;
  }, [maxHelpLevel]);
  useEffect(() => {
    pauseWaitRef.current = pauseWaitSec;
  }, [pauseWaitSec]);
  useEffect(() => {
    escalationRef.current = escalation;
  }, [escalation]);
  useEffect(() => {
    engineRef.current = engine;
  }, [engine]);
  useEffect(() => {
    qualityRef.current = audioSnap.quality;
  }, [audioSnap.quality]);

  // Sync preferred reciter from user settings
  useEffect(() => {
    if (settings?.preferredReciter && getReciterByFolder(settings.preferredReciter)) {
      setReciterFolder(settings.preferredReciter);
    }
  }, [settings?.preferredReciter]);

  // Force local audio recording OFF by default for kids
  useEffect(() => {
    if (isKid) setSaveAudioLocally(false);
  }, [isKid]);

  // Load Quran & detect browser capabilities
  useEffect(() => {
    void loadVerifiedQuran().then(setQuran).catch(() => {});
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    setSpeechSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    void refreshClips();

    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      teardownStreams();
      if (helpAudioRef.current) {
        helpAudioRef.current.pause();
        helpAudioRef.current = null;
      }
    };
  }, []);

  const currentSurah = quran?.bundle.surahs.find((s) => s.number === surahNumber) ?? null;
  const targetAyahs = useMemo(() => {
    if (!currentSurah) return [];
    const s = Math.max(1, Math.min(startAyah, currentSurah.numberOfAyahs));
    const e = Math.max(s, Math.min(endAyah, currentSurah.numberOfAyahs));
    return currentSurah.ayahs.filter((a) => a.number >= s && a.number <= e);
  }, [currentSurah, startAyah, endAyah]);

  const tokens = useMemo(
    () => tokenizeVerifiedAyahs(surahNumber, targetAyahs),
    [surahNumber, targetAyahs],
  );
  useEffect(() => {
    tokensRef.current = tokens;
  }, [tokens]);

  const activeToken = tokens[engine.cursorIndex] ?? null;
  const activeAyahNumber = activeToken?.ayahNumber ?? targetAyahs[0]?.number ?? startAyah;
  const activeReciter = getReciterByFolder(reciterFolder) ?? VERIFIED_RECITERS[3];

  const refreshClips = async () => {
    try {
      const raw = await listLocalClips();
      setClips((prev) => {
        prev.forEach((c) => URL.revokeObjectURL(c.url));
        return raw.map((c) => ({ ...c, url: URL.createObjectURL(c.blob) }));
      });
    } catch {
      // IndexedDB unavailable
    }
  };

  const fetchReport = useCallback(async () => {
    if (!user || !user.emailVerified) {
      setReport(null);
      return;
    }
    setLoadingReport(true);
    try {
      const data = await loadRecitationReport(user.uid);
      setReport(data);
    } catch {
      // ignore offline
    } finally {
      setLoadingReport(false);
    }
  }, [user]);

  useEffect(() => {
    if (tab === 'report') void fetchReport();
  }, [tab, fetchReport]);

  const stopHelpAudio = () => {
    if (helpAudioRef.current) {
      helpAudioRef.current.pause();
      helpAudioRef.current = null;
    }
    setPlayingHelpAudio(false);
  };

  const playVerifiedAyahAudio = (ayahNum: number) => {
    stopHelpAudio();
    const url = buildEveryAyahUrl(reciterFolder, surahNumber, ayahNum);
    const audio = new Audio(url);
    helpAudioRef.current = audio;
    setPlayingHelpAudio(true);
    audio.onended = () => setPlayingHelpAudio(false);
    audio.onerror = () => {
      setPlayingHelpAudio(false);
      setRecError('تعذر تشغيل صوت القارئ الموثوق لهذه الآية حاليًا.');
    };
    void audio.play().catch(() => {
      setPlayingHelpAudio(false);
      setRecError('اضغط مجددًا لتشغيل تلاوة القارئ.');
    });
  };

  // Pause/forgetfulness timer check while actively listening
  useEffect(() => {
    if (phase !== 'active') return;
    const id = window.setInterval(() => {
      const current = engineRef.current;
      if (current.status === 'completed') {
        setPhase('ended');
        return;
      }
      const elapsedSec = (Date.now() - current.lastSpeechAtMs) / 1000;
      if (elapsedSec >= pauseWaitRef.current) {
        setEngine((prev) => {
          const next = registerPauseTimeout(
            prev,
            tokensRef.current,
            modeRef.current,
            maxHelpRef.current,
            Date.now(),
          );
          engineRef.current = next;
          return next;
        });
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [phase]);

  // Auto-play reciter audio when progressive help reaches level 4 in memorize mode
  const lastAutoPlayedLevelRef = useRef<string>('');
  useEffect(() => {
    if (phase !== 'active' || mode !== 'memorize' || !activeToken) return;
    if (engine.hintLevel === 4 && maxHelpLevel >= 4) {
      const key = `${activeToken.ayahNumber}:${activeToken.globalIndex}`;
      if (lastAutoPlayedLevelRef.current !== key) {
        lastAutoPlayedLevelRef.current = key;
        playVerifiedAyahAudio(activeToken.ayahNumber);
      }
    }
  }, [engine.hintLevel, phase, mode, activeToken, maxHelpLevel]);

  const teardownStreams = () => {
    shouldRestartAsrRef.current = false;
    monitorRef.current.stop();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const applySpokenWord = useCallback((word: string, confidence: number) => {
    setEngine((prev) => {
      const next = processSpokenWord({
        state: prev,
        tokens: tokensRef.current,
        spokenRaw: word,
        confidence,
        audioQuality: qualityRef.current,
        mode: modeRef.current,
        maxAutoHelpLevel: maxHelpRef.current,
        config: escalationRef.current,
        nowMs: Date.now(),
      });
      engineRef.current = next;
      if (next.status === 'completed') {
        shouldRestartAsrRef.current = false;
        setPhase('ended');
      }
      return next;
    });
  }, []);

  const attachSpeechRecognition = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechCtor) return;

    const rec = new SpeechCtor();
    rec.lang = speechLang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    processedResultTextRef.current.clear();

    rec.onresult = (ev) => {
      if (phaseRef.current !== 'active') return;
      const transcriptParts: string[] = [];
      for (let i = 0; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (!res || !res[0]) continue;
        const text = res[0].transcript || '';
        transcriptParts.push(text);
        if (i >= ev.resultIndex) {
          const prevText = processedResultTextRef.current.get(i) ?? '';
          const newWords = extractNewTranscriptWords(prevText, text);
          if (newWords.length > 0) {
            processedResultTextRef.current.set(i, text);
            const rawConf = typeof res[0].confidence === 'number' ? res[0].confidence : 0;
            // Some browsers report confidence = 0 on interim results; treat final or non-zero carefully
            const conf = res.isFinal ? (rawConf > 0 ? rawConf : 0.72) : rawConf;
            // Evaluate ONLY finalized words or high-confidence interim words to prevent false flicker
            if (res.isFinal || conf >= 0.6) {
              for (const wItem of newWords) {
                applySpokenWord(wItem, conf);
              }
            } else {
              // Keep silence timer alive while user is actively reciting
              setEngine((prev) => ({ ...prev, lastSpeechAtMs: Date.now() }));
              monitorRef.current.resetSilenceTimer();
            }
          }
        }
      }
      setLiveTranscript(transcriptParts.join(' ').trim());
    };

    rec.onerror = (ev) => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        setRecError('تم رفض إذن الميكروفون أو خدمة التعرف الصوتي. تحقق من إعدادات المتصفح.');
        shouldRestartAsrRef.current = false;
      } else if (ev.error === 'network') {
        setRecError('تعذر الاتصال بخدمة التعرف الصوتي المجانية في المتصفح (يتطلب إنترنت).');
      }
    };

    rec.onend = () => {
      processedResultTextRef.current.clear();
      if (shouldRestartAsrRef.current && phaseRef.current === 'active') {
        window.setTimeout(() => {
          if (shouldRestartAsrRef.current && phaseRef.current === 'active') {
            try {
              rec.start();
            } catch {
              // ignore rapid restart errors
            }
          }
        }, 250);
      }
    };

    recognitionRef.current = rec;
    shouldRestartAsrRef.current = true;
    try {
      rec.start();
    } catch {
      // ignore if already started
    }
  };

  const startSession = async () => {
    setRecError(null);
    setSaveFeedback(null);
    setLiveTranscript('');
    setRevealInTestMode(false);
    lastAutoPlayedLevelRef.current = '';

    if (!privacyAccepted) {
      setRecError('يرجى الموافقة أولًا على إشعار الميكروفون والخصوصية قبل بدء التسميع المباشر.');
      return;
    }
    if (!tokens.length) {
      setRecError('انتظر اكتمال تحميل النص القرآني المعتمد أولًا.');
      return;
    }

    const fresh = createInitialEngineState(Date.now());
    setEngine(fresh);
    engineRef.current = fresh;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      // Start on-device audio quality & pause monitor
      monitorRef.current.start(stream, (snap) => {
        setAudioSnap(snap);
      });

      // Optional local-only recording (OFF by default, never uploaded)
      if (saveAudioLocally && typeof MediaRecorder !== 'undefined') {
        chunksRef.current = [];
        const mr = new MediaRecorder(stream);
        recorderRef.current = mr;
        startedAtRef.current = Date.now();
        mr.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunksRef.current.push(ev.data);
        };
        mr.onstop = async () => {
          const mime = mr.mimeType || 'audio/webm';
          const blob = new Blob(chunksRef.current, { type: mime });
          if (blob.size < 100) return;
          const dur = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
          await saveLocalClip({
            id: `clip_${Date.now()}`,
            surahNumber,
            startAyah,
            endAyah,
            mimeType: mime,
            blob,
            createdAtIso: new Date().toISOString(),
            durationSec: dur,
          });
          await refreshClips();
        };
        mr.start();
      } else {
        recorderRef.current = null;
      }

      if (speechSupported && isOnline) {
        attachSpeechRecognition();
      }

      setPhase('active');
    } catch {
      setRecError('تعذر الوصول إلى الميكروفون. يرجى السماح بإذن الميكروفون من إعدادات المتصفح.');
    }
  };

  const pauseSession = () => {
    setPhase('paused');
    shouldRestartAsrRef.current = false;
    monitorRef.current.setPaused(true);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      try {
        recorderRef.current.pause();
      } catch {
        // ignore
      }
    }
  };

  const resumeSession = () => {
    setPhase('active');
    monitorRef.current.setPaused(false);
    setEngine((prev) => ({ ...prev, lastSpeechAtMs: Date.now() }));
    if (recorderRef.current && recorderRef.current.state === 'paused') {
      try {
        recorderRef.current.resume();
      } catch {
        // ignore
      }
    }
    if (speechSupported && isOnline) {
      shouldRestartAsrRef.current = true;
      try {
        recognitionRef.current?.start();
      } catch {
        attachSpeechRecognition();
      }
    }
  };

  const endSession = () => {
    stopHelpAudio();
    teardownStreams();
    setPhase('ended');
  };

  const resetSession = () => {
    stopHelpAudio();
    teardownStreams();
    const fresh = createInitialEngineState(Date.now());
    setEngine(fresh);
    engineRef.current = fresh;
    setLiveTranscript('');
    setAudioSnap(IDLE_AUDIO);
    setSaveFeedback(null);
    setRevealInTestMode(false);
    setPhase('idle');
  };

  const restartCurrentAyah = () => {
    if (!activeToken) return;
    const firstIdx = tokens.findIndex((t) => t.ayahNumber === activeToken.ayahNumber);
    if (firstIdx < 0) return;
    setEngine((prev) => ({
      ...prev,
      cursorIndex: firstIdx,
      status: 'listening',
      activeError: null,
      lastUncertainMessage: null,
      currentWordAttempts: 0,
      hintLevel: 0,
      lastAcceptedNorm: firstIdx > 0 ? tokens[firstIdx - 1].normalized : '',
      lastSpeechAtMs: Date.now(),
    }));
  };

  const requestExtraHint = () => {
    if (mode === 'test') return;
    setEngine((prev) => ({
      ...prev,
      hintLevel: Math.min(5, prev.hintLevel + 1),
      lastSpeechAtMs: Date.now(),
    }));
  };

  const handleManualWordCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const words = manualInput.trim().split(/\s+/).filter(Boolean);
    if (!words.length) return;
    for (const w of words) {
      applySpokenWord(w, 0.9);
    }
    setManualInput('');
  };

  const handleSaveSession = async () => {
    if (!user || !user.emailVerified) {
      setSaveFeedback({ type: 'err', text: 'يرجى تسجيل الدخول وتوثيق البريد الإلكتروني لحفظ الجلسة وربطها بالمراجعة.' });
      return;
    }
    setSavingSession(true);
    setSaveFeedback(null);
    try {
      const res = await syncSmartRecitationSession({
        uid: user.uid,
        surahNumber,
        startAyah,
        endAyah,
        transcriptPreview: liveTranscript,
        tokens,
        state: engine,
        storedLocallyOnly: true,
      });
      setSaveFeedback({
        type: 'ok',
        text: res.markedMastered
          ? 'تم حفظ الجلسة بنجاح وتحديث جدول المراجعة المتباعدة وتوثيق إتقان هذا النطاق.'
          : `تم حفظ الجلسة (${res.savedWordsCount} كلمة صعبة) وجدولة المراجعة القريبة تلقائيًا دون اعتبار الآيات متقنة.`,
      });
    } catch {
      setSaveFeedback({ type: 'err', text: 'تعذر حفظ الجلسة في قاعدة البيانات. تحقق من الاتصال.' });
    } finally {
      setSavingSession(false);
    }
  };

  const handleMarkWordResolved = async (id: string) => {
    if (!user || !user.emailVerified) return;
    try {
      await updateDoc(doc(db, 'difficult_words', id), {
        resolved: true,
        updatedAt: serverTimestamp(),
      });
      setReport((prev) =>
        prev
          ? {
              ...prev,
              difficultWords: prev.difficultWords.map((w) =>
                w.id === id ? { ...w, resolved: true } : w,
              ),
            }
          : prev,
      );
    } catch {
      // ignore error silently
    }
  };

  const handleDeleteClip = async (id: string) => {
    await deleteLocalClip(id);
    await refreshClips();
  };

  // Group verified tokens by ayah for crisp Mushaf-like display
  const tokensByAyah = useMemo(() => {
    const groups: Array<{ ayahNumber: number; words: typeof tokens }> = [];
    for (const t of tokens) {
      let g = groups.find((x) => x.ayahNumber === t.ayahNumber);
      if (!g) {
        g = { ayahNumber: t.ayahNumber, words: [] };
        groups.push(g);
      }
      g.words.push(t);
    }
    return groups;
  }, [tokens]);

  const progressPct = tokens.length ? Math.round((engine.cursorIndex / tokens.length) * 100) : 0;
  const accuracyPct = tokens.length ? Math.round((engine.matchedCount / tokens.length) * 100) : 0;
  const currentHintText = mode === 'memorize' ? computeHintText(activeToken ?? undefined, engine.hintLevel) : null;
  const isMasteredResult = canMarkRangeAsMastered(engine, tokens.length);

  // Error counts by type for session summary
  const errorBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const e of engine.errors) {
      counts[e.type] = (counts[e.type] ?? 0) + 1;
    }
    return Object.entries(counts);
  }, [engine.errors]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#9C7A3C] dark:text-[#C5A059]">
            HIFZ by AMIR · Smart Recitation · رواية حفص عن عاصم · مجاني بالكامل
          </p>
          <h1 className="mt-1.5 font-editorial text-3xl font-bold text-[#1E2421] sm:text-4xl dark:text-[#EDF1EE]">
            التسميع الذكي المباشر
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
            استماع مستمر ومتابعة كلمة بكلمة فوق النص القرآني المعتمد (Tanzil v1.1 – SHA-256)، مع منع تخطي الكلمات
            وتتبع التوقفات والتلميحات المتدرجة والربط التلقائي بنظام المراجعة.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-[#E5E2DA] bg-white p-1 dark:border-[#28332F] dark:bg-[#18201D]">
          <button
            type="button"
            onClick={() => setTab('live')}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md px-4 text-xs font-medium cursor-pointer transition-colors ${
              tab === 'live'
                ? 'bg-[#1B5E4A] text-white dark:bg-[#2F7D63]'
                : 'text-[#4C5550] hover:bg-[#F3F2ED] dark:text-[#A3B0A9] dark:hover:bg-[#222D28]'
            }`}
          >
            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
            <span>جلسة التسميع</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('report')}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md px-4 text-xs font-medium cursor-pointer transition-colors ${
              tab === 'report'
                ? 'bg-[#1B5E4A] text-white dark:bg-[#2F7D63]'
                : 'text-[#4C5550] hover:bg-[#F3F2ED] dark:text-[#A3B0A9] dark:hover:bg-[#222D28]'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>تقرير الكلمات الصعبة</span>
          </button>
        </div>
      </div>

      {/* Honest scientific & free-technology disclosure */}
      <div className="mt-5 rounded-xl border border-[#D9CFC0] bg-[#FAF7F2] px-5 py-4 text-xs leading-7 text-[#4C5550] dark:border-[#3D3628] dark:bg-[#1E1C17] dark:text-[#C2B9A7]">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-1 h-4 w-4 shrink-0 text-[#9C7A3C] dark:text-[#C5A059]" aria-hidden="true" />
          <div>
            <strong>شفافية علمية وتقنية:</strong> يعمل النظام مجانًا عبر مراقبة الصوت محليًا (Web Audio API) والتعرف
            الصوتي المباشر في المتصفح (Web Speech API). لا يُستخدم الذكاء الاصطناعي (Gemini) لتوليد أو تعديل النص
            القرآني مطلقًا. هذه الأداة <strong>مساعدة لمتابعة الكلمات والاسترجاع فقط وليست بديلًا عن معلم مجاز</strong>؛
            لا يمكنها الحكم القطعي على أحكام التجويد (المدود، الغنة، الإخفاء، القلقلة، المخارج).
            {!speechSupported && (
              <span className="mt-1 block font-semibold text-red-700 dark:text-red-400">
                متصفحك الحالي لا يدعم التعرف الصوتي المستمر؛ يمكنك استخدام الإدخال اليدوي للاختبار أو التسجيل المحلي للاستماع لنفسك.
              </span>
            )}
            {!isOnline && (
              <span className="mt-1 block font-semibold text-amber-800 dark:text-amber-300">
                أنت غير متصل بالإنترنت حاليًا: يعمل فحص جودة الميكروفون محليًا، بينما يحتاج التعرف الصوتي في المتصفح إلى اتصال إنترنت.
              </span>
            )}
          </div>
        </div>
      </div>

      {tab === 'report' ? (
        <section className="mt-6 space-y-6">
          {!user || !user.emailVerified ? (
            <div className="rounded-xl border border-[#E5E2DA] bg-white p-8 text-sm text-[#4C5550] dark:border-[#28332F] dark:bg-[#18201D] dark:text-[#A3B0A9]">
              سجّل الدخول ووثّق بريدك الإلكتروني لعرض تقرير الكلمات الصعبة والآيات المتقنة وجلسات التسميع عبر حسابك.
            </div>
          ) : loadingReport ? (
            <p className="text-sm text-[#5A635E]">جاري تحميل تقريرك الحقيقي من قاعدة البيانات...</p>
          ) : report ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: 'عدد جلسات التسميع', val: String(report.totalSessions) },
                  { label: 'نطاقات متقنة بدون أخطاء', val: String(report.masteredRanges.length) },
                  { label: 'نطاقات تحتاج مراجعة', val: String(report.reviewRanges.filter((r) => r.needsHardReview).length) },
                  { label: 'كلمات صعبة نشطة', val: String(report.difficultWords.filter((w) => !w.resolved).length) },
                ].map((k) => (
                  <div
                    key={k.label}
                    className="rounded-xl border border-[#E5E2DA] bg-white p-5 dark:border-[#28332F] dark:bg-[#18201D]"
                  >
                    <p className="text-xs text-[#5A635E] dark:text-[#9BA8A1]">{k.label}</p>
                    <p className="mt-2 font-editorial text-2xl font-bold tabular-nums">{k.val}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-[#E5E2DA] bg-white p-6 dark:border-[#28332F] dark:bg-[#18201D]">
                <h2 className="text-base font-semibold">الكلمات الصعبة والأخطاء المتكررة عبر الجلسات</h2>
                {report.difficultWords.length === 0 ? (
                  <p className="mt-3 text-sm text-[#5A635E]">لا توجد كلمات صعبة مسجلة حتى الآن.</p>
                ) : (
                  <div className="mt-4 divide-y divide-[#E5E2DA] dark:divide-[#28332F]">
                    {report.difficultWords.map((w) => (
                      <div key={w.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div>
                          <p className="font-editorial text-xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
                            {w.wordText}{' '}
                            <span className="font-sans text-xs font-normal text-[#6B746F] tabular-nums">
                              (سورة {w.surahNumber} · آية {w.ayahNumber})
                            </span>
                          </p>
                          <p className="mt-0.5 text-xs text-[#5A635E] tabular-nums">
                            {errorTypeLabelAr(w.lastErrorType)} · {w.errorCount} أخطاء في {w.sessionCount} جلسات
                            {w.sessionCount >= 2 && !w.resolved && ' · يُنصح بإعادة حفظ الآية'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSurahNumber(w.surahNumber);
                              setStartAyah(w.ayahNumber);
                              setEndAyah(w.ayahNumber);
                              resetSession();
                              setTab('live');
                            }}
                            className="min-h-[34px] rounded-lg border border-[#1B5E4A] px-3 text-xs font-medium text-[#1B5E4A] cursor-pointer hover:bg-[#EEF4F1] dark:border-[#4DA88A] dark:text-[#4DA88A]"
                          >
                            تدريب الآن
                          </button>
                          {!w.resolved ? (
                            <button
                              type="button"
                              onClick={() => void handleMarkWordResolved(w.id)}
                              className="min-h-[34px] rounded-lg border border-[#D4CFC3] px-3 text-xs cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36]"
                            >
                              تم التثبيت
                            </button>
                          ) : (
                            <span className="text-xs font-medium text-[#1B5E4A] dark:text-[#4DA88A]">مثبّتة ✓</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                <div className="rounded-xl border border-[#E5E2DA] bg-white p-6 dark:border-[#28332F] dark:bg-[#18201D]">
                  <h2 className="text-base font-semibold">نطاقات متقنة</h2>
                  {report.masteredRanges.length === 0 ? (
                    <p className="mt-3 text-sm text-[#5A635E]">لم يُوثّق نطاق خالٍ من الأخطاء بعد.</p>
                  ) : (
                    <ul className="mt-3 space-y-2 text-sm tabular-nums">
                      {report.masteredRanges.map((r, i) => (
                        <li key={i} className="flex items-center justify-between">
                          <span>سورة {r.surahNumber} · الآيات {r.startAyah}–{r.endAyah}</span>
                          <span className="text-xs text-[#1B5E4A] dark:text-[#4DA88A]">متقن</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-xl border border-[#E5E2DA] bg-white p-6 dark:border-[#28332F] dark:bg-[#18201D]">
                  <h2 className="text-base font-semibold">المراجعة المجدولة تلقائيًا</h2>
                  {report.reviewRanges.length === 0 ? (
                    <p className="mt-3 text-sm text-[#5A635E]">لا توجد مراجعات مجدولة بعد.</p>
                  ) : (
                    <ul className="mt-3 space-y-2 text-sm tabular-nums">
                      {report.reviewRanges.slice(0, 10).map((r, i) => (
                        <li key={i} className="flex items-center justify-between">
                          <span>سورة {r.surahNumber} · الآيات {r.startAyah}–{r.endAyah}</span>
                          <span className={`text-xs ${r.needsHardReview ? 'text-amber-700 dark:text-amber-400' : 'text-[#5A635E]'}`}>
                            {r.needsHardReview ? 'مراجعة عاجلة' : new Date(r.dueDateIso).toLocaleDateString('ar-EG')}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </>
          ) : null}
        </section>
      ) : (
        <>
          {/* Mode Switch + Surah Selector + Settings Toggle */}
          <div className="mt-6 rounded-xl border border-[#E5E2DA] bg-white p-5 dark:border-[#28332F] dark:bg-[#18201D]">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={phase === 'active' || phase === 'paused'}
                  onClick={() => setMode('memorize')}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-4 text-xs font-medium cursor-pointer disabled:opacity-60 ${
                    mode === 'memorize'
                      ? 'border-[#1B5E4A] bg-[#EEF4F1] text-[#1B5E4A] dark:border-[#4DA88A] dark:bg-[#192822] dark:text-[#4DA88A]'
                      : 'border-[#D4CFC3] text-[#4C5550] dark:border-[#2E3B36] dark:text-[#A3B0A9]'
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>وضع الحفظ (مع تلميحات)</span>
                </button>
                <button
                  type="button"
                  disabled={phase === 'active' || phase === 'paused'}
                  onClick={() => setMode('test')}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-4 text-xs font-medium cursor-pointer disabled:opacity-60 ${
                    mode === 'test'
                      ? 'border-[#9C7A3C] bg-[#FAF4E8] text-[#7D5E24] dark:border-[#C5A059] dark:bg-[#282217] dark:text-[#E5C98A]'
                      : 'border-[#D4CFC3] text-[#4C5550] dark:border-[#2E3B36] dark:text-[#A3B0A9]'
                  }`}
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>وضع الاختبار (بدون تلميحات تلقائية)</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowSettings((p) => !p)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4CFC3] px-3.5 text-xs font-medium cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:hover:bg-[#222D28]"
              >
                <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>إعدادات التسميع والتدرج</span>
              </button>
            </div>

            {quran && currentSurah && (
              <div className="mt-4 grid gap-4 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#5A635E]">السورة</label>
                  <select
                    disabled={phase === 'active' || phase === 'paused'}
                    value={surahNumber}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      setSurahNumber(n);
                      const s = quran.bundle.surahs.find((x) => x.number === n);
                      setStartAyah(1);
                      setEndAyah(Math.min(7, s?.numberOfAyahs ?? 1));
                      resetSession();
                    }}
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-white px-3 text-sm disabled:opacity-60 dark:border-[#2E3B36] dark:bg-[#18201D]"
                  >
                    {quran.bundle.surahs.map((s) => (
                      <option key={s.number} value={s.number}>
                        {s.number}. {s.name} ({s.numberOfAyahs} آية)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5A635E]">من آية</label>
                  <input
                    disabled={phase === 'active' || phase === 'paused'}
                    type="number"
                    min={1}
                    max={currentSurah.numberOfAyahs}
                    value={startAyah}
                    onChange={(e) => {
                      const val = Math.max(1, Math.min(currentSurah.numberOfAyahs, Number(e.target.value) || 1));
                      setStartAyah(val);
                      if (endAyah < val) setEndAyah(val);
                      resetSession();
                    }}
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-transparent px-3 text-sm tabular-nums disabled:opacity-60 dark:border-[#2E3B36]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5A635E]">إلى آية</label>
                  <input
                    disabled={phase === 'active' || phase === 'paused'}
                    type="number"
                    min={startAyah}
                    max={currentSurah.numberOfAyahs}
                    value={endAyah}
                    onChange={(e) => {
                      setEndAyah(Math.max(startAyah, Math.min(currentSurah.numberOfAyahs, Number(e.target.value) || startAyah)));
                      resetSession();
                    }}
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-transparent px-3 text-sm tabular-nums disabled:opacity-60 dark:border-[#2E3B36]"
                  />
                </div>
              </div>
            )}

            {showSettings && (
              <div className="mt-5 grid gap-4 border-t border-[#E5E2DA] pt-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-[#28332F]">
                <div>
                  <label className="block text-xs font-medium text-[#5A635E]">القارئ المعتمد للتصحيح الصوتي</label>
                  <select
                    value={reciterFolder}
                    onChange={(e) => setReciterFolder(e.target.value)}
                    className="mt-1.5 h-9 w-full rounded-lg border border-[#D4CFC3] bg-white px-2.5 text-xs dark:border-[#2E3B36] dark:bg-[#18201D]"
                  >
                    {VERIFIED_RECITERS.map((r) => (
                      <option key={r.id} value={r.folder}>{r.nameAr}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5A635E]">مدة الانتظار قبل التلميح (ثوانٍ)</label>
                  <input
                    type="number"
                    min={3}
                    max={20}
                    value={pauseWaitSec}
                    onChange={(e) => setPauseWaitSec(Math.max(3, Math.min(20, Number(e.target.value) || 6)))}
                    className="mt-1.5 h-9 w-full rounded-lg border border-[#D4CFC3] bg-transparent px-2.5 text-xs tabular-nums dark:border-[#2E3B36]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5A635E]">أقصى مستوى مساعدة تلقائية (1–5)</label>
                  <select
                    value={maxHelpLevel}
                    onChange={(e) => setMaxHelpLevel(Number(e.target.value))}
                    className="mt-1.5 h-9 w-full rounded-lg border border-[#D4CFC3] bg-white px-2.5 text-xs dark:border-[#2E3B36] dark:bg-[#18201D]"
                  >
                    <option value={1}>1 – انتظار وتنبيه فقط</option>
                    <option value={2}>2 – تلميح أول حرف</option>
                    <option value={3}>3 – جزء مساعد من الكلمة</option>
                    <option value={4}>4 – تشغيل الآية من القارئ</option>
                    <option value={5}>5 – طلب إعادة الآية</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5A635E]">نطاق لغة المتصفح الصوتي</label>
                  <select
                    value={speechLang}
                    onChange={(e) => setSpeechLang(e.target.value)}
                    className="mt-1.5 h-9 w-full rounded-lg border border-[#D4CFC3] bg-white px-2.5 text-xs dark:border-[#2E3B36] dark:bg-[#18201D]"
                  >
                    <option value="ar-SA">العربية (ar-SA) – الأفضل للفصحى</option>
                    <option value="ar-EG">العربية (ar-EG)</option>
                    <option value="ar-AE">العربية (ar-AE)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5A635E]">إعطاء تلميح بعد خطأ رقم</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={escalation.hintAfterAttempts}
                    onChange={(e) =>
                      setEscalation((p) => ({
                        ...p,
                        hintAfterAttempts: Math.max(1, Math.min(5, Number(e.target.value) || 2)),
                      }))
                    }
                    className="mt-1.5 h-9 w-full rounded-lg border border-[#D4CFC3] bg-transparent px-2.5 text-xs tabular-nums dark:border-[#2E3B36]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5A635E]">تشغيل القارئ بعد خطأ رقم</label>
                  <input
                    type="number"
                    min={2}
                    max={6}
                    value={escalation.replayWordAfterAttempts}
                    onChange={(e) =>
                      setEscalation((p) => ({
                        ...p,
                        replayWordAfterAttempts: Math.max(2, Math.min(6, Number(e.target.value) || 3)),
                      }))
                    }
                    className="mt-1.5 h-9 w-full rounded-lg border border-[#D4CFC3] bg-transparent px-2.5 text-xs tabular-nums dark:border-[#2E3B36]"
                  />
                </div>
                <div className="sm:col-span-2 flex items-center gap-2 pt-4">
                  <input
                    id="opt-local-audio"
                    type="checkbox"
                    checked={saveAudioLocally}
                    onChange={(e) => setSaveAudioLocally(e.target.checked)}
                    className="h-4 w-4 accent-[#1B5E4A]"
                  />
                  <label htmlFor="opt-local-audio" className="text-xs text-[#4C5550] dark:text-[#A3B0A9]">
                    حفظ نسخة صوتية <strong>محليًا على جهازي فقط (IndexedDB)</strong> للمراجعة الذاتية
                    {isKid && ' (معطل افتراضيًا لحماية خصوصية الأطفال)'}
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Privacy Consent before Live Listening */}
          {phase === 'idle' && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#E5E2DA] bg-white px-5 py-3.5 text-xs leading-6 text-[#4C5550] dark:border-[#28332F] dark:bg-[#18201D] dark:text-[#A3B0A9]">
              <input
                id="privacy-consent-recite"
                type="checkbox"
                checked={privacyAccepted}
                onChange={(e) => setPrivacyAccepted(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 accent-[#1B5E4A]"
              />
              <label htmlFor="privacy-consent-recite" className="cursor-pointer">
                أوافق على استخدام الميكروفون للاستماع المباشر. أعلم أن التعرف الصوتي في المتصفح (Web Speech API) يعالج
                الصوت عبر خدمة المتصفح المجانية، وأن منصة HIFZ by AMIR <strong>لا ترفع صوتي إلى خوادمها أو تخزنه سحابيًا</strong>.
              </label>
            </div>
          )}

          {/* Live Control Bar & Audio Quality Indicator */}
          <div className="mt-4 rounded-xl border border-[#E5E2DA] bg-white p-5 dark:border-[#28332F] dark:bg-[#18201D]">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2.5">
                {phase === 'idle' || phase === 'ended' ? (
                  <button
                    type="button"
                    onClick={() => void startSession()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#1B5E4A] px-6 text-sm font-medium text-white cursor-pointer hover:bg-[#144838] dark:bg-[#2F7D63]"
                  >
                    <Mic className="h-4 w-4" aria-hidden="true" />
                    <span>{phase === 'ended' ? 'بدء جلسة جديدة' : 'بدء التسميع المباشر'}</span>
                  </button>
                ) : (
                  <>
                    {phase === 'active' ? (
                      <button
                        type="button"
                        onClick={pauseSession}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#D4CFC3] px-5 text-sm font-medium cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36]"
                      >
                        <Pause className="h-4 w-4" aria-hidden="true" />
                        <span>إيقاف مؤقت</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={resumeSession}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#1B5E4A] px-5 text-sm font-medium text-white cursor-pointer"
                      >
                        <Play className="h-4 w-4" aria-hidden="true" />
                        <span>استكمال التسميع</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={endSession}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-red-700 px-5 text-sm font-medium text-white cursor-pointer hover:bg-red-800"
                    >
                      <Square className="h-4 w-4" aria-hidden="true" />
                      <span>إنهاء الجلسة</span>
                    </button>
                  </>
                )}

                {phase !== 'idle' && mode === 'memorize' && activeToken && (
                  <button
                    type="button"
                    onClick={requestExtraHint}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#9C7A3C] px-3.5 text-xs font-medium text-[#7D5E24] cursor-pointer hover:bg-[#FAF4E8] dark:border-[#C5A059] dark:text-[#E5C98A]"
                  >
                    <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>طلب تلميح</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => (playingHelpAudio ? stopHelpAudio() : playVerifiedAyahAudio(activeAyahNumber))}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4CFC3] px-3.5 text-xs font-medium cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36]"
                >
                  <Volume2 className="h-3.5 w-3.5 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
                  <span>{playingHelpAudio ? 'إيقاف القارئ' : `تشغيل التلاوة الصحيحة (${activeReciter.nameAr})`}</span>
                </button>
              </div>

              {/* Live Mic Quality Meter */}
              <div className="flex items-center gap-3 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  {phase === 'active' ? (
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-600 animate-pulse" aria-hidden="true" />
                  ) : (
                    <MicOff className="h-3.5 w-3.5 text-[#6B746F]" aria-hidden="true" />
                  )}
                  <span>
                    {phase === 'active'
                      ? audioSnap.isSpeaking
                        ? 'يستمع لك الآن'
                        : 'في انتظار الصوت'
                      : phase === 'paused'
                        ? 'متوقف مؤقتًا'
                        : 'جاهز للبدء'}
                  </span>
                </span>
                <div className="h-2 w-20 overflow-hidden rounded-full bg-[#ECEAE3] dark:bg-[#222D28]" aria-label="مستوى الصوت">
                  <div
                    className={`h-full transition-all duration-100 ${
                      audioSnap.isClipping ? 'bg-red-600' : 'bg-[#1B5E4A] dark:bg-[#4DA88A]'
                    }`}
                    style={{ width: `${Math.round(audioSnap.level * 100)}%` }}
                  />
                </div>
                <span
                  className={`font-medium ${
                    audioSnap.quality === 'good'
                      ? 'text-[#1B5E4A] dark:text-[#4DA88A]'
                      : audioSnap.quality === 'fair'
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  جودة: {audioSnap.quality === 'good' ? 'جيدة' : audioSnap.quality === 'fair' ? 'متوسطة' : 'منخفضة'}
                </span>
              </div>
            </div>

            {recError && <p className="mt-3 text-xs text-red-700 dark:text-red-400">{recError}</p>}

            {/* Live Status Strip */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E2DA] pt-3.5 text-xs tabular-nums dark:border-[#28332F]">
              <span>
                {currentSurah?.name ?? `سورة ${surahNumber}`} · الآية الحالية: <strong>{activeAyahNumber}</strong> ·
                التقدم: <strong>{progressPct}%</strong> ({engine.cursorIndex}/{tokens.length} كلمة)
              </span>
              <span>
                الأخطاء المسجلة: <strong className="text-red-700 dark:text-red-400">{engine.errors.length}</strong> ·
                محاولات الكلمة الحالية: <strong>{engine.currentWordAttempts}</strong> ·
                قراءات غير مؤكدة تم تجاهلها: <strong>{engine.uncertainCount}</strong>
              </span>
            </div>
          </div>

          {/* Active Error / Uncertain / Progressive Hint Panel */}
          {(engine.activeError || engine.lastUncertainMessage || currentHintText || engine.status === 'paused_forgotten') && (
            <div
              className={`mt-4 rounded-xl border p-5 text-sm ${
                engine.status === 'locked_error'
                  ? 'border-red-300 bg-red-50/70 dark:border-red-900/60 dark:bg-red-950/20'
                  : engine.status === 'uncertain'
                    ? 'border-amber-300 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/20'
                    : 'border-[#D9CFC0] bg-[#FAF7F2] dark:border-[#3D3628] dark:bg-[#1E1C17]'
              }`}
            >
              {engine.status === 'locked_error' && engine.activeError && (
                <div>
                  <p className="font-semibold text-red-800 dark:text-red-300">
                    تم إيقاف التقدم عند موضع الخطأ — {errorTypeLabelAr(engine.activeError.type)} (محاولة #{engine.activeError.attemptNumber})
                  </p>
                  <p className="mt-1 text-xs leading-6 text-red-700 dark:text-red-200">{engine.activeError.messageAr}</p>
                  {engine.activeError.spokenWord && (
                    <p className="mt-1 text-xs text-[#5A635E] dark:text-[#A3B0A9]">
                      الكلمة الملتقطة تقريبًا: «{engine.activeError.spokenWord}»
                    </p>
                  )}
                </div>
              )}

              {engine.status === 'uncertain' && engine.lastUncertainMessage && (
                <p className="text-xs font-medium text-amber-900 dark:text-amber-200">{engine.lastUncertainMessage}</p>
              )}

              {engine.status === 'paused_forgotten' && (
                <p className="text-xs font-medium text-[#7D5E24] dark:text-[#E5C98A]">
                  توقفت لمدة تتجاوز {pauseWaitSec} ثوانٍ عند الآية {activeAyahNumber}. خذ وقتك أو استعن بالتلميح.
                </p>
              )}

              {currentHintText && mode === 'memorize' && (
                <p className="mt-2 rounded-lg bg-white/80 px-3.5 py-2 text-sm font-medium text-[#1B5E4A] dark:bg-[#111614] dark:text-[#4DA88A]">
                  تلميح مساعد (المستوى {engine.hintLevel}): {currentHintText}
                </p>
              )}

              {mode === 'memorize' && engine.hintLevel >= 5 && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-xs text-[#7D5E24] dark:text-[#E5C98A]">
                    المستوى 5: يُنصح بإعادة الآية {activeAyahNumber} من بدايتها لتثبيت الحفظ.
                  </span>
                  <button
                    type="button"
                    onClick={restartCurrentAyah}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#1B5E4A] bg-white px-3 text-xs font-medium text-[#1B5E4A] cursor-pointer dark:bg-[#18201D] dark:text-[#4DA88A]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>إعادة الآية {activeAyahNumber} من بدايتها</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Verified Quran Text Board with Live Word Tracking */}
          <div className="mt-5 rounded-xl border border-[#E5E2DA] bg-white p-6 sm:p-8 dark:border-[#28332F] dark:bg-[#18201D]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E2DA] pb-3 dark:border-[#28332F]">
              <span className="text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">
                النص القرآني المعتمد (Tanzil v1.1 – حفص عن عاصم) · لا يُعدَّل النص أبدًا
              </span>
              {mode === 'test' && (
                <button
                  type="button"
                  onClick={() => setRevealInTestMode((p) => !p)}
                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#D4CFC3] px-3 text-xs cursor-pointer dark:border-[#2E3B36]"
                >
                  {revealInTestMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  <span>{revealInTestMode ? 'إخفاء الآيات للاختبار' : 'إظهار الآيات للمراجعة'}</span>
                </button>
              )}
            </div>

            {!quran ? (
              <p className="text-sm text-[#5A635E]">جاري التحقق من البصمة الرقمية للنص القرآني...</p>
            ) : (
              <div className="space-y-6" dir="rtl">
                {tokensByAyah.map((group) => (
                  <div
                    key={group.ayahNumber}
                    className={`rounded-xl p-4 transition-colors ${
                      group.ayahNumber === activeAyahNumber && phase !== 'idle'
                        ? 'bg-[#F7F6F2] ring-1 ring-[#1B5E4A]/25 dark:bg-[#141A18] dark:ring-[#4DA88A]/30'
                        : ''
                    }`}
                  >
                    <p className="font-editorial text-2xl leading-[2.4] text-[#1E2421] sm:text-3xl dark:text-[#EDF1EE]">
                      {group.words.map((token) => {
                        const isMatched = token.globalIndex < engine.cursorIndex;
                        const isCurrent = token.globalIndex === engine.cursorIndex && phase !== 'idle' && phase !== 'ended';
                        const isErrorLocked = isCurrent && engine.status === 'locked_error';
                        const shouldMask = mode === 'test' && !isMatched && !revealInTestMode && phase !== 'ended';

                        return (
                          <span
                            key={token.globalIndex}
                            className={`mx-1 inline-block rounded px-1.5 transition-colors ${
                              isMatched
                                ? 'bg-[#EEF4F1] text-[#1B5E4A] dark:bg-[#192822] dark:text-[#66C2A3]'
                                : isErrorLocked
                                  ? 'bg-red-100 text-red-900 ring-2 ring-red-500 dark:bg-red-950/60 dark:text-red-200'
                                  : isCurrent
                                    ? 'bg-[#FAF4E8] text-[#1E2421] ring-2 ring-[#9C7A3C] dark:bg-[#282217] dark:text-[#EDF1EE] dark:ring-[#C5A059]'
                                    : 'text-[#6B746F] dark:text-[#7F8C85]'
                            }`}
                          >
                            {shouldMask ? '••••' : token.originalText}
                          </span>
                        );
                      })}{' '}
                      <span className="font-sans text-base text-[#9C7A3C] tabular-nums dark:text-[#C5A059]">
                        ﴿{group.ayahNumber}﴾
                      </span>
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Live Transcript & Optional Fallback Verification Input */}
            {(liveTranscript || phase === 'active' || !speechSupported) && (
              <div className="mt-6 border-t border-[#E5E2DA] pt-4 dark:border-[#28332F]">
                {liveTranscript && (
                  <div className="mb-3">
                    <p className="text-xs font-medium text-[#5A635E]">الكلام الملتقط لحظيًا (مساعدة فقط):</p>
                    <p className="mt-1 rounded-lg bg-[#F7F6F2] px-4 py-2.5 text-sm leading-7 dark:bg-[#111614]">
                      {liveTranscript}
                    </p>
                  </div>
                )}

                {phase === 'active' && (
                  <form onSubmit={handleManualWordCheck} className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={manualInput}
                      onChange={(e) => setManualInput(e.target.value)}
                      placeholder="اختبار يدوي للمحرك أو عند غياب دعم الصوت في المتصفح…"
                      className="h-9 flex-1 min-w-[200px] rounded-lg border border-[#D4CFC3] bg-transparent px-3 text-xs dark:border-[#2E3B36]"
                    />
                    <button
                      type="submit"
                      className="min-h-[36px] rounded-lg border border-[#1B5E4A] px-4 text-xs font-medium text-[#1B5E4A] cursor-pointer dark:border-[#4DA88A] dark:text-[#4DA88A]"
                    >
                      تحقق من الكلمة
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* Session Summary Card */}
          {phase === 'ended' && (
            <section className="mt-6 rounded-xl border border-[#1B5E4A]/30 bg-white p-6 dark:border-[#4DA88A]/30 dark:bg-[#18201D]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {isMasteredResult ? (
                    <CheckCircle2 className="h-5 w-5 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="h-5 w-5 text-[#9C7A3C] dark:text-[#C5A059]" aria-hidden="true" />
                  )}
                  <h2 className="font-editorial text-2xl font-bold">ملخص جلسة التسميع</h2>
                </div>
                <span
                  className={`text-xs font-semibold ${
                    isMasteredResult ? 'text-[#1B5E4A] dark:text-[#4DA88A]' : 'text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {isMasteredResult ? 'مؤهل للتسجيل كمتقن (0 أخطاء)' : 'يحتاج مراجعة قبل اعتباره متقنًا'}
                </span>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-4">
                <div className="rounded-lg bg-[#F7F6F2] p-4 dark:bg-[#111614]">
                  <p className="text-xs text-[#5A635E]">نسبة المطابقة النصية</p>
                  <p className="mt-1 font-editorial text-2xl font-bold tabular-nums">{accuracyPct}%</p>
                </div>
                <div className="rounded-lg bg-[#F7F6F2] p-4 dark:bg-[#111614]">
                  <p className="text-xs text-[#5A635E]">الكلمات المطابقة بالترتيب</p>
                  <p className="mt-1 font-editorial text-2xl font-bold tabular-nums">
                    {engine.matchedCount}/{tokens.length}
                  </p>
                </div>
                <div className="rounded-lg bg-[#F7F6F2] p-4 dark:bg-[#111614]">
                  <p className="text-xs text-[#5A635E]">عدد الأخطاء والتوقفات</p>
                  <p className="mt-1 font-editorial text-2xl font-bold tabular-nums">{engine.errors.length}</p>
                </div>
                <div className="rounded-lg bg-[#F7F6F2] p-4 dark:bg-[#111614]">
                  <p className="text-xs text-[#5A635E]">آيات تحتاج إعادة مراجعة</p>
                  <p className="mt-1 font-editorial text-2xl font-bold tabular-nums">
                    {engine.ayahsWithErrors.length ? engine.ayahsWithErrors.join('، ') : 'لا يوجد'}
                  </p>
                </div>
              </div>

              {errorBreakdown.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-3 text-xs text-[#4C5550] dark:text-[#A3B0A9]">
                  {errorBreakdown.map(([type, count]) => (
                    <span key={type} className="rounded-lg border border-[#E5E2DA] px-3 py-1.5 tabular-nums dark:border-[#28332F]">
                      {errorTypeLabelAr(type as Parameters<typeof errorTypeLabelAr>[0])}: <strong>{count}</strong>
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={savingSession}
                  onClick={() => void handleSaveSession()}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#1B5E4A] px-5 text-sm font-medium text-white cursor-pointer disabled:opacity-60 dark:bg-[#2F7D63]"
                >
                  <span>{savingSession ? 'جاري الحفظ...' : 'حفظ النتيجة والربط بجدول المراجعة'}</span>
                </button>
                <button
                  type="button"
                  onClick={resetSession}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#D4CFC3] px-5 text-sm font-medium cursor-pointer dark:border-[#2E3B36]"
                >
                  إعادة التسميع
                </button>
              </div>
              {saveFeedback && (
                <p
                  className={`mt-3 text-xs ${
                    saveFeedback.type === 'ok'
                      ? 'text-[#1B5E4A] dark:text-[#4DA88A]'
                      : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {saveFeedback.text}
                </p>
              )}
            </section>
          )}

          {/* Local Recordings (Preserved from original RecitePage) */}
          <section className="mt-8">
            <h2 className="text-base font-semibold text-[#1E2421] tabular-nums dark:text-[#EDF1EE]">
              تسجيلاتك الصوتية المحلية على هذا الجهاز فقط ({clips.length})
            </h2>
            {clips.length === 0 ? (
              <p className="mt-2 text-xs text-[#5A635E] dark:text-[#9BA8A1]">
                لا توجد تسجيلات محلية محفوظة (الحفظ المحلي اختياري ومعطّل افتراضيًا لحماية خصوصيتك).
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {clips.map((clip) => (
                  <div
                    key={clip.id}
                    className="flex flex-col gap-3 rounded-xl border border-[#E5E2DA] bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#28332F] dark:bg-[#18201D]"
                  >
                    <div>
                      <p className="text-sm font-medium">
                        سورة {clip.surahNumber} · الآيات {clip.startAyah}–{clip.endAyah}
                      </p>
                      <p className="text-xs text-[#6B746F] tabular-nums">
                        {new Date(clip.createdAtIso).toLocaleString('ar-EG')} · {clip.durationSec} ثانية
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <audio controls src={clip.url} className="h-9 max-w-[240px]" />
                      <button
                        type="button"
                        onClick={() => void handleDeleteClip(clip.id)}
                        aria-label="حذف التسجيل المحلي"
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-300 text-red-700 cursor-pointer hover:bg-red-50 dark:border-red-900/60 dark:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
