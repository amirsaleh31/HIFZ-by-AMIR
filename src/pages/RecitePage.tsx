import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudUpload,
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
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { useAuth } from '../context/AuthContext';
import { formatAyahCount } from '../lib/arabic-format';
import {
  ASR_LIFECYCLE_LABELS_AR,
  classifySpeechRecognitionError,
  getAsrRestartDelayMs,
  getOnResultDropReason,
  isConfirmedListening,
  resolveDisplayedSheikhLabel,
  runWithSheikhGuardCleanup,
  type AsrLifecycleState,
} from '../lib/asr-lifecycle';
import { LiveAudioMonitor, type AudioMonitorSnapshot } from '../lib/audio-monitor';
import {
  VERIFIED_RECITERS,
  buildEveryAyahUrl,
  getReciterByFolder,
} from '../lib/audio-recitation';
import {
  AudioSegmentPlayer,
  preloadAyahResources,
  reciterSupportsWordSegments,
  resolveWordSlicePlayback,
} from '../lib/audio-segments';
import { db } from '../lib/firebase';
import {
  markGuestDifficultWordResolved,
  recordGuestRecitationSession,
  syncGuestDataToCloud,
} from '../lib/guest-store';
import {
  deleteLocalClip,
  listLocalClips,
  saveLocalClip,
  type LocalRecitationClip,
} from '../lib/local-audio';
import { loadVerifiedQuran, type VerifiedQuranState } from '../lib/quran-loader';
import {
  loadGuestRecitationReport,
  loadRecitationReport,
  syncSmartRecitationSession,
  type RecitationReportSummary,
} from '../lib/recitation-sync';
import {
  RECITATION_SETTINGS_EVENT,
  canPlaySheikhCorrectionAudio,
  loadRecitationSettings,
  resolveMatchAccuracyConfidence,
  resolveVadSensitivity,
  saveRecitationSettings,
  type MatchAccuracyLevel,
  type RecitationSettings,
} from '../lib/recitation-settings';
import {
  DEFAULT_ESCALATION_CONFIG,
  SHEIKH_STATE_LABELS_AR,
  canMarkRangeAsMastered,
  computeHintText,
  createAsrResultTracker,
  createInitialEngineState,
  createSilencePromptTracker,
  diagnosePromptTargetResolution,
  errorTypeLabelAr,
  evaluateSilencePromptAttempt,
  extractAsrResultDelta,
  processSpokenWord,
  recordAsrWordOutcome,
  registerSilencePrompt,
  resolveCorrectionTriggerConfig,
  resolveErrorCorrectionAction,
  resolveWordHighlightState,
  shouldExecuteDeferredPrompt,
  tokenizeVerifiedAyahs,
  type AsrDeltaWord,
  type AsrResultTracker,
  type AsrWordDisposition,
  type AudioQualityLevel,
  type CorrectionScope,
  type CorrectionTriggerMode,
  type EngineState,
  type EscalationConfig,
  type RecitationMode,
  type SheikhSessionState,
  type SilenceBehavior,
  type SilencePromptTracker,
} from '../lib/smart-recitation-engine';
import { claimActiveAudio, registerAudioStopHandler } from '../lib/audio-coordinator';
import { ReciteTutorialModal } from '../components/recite/ReciteTutorialModal';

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
  onstart?: (() => void) | null;
  onaudiostart?: (() => void) | null;
  onsoundstart?: (() => void) | null;
  onspeechstart?: (() => void) | null;
  onresult: ((ev: SpeechEventLike) => void) | null;
  onnomatch?: (() => void) | null;
  onaudioend?: (() => void) | null;
  onspeechend?: (() => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

type SessionPhase = 'idle' | 'active' | 'paused' | 'ended';
type PageTab = 'live' | 'report';

const ECHO_COOLDOWN_MS = 400;

const IDLE_AUDIO: AudioMonitorSnapshot = {
  level: 0,
  noiseFloor: 0.015,
  isSpeaking: false,
  isClipping: false,
  quality: 'good',
  silenceSeconds: 0,
  pauseKind: 'none',
  breathingPauseCount: 0,
  longPauseCount: 0,
  micConnected: true,
};

const RECITE_TUTORIAL_KEY = 'hifz_recite_tutorial_seen_v1';

interface NumberStepperProps {
  id: string;
  value: number;
  min: number;
  max: number;
  disabled?: boolean;
  onChange: (nextValue: number) => void;
  heightClass?: string;
  textClass?: string;
  ariaLabelAr: string;
}

function NumberStepper({
  id,
  value,
  min,
  max,
  disabled = false,
  onChange,
  heightClass = 'h-10',
  textClass = 'text-sm',
  ariaLabelAr,
}: NumberStepperProps) {
  const clamp = (n: number) => Math.max(min, Math.min(max, n));
  return (
    <div
      className={`mt-1.5 flex ${heightClass} w-full items-stretch overflow-hidden rounded-lg border border-[#C5D0E0] bg-white dark:border-[#2B4469] dark:bg-[#0E1C31] ${
        disabled ? 'opacity-60' : ''
      }`}
    >
      <input
        id={id}
        type="number"
        min={min}
        max={max}
        disabled={disabled}
        value={value}
        onChange={(e) => {
          const parsed = Number(e.target.value);
          if (!Number.isNaN(parsed)) onChange(clamp(parsed));
        }}
        className={`w-full min-w-0 flex-1 bg-transparent px-3 ${textClass} tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}
      />
      <div className="flex w-9 shrink-0 flex-col border-r border-[#C5D0E0] bg-[#F5F7FB] dark:border-[#2B4469] dark:bg-[#141A18]">
        <button
          type="button"
          disabled={disabled || value >= max}
          onClick={() => onChange(clamp(value + 1))}
          aria-label={`زيادة ${ariaLabelAr}`}
          className="flex flex-1 items-center justify-center border-b border-[#C5D0E0] text-[#12694D] transition-colors cursor-pointer hover:bg-[#EAF2EE] active:bg-[#DCEAE3] disabled:cursor-not-allowed disabled:opacity-35 dark:border-[#2B4469] dark:text-[#7FD6B8] dark:hover:bg-[#1F2C27]"
        >
          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          disabled={disabled || value <= min}
          onClick={() => onChange(clamp(value - 1))}
          aria-label={`تقليل ${ariaLabelAr}`}
          className="flex flex-1 items-center justify-center text-[#12694D] transition-colors cursor-pointer hover:bg-[#EAF2EE] active:bg-[#DCEAE3] disabled:cursor-not-allowed disabled:opacity-35 dark:text-[#7FD6B8] dark:hover:bg-[#1F2C27]"
        >
          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

interface RecitePageProps {
  initialTarget?: { surah: number; ayah: number } | null;
  onOpenSettings?: () => void;
}

export function RecitePage({ initialTarget = null, onOpenSettings }: RecitePageProps) {
  const { user, profile } = useAuth();
  const {
    isPlaying: globalAudioPlaying,
    preferredReciter,
    changePreferredReciter,
    stopPlaybackKeepingReciter,
  } = useAudioPlayer();
  const isKid = profile?.ageGroup === 'kids';
  const userId = user?.uid ?? null;

  // Per-user persisted recitation settings (single source of truth shared with SettingsPage)
  const [recSettings, setRecSettings] = useState<RecitationSettings>(() =>
    loadRecitationSettings(userId),
  );

  // Core verified Quran state (Tanzil v1.1 — NEVER modified)
  const [quran, setQuran] = useState<VerifiedQuranState | null>(null);
  const [surahNumber, setSurahNumber] = useState<number>(initialTarget?.surah ?? 1);
  const [startAyah, setStartAyah] = useState<number>(initialTarget?.ayah ?? 1);
  const [endAyah, setEndAyah] = useState<number>(initialTarget ? initialTarget.ayah + 4 : 7);

  // Page tab & settings
  const [tab, setTab] = useState<PageTab>('live');
  const [showSettings, setShowSettings] = useState(false);
  const [showTutorial, setShowTutorial] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(RECITE_TUTORIAL_KEY) !== '1';
    } catch {
      return false;
    }
  });
  const [mode, setMode] = useState<RecitationMode>('memorize');
  const [speechLang, setSpeechLang] = useState<string>(recSettings.speechLang);
  const [reciterFolder, setReciterFolder] = useState<string>(recSettings.defaultReciterFolder);

  // Interactive Sheikh settings (initialized from per-user persisted settings)
  const [correctionTriggerMode, setCorrectionTriggerMode] = useState<CorrectionTriggerMode>(
    recSettings.correctionTriggerMode,
  );
  const [correctAfterAttempt, setCorrectAfterAttempt] = useState<number>(
    recSettings.correctAfterAttempt,
  );
  const [correctionScope, setCorrectionScope] = useState<CorrectionScope>('single_word');
  const [silenceWaitSec, setSilenceWaitSec] = useState<number>(recSettings.silenceWaitSec);
  const [silenceBehavior, setSilenceBehavior] = useState<SilenceBehavior>('one_word');
  const [revealPromptInTest, setRevealPromptInTest] = useState<boolean>(false);
  const [eyesClosedExam, setEyesClosedExam] = useState<boolean>(false);
  const [matchAccuracy, setMatchAccuracy] = useState<MatchAccuracyLevel>(
    recSettings.matchAccuracy,
  );
  const [advancedAccuracy, setAdvancedAccuracy] = useState<boolean>(
    recSettings.matchAccuracy === 'strict',
  );
  const [vadSensitivity, setVadSensitivity] = useState<number>(
    resolveVadSensitivity(recSettings.micSensitivityMode),
  );
  const [breathingPauseMaxSec, setBreathingPauseMaxSec] = useState<number>(2.2);
  const [lastSessionDurationSec, setLastSessionDurationSec] = useState<number>(0);

  // Existing progressive-hint & privacy settings preserved
  const [maxHelpLevel, setMaxHelpLevel] = useState<number>(4);
  const [escalation, setEscalation] = useState<EscalationConfig>(DEFAULT_ESCALATION_CONFIG);
  const [saveAudioLocally, setSaveAudioLocally] = useState<boolean>(false);
  const [privacyAccepted, setPrivacyAccepted] = useState<boolean>(false);
  const [revealInTestMode, setRevealInTestMode] = useState<boolean>(false);

  const effectiveCorrection = useMemo(
    () => resolveCorrectionTriggerConfig(correctionTriggerMode, correctAfterAttempt),
    [correctionTriggerMode, correctAfterAttempt],
  );

  // Deterministic Sheikh state machine & engine state
  const [phase, setPhase] = useState<SessionPhase>('idle');
  const [sheikhState, setSheikhState] = useState<SheikhSessionState>('IDLE');
  const [engine, setEngine] = useState<EngineState>(() => createInitialEngineState());
  const [audioSnap, setAudioSnap] = useState<AudioMonitorSnapshot>(IDLE_AUDIO);
  const [liveTranscript, setLiveTranscript] = useState<string>('');
  const [speechSupported, setSpeechSupported] = useState<boolean>(true);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [recError, setRecError] = useState<string | null>(null);
  const [asrLifecycle, setAsrLifecycle] = useState<AsrLifecycleState>('idle');
  const [asrLastEvent, setAsrLastEvent] = useState<string>('لم يبدأ بعد');
  const [asrLastErrorCode, setAsrLastErrorCode] = useState<string | null>(null);
  const [asrDropCount, setAsrDropCount] = useState<number>(0);
  const [manualInput, setManualInput] = useState<string>('');
  const [fallbackBadgeReason, setFallbackBadgeReason] = useState<string | null>(null);
  const [playingHelpAudio, setPlayingHelpAudio] = useState<boolean>(false);
  const [briefPromptNote, setBriefPromptNote] = useState<string | null>(null);
  const [silencePromptExhausted, setSilencePromptExhausted] = useState<boolean>(false);

  // Persistence & reports (supports both Guest local mode & verified Cloud mode)
  const [clips, setClips] = useState<Array<LocalRecitationClip & { url: string }>>([]);
  const [savingSession, setSavingSession] = useState<boolean>(false);
  const [saveFeedback, setSaveFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [report, setReport] = useState<RecitationReportSummary | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);
  const [loadingReport, setLoadingReport] = useState<boolean>(false);
  const [syncingGuest, setSyncingGuest] = useState<boolean>(false);

  // Refs to prevent stale closures inside continuous ASR & audio callbacks
  const phaseRef = useRef<SessionPhase>('idle');
  const sheikhStateRef = useRef<SheikhSessionState>('IDLE');
  const modeRef = useRef<RecitationMode>('memorize');
  const maxHelpRef = useRef<number>(4);
  const silenceWaitRef = useRef<number>(5);
  const silenceBehaviorRef = useRef<SilenceBehavior>('one_word');
  const autoCorrectRef = useRef<boolean>(true);
  const correctAfterRef = useRef<number>(2);
  const correctionScopeRef = useRef<CorrectionScope>('single_word');
  const matchAccuracyRef = useRef<MatchAccuracyLevel>(recSettings.matchAccuracy);
  const maxPromptsRef = useRef<number>(recSettings.maxAutoPromptsPerWord);
  const sheikhVolumeRef = useRef<number>(recSettings.sheikhVolume);
  const playCorrectionAudioRef = useRef<boolean>(recSettings.playCorrectionAudio);
  const pauseAsrDuringSheikhRef = useRef<boolean>(recSettings.pauseAsrDuringSheikh);
  const autoResumeAsrAfterSheikhRef = useRef<boolean>(recSettings.autoResumeAsrAfterSheikh);
  const guardAgainstSheikhEchoRef = useRef<boolean>(recSettings.guardAgainstSheikhEcho);
  const lastSheikhEndedAtRef = useRef<number>(0);
  const escalationRef = useRef<EscalationConfig>(DEFAULT_ESCALATION_CONFIG);
  const qualityRef = useRef<AudioQualityLevel>('good');
  const reciterFolderRef = useRef<string>('Alafasy_128kbps');
  const surahNumberRef = useRef<number>(initialTarget?.surah ?? 1);
  const isOnlineRef = useRef<boolean>(true);
  const speechSupportedRef = useRef<boolean>(true);

  const streamRef = useRef<MediaStream | null>(null);
  const clipAudioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const monitorRef = useRef<LiveAudioMonitor>(new LiveAudioMonitor());
  const segmentPlayerRef = useRef<AudioSegmentPlayer>(new AudioSegmentPlayer());
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef<number>(0);
  const asrTrackerRef = useRef<AsrResultTracker>(createAsrResultTracker());
  const recognitionInstanceIdRef = useRef<number>(0);
  const autoPromptStateRef = useRef<SilencePromptTracker>(createSilencePromptTracker(0));
  const shouldRestartAsrRef = useRef<boolean>(false);
  const restartTimerRef = useRef<number | null>(null);
  const cooldownTimerRef = useRef<number | null>(null);
  const promptHighlightTimerRef = useRef<number | null>(null);
  const speechLangRef = useRef<string>(recSettings.speechLang);
  const asrRestartAttemptsRef = useRef<number>(0);
  const releasedMonitorForAsrRef = useRef<boolean>(false);
  const sessionIdRef = useRef<number>(0);
  const sheikhPlayRequestIdRef = useRef<number>(0);
  const echoCooldownUntilRef = useRef<number>(0);
  const isSheikhAudioActiveRef = useRef<boolean>(false);
  const tokensRef = useRef<ReturnType<typeof tokenizeVerifiedAyahs>>([]);
  const engineRef = useRef<EngineState>(engine);

  const updateEngine = useCallback(
    (updater: EngineState | ((prev: EngineState) => EngineState)) => {
      const next =
        typeof updater === 'function'
          ? (updater as (prev: EngineState) => EngineState)(engineRef.current)
          : updater;
      engineRef.current = next;
      setEngine(next);
      return next;
    },
    [],
  );

  const setSheikhStateSync = useCallback((next: SheikhSessionState) => {
    sheikhStateRef.current = next;
    setSheikhState(next);
  }, []);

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
    silenceWaitRef.current = silenceWaitSec;
  }, [silenceWaitSec]);
  useEffect(() => {
    silenceBehaviorRef.current = silenceBehavior;
  }, [silenceBehavior]);
  useEffect(() => {
    autoCorrectRef.current = effectiveCorrection.enabled;
    correctAfterRef.current = effectiveCorrection.triggerAfterAttempt;
  }, [effectiveCorrection]);
  useEffect(() => {
    correctionScopeRef.current = correctionScope;
  }, [correctionScope]);
  useEffect(() => {
    matchAccuracyRef.current = matchAccuracy;
  }, [matchAccuracy]);
  useEffect(() => {
    maxPromptsRef.current = recSettings.maxAutoPromptsPerWord;
    sheikhVolumeRef.current = recSettings.sheikhVolume;
    playCorrectionAudioRef.current = recSettings.playCorrectionAudio;
    pauseAsrDuringSheikhRef.current = recSettings.pauseAsrDuringSheikh;
    autoResumeAsrAfterSheikhRef.current = recSettings.autoResumeAsrAfterSheikh;
    guardAgainstSheikhEchoRef.current = recSettings.guardAgainstSheikhEcho;
  }, [recSettings]);
  useEffect(() => {
    escalationRef.current = escalation;
  }, [escalation]);
  useEffect(() => {
    qualityRef.current = audioSnap.quality;
  }, [audioSnap.quality]);
  useEffect(() => {
    reciterFolderRef.current = reciterFolder;
  }, [reciterFolder]);
  useEffect(() => {
    surahNumberRef.current = surahNumber;
  }, [surahNumber]);
  useEffect(() => {
    isOnlineRef.current = isOnline;
  }, [isOnline]);
  useEffect(() => {
    speechSupportedRef.current = speechSupported;
  }, [speechSupported]);
  useEffect(() => {
    speechLangRef.current = speechLang;
  }, [speechLang]);

  // Reload & sync per-user recitation settings when user changes or SettingsPage saves
  const applyLoadedSettings = useCallback((loaded: RecitationSettings) => {
    setRecSettings(loaded);
    setSpeechLang(loaded.speechLang);
    setMatchAccuracy(loaded.matchAccuracy);
    setAdvancedAccuracy(loaded.matchAccuracy === 'strict');
    setVadSensitivity(resolveVadSensitivity(loaded.micSensitivityMode));
    monitorRef.current.updateOptions({
      sensitivity: resolveVadSensitivity(loaded.micSensitivityMode),
      longPauseSec: Math.max(3.2, loaded.silenceWaitSec),
    });
    setSilenceWaitSec(loaded.silenceWaitSec);
    setCorrectionTriggerMode(loaded.correctionTriggerMode);
    setCorrectAfterAttempt(loaded.correctAfterAttempt);
    if (getReciterByFolder(loaded.defaultReciterFolder)) {
      setReciterFolder(loaded.defaultReciterFolder);
    }
  }, []);

  useEffect(() => {
    applyLoadedSettings(loadRecitationSettings(userId));
  }, [applyLoadedSettings, userId]);

  useEffect(() => {
    const onSettingsChanged = (ev: Event) => {
      const detail = (ev as CustomEvent<{ userId?: string; settings?: RecitationSettings }>).detail;
      if (!detail?.settings) return;
      const expectedKey = userId ?? 'guest';
      if (detail.userId && detail.userId !== expectedKey) return;
      applyLoadedSettings(detail.settings);
    };
    window.addEventListener(RECITATION_SETTINGS_EVENT, onSettingsChanged);
    return () => window.removeEventListener(RECITATION_SETTINGS_EVENT, onSettingsChanged);
  }, [applyLoadedSettings, userId]);

  // Sync preferred reciter directly from the single source of truth (AudioPlayerContext / preferred-reciter.ts)
  useEffect(() => {
    setReciterFolder(preferredReciter.folder);
  }, [preferredReciter.folder]);

  // Force local audio recording OFF by default for kids
  useEffect(() => {
    if (isKid) setSaveAudioLocally(false);
  }, [isKid]);

  const activeReciter = getReciterByFolder(reciterFolder) ?? VERIFIED_RECITERS[3];

  // Show subtle fallback badge proactively when selected reciter lacks verified word timestamps
  useEffect(() => {
    if (!reciterSupportsWordSegments(activeReciter.id)) {
      setFallbackBadgeReason('يتوفر تصحيح على مستوى الآية فقط لهذا القارئ');
    } else {
      setFallbackBadgeReason(null);
    }
  }, [activeReciter.id]);

  const clearTimers = useCallback(() => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (cooldownTimerRef.current !== null) {
      window.clearTimeout(cooldownTimerRef.current);
      cooldownTimerRef.current = null;
    }
    if (promptHighlightTimerRef.current !== null) {
      window.clearTimeout(promptHighlightTimerRef.current);
      promptHighlightTimerRef.current = null;
    }
  }, []);

  /**
   * Synchronously pauses/aborts Web Speech API and monitor BEFORE any Sheikh audio plays.
   * Guarantees zero speaker-to-mic echo loop.
   */
  const gateAsrForSheikhAudio = useCallback(() => {
    isSheikhAudioActiveRef.current = true;
    shouldRestartAsrRef.current = false;
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (cooldownTimerRef.current !== null) {
      window.clearTimeout(cooldownTimerRef.current);
      cooldownTimerRef.current = null;
    }
    asrTrackerRef.current.beginNextEpoch();
    monitorRef.current.setPaused(true);
    const rec = recognitionRef.current;
    if (rec) {
      try {
        if (typeof rec.abort === 'function') rec.abort();
        else rec.stop();
      } catch {
        // ignore already-stopped errors
      }
    }
  }, []);

  const resumeAsrAfterSheikhAudio = useCallback(
    (targetState: 'LISTENING' | 'WAITING_REPEAT') => {
      isSheikhAudioActiveRef.current = false;
      echoCooldownUntilRef.current = Date.now() + ECHO_COOLDOWN_MS;
      asrTrackerRef.current.beginNextEpoch();
      monitorRef.current.suppressFor(ECHO_COOLDOWN_MS);

      if (phaseRef.current !== 'active') return;

      const scheduleStartRetry = (attempt: number) => {
        if (
          !shouldRestartAsrRef.current ||
          phaseRef.current !== 'active' ||
          isSheikhAudioActiveRef.current
        ) {
          return;
        }
        try {
          if (!recognitionRef.current || attempt > 0) {
            attachSpeechRecognition();
            return;
          }
          setAsrLifecycle('restarting');
          recognitionRef.current.start();
        } catch (err) {
          if (attempt < 2) {
            const delayMs = getAsrRestartDelayMs(attempt);
            setAsrLifecycle('restarting');
            setAsrLastEvent(`إعادة استئناف بعد صوت الشيخ (${attempt + 1})`);
            if (restartTimerRef.current !== null) window.clearTimeout(restartTimerRef.current);
            restartTimerRef.current = window.setTimeout(() => {
              restartTimerRef.current = null;
              scheduleStartRetry(attempt + 1);
            }, delayMs);
          } else {
            const msg = err instanceof Error ? err.message : String(err);
            setAsrLifecycle('error');
            setAsrLastErrorCode('resume_failed');
            setAsrLastEvent(`فشل الاستئناف: ${msg.slice(0, 50)}`);
            setRecError('تعذر استئناف التعرف الصوتي بعد انتهاء صوت الشيخ. اضغط إيقاف مؤقت ثم متابعة.');
          }
        }
      };

      cooldownTimerRef.current = window.setTimeout(() => {
        cooldownTimerRef.current = null;
        if (phaseRef.current !== 'active' || isSheikhAudioActiveRef.current) return;
        monitorRef.current.setPaused(false);
        monitorRef.current.resetSilenceTimer();
        updateEngine((prev) => ({ ...prev, lastSpeechAtMs: Date.now() }));
        setSheikhStateSync(targetState);
        if (speechSupportedRef.current && isOnlineRef.current) {
          shouldRestartAsrRef.current = true;
          scheduleStartRetry(0);
        }
      }, ECHO_COOLDOWN_MS);
    },
    [setSheikhStateSync, updateEngine],
  );

  const stopHelpAudio = useCallback(
    (resumeState?: 'LISTENING' | 'WAITING_REPEAT') => {
      sheikhPlayRequestIdRef.current += 1;
      segmentPlayerRef.current.stop();
      setPlayingHelpAudio(false);
      if (isSheikhAudioActiveRef.current) {
        if (resumeState && phaseRef.current === 'active') {
          resumeAsrAfterSheikhAudio(resumeState);
        } else {
          isSheikhAudioActiveRef.current = false;
        }
      }
    },
    [resumeAsrAfterSheikhAudio],
  );

  const teardownStreams = useCallback(() => {
    sessionIdRef.current += 1;
    sheikhPlayRequestIdRef.current += 1;
    clearTimers();
    shouldRestartAsrRef.current = false;
    isSheikhAudioActiveRef.current = false;
    segmentPlayerRef.current.stop();
    setPlayingHelpAudio(false);
    monitorRef.current.stop();
    recognitionInstanceIdRef.current += 1;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onstart = null;
        recognitionRef.current.onaudiostart = null;
        recognitionRef.current.onsoundstart = null;
        recognitionRef.current.onspeechstart = null;
        recognitionRef.current.onresult = null;
        recognitionRef.current.onnomatch = null;
        recognitionRef.current.onaudioend = null;
        recognitionRef.current.onspeechend = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.onerror = null;
        if (typeof recognitionRef.current.abort === 'function') {
          recognitionRef.current.abort();
        } else {
          recognitionRef.current.stop();
        }
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    asrRestartAttemptsRef.current = 0;
    releasedMonitorForAsrRef.current = false;
    setAsrLifecycle('idle');
    setAsrLastEvent('متوقف');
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
  }, [clearTimers]);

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

    const player = segmentPlayerRef.current;
    const unregisterAudio = registerAudioStopHandler('recite', () => {
      player.stop();
      setPlayingHelpAudio(false);
    });
    const unregisterClipAudio = registerAudioStopHandler('recite_clip', () => {
      for (const el of clipAudioElsRef.current.values()) {
        try {
          el.pause();
        } catch {
          // ignore
        }
      }
    });
    return () => {
      unregisterAudio();
      unregisterClipAudio();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      for (const el of clipAudioElsRef.current.values()) {
        try {
          el.pause();
        } catch {
          // ignore
        }
      }
      teardownStreams();
      player.dispose();
    };
  }, [teardownStreams]);

  // Apply initialTarget forwarded from MushafPage (and clamp endAyah safely once Quran loads)
  const appliedTargetRef = useRef<string | null>(null);
  useEffect(() => {
    if (!quran || !initialTarget) return;
    const key = `${initialTarget.surah}:${initialTarget.ayah}`;
    if (appliedTargetRef.current === key) return;
    const targetSurah = quran.bundle.surahs.find((s) => s.number === initialTarget.surah);
    if (!targetSurah) return;
    appliedTargetRef.current = key;
    const safeStart = Math.max(1, Math.min(targetSurah.numberOfAyahs, initialTarget.ayah));
    const safeEnd = Math.min(targetSurah.numberOfAyahs, safeStart + 4);
    setSurahNumber(targetSurah.number);
    setStartAyah(safeStart);
    setEndAyah(safeEnd);
    const fresh = createInitialEngineState(Date.now());
    updateEngine(fresh);
  }, [quran, initialTarget, updateEngine]);

  // Ensure endAyah never exceeds current surah bounds
  useEffect(() => {
    if (!quran) return;
    const targetSurah = quran.bundle.surahs.find((s) => s.number === surahNumber);
    if (!targetSurah) return;
    if (startAyah > targetSurah.numberOfAyahs) setStartAyah(1);
    if (endAyah > targetSurah.numberOfAyahs) setEndAyah(targetSurah.numberOfAyahs);
  }, [quran, surahNumber, startAyah, endAyah]);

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

  // Preload current and next ayah audio/segment metadata in the background for zero-lag correction
  useEffect(() => {
    if (!currentSurah) return;
    preloadAyahResources(activeReciter.id, activeReciter.folder, surahNumber, activeAyahNumber);
    if (activeAyahNumber < currentSurah.numberOfAyahs) {
      preloadAyahResources(activeReciter.id, activeReciter.folder, surahNumber, activeAyahNumber + 1);
    }
  }, [activeReciter.id, activeReciter.folder, surahNumber, activeAyahNumber, currentSurah]);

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
    setReportError(null);
    if (!user || !user.emailVerified) {
      setReport(loadGuestRecitationReport());
      return;
    }
    setLoadingReport(true);
    try {
      const data = await loadRecitationReport(user.uid);
      setReport(data);
    } catch {
      setReportError('تعذر تحميل التقرير السحابي حاليًا؛ تم عرض آخر البيانات المحفوظة محليًا.');
      setReport(loadGuestRecitationReport());
    } finally {
      setLoadingReport(false);
    }
  }, [user]);

  useEffect(() => {
    if (tab === 'report') void fetchReport();
  }, [tab, fetchReport]);

  /**
   * Core Sheikh Audio Player — plays either a verified word-level segment or safely
   * falls back to the full EveryAyah MP3, with strict echo prevention.
   */
  const playSheikhSegment = useCallback(
    async (params: {
      purpose: 'correction' | 'prompt' | 'manual';
      ayahNumber: number;
      wordStartIndex: number;
      wordEndIndex: number;
      forceFullAyah?: boolean;
      afterState: 'LISTENING' | 'WAITING_REPEAT';
      promptNoteAr?: string;
      expectedCursorIndex?: number;
      expectedGlobalIndex?: number;
    }) => {
      // Prevent overlapping automatic Sheikh audio calls
      if (params.purpose !== 'manual' && isSheikhAudioActiveRef.current) {
        return;
      }

      const reciter = getReciterByFolder(reciterFolderRef.current) ?? VERIFIED_RECITERS[3];

      // For silence prompts or single-word corrections (not explicit full_ayah), NEVER interrupt the mic or
      // silently play the ayah from word #1 when the selected reciter lacks word-level timestamps.
      if (
        (params.purpose === 'prompt' || params.purpose === 'correction') &&
        !params.forceFullAyah &&
        !reciterSupportsWordSegments(reciter.id)
      ) {
        setFallbackBadgeReason(
          params.purpose === 'correction'
            ? 'هذا القارئ لا يدعم تصحيح كلمة محددة؛ تم تمييز الكلمة بصريًا'
            : 'هذا القارئ لا يدعم التلقين بكلمة محددة؛ تم تمييز الكلمة بصريًا',
        );
        setBriefPromptNote(
          params.purpose === 'correction'
            ? 'هذا القارئ لا يدعم تصحيح كلمة محددة؛ تم تمييز الكلمة المطلوبة بصريًا حتى لا تُعاد الآية من أولها.'
            : 'هذا القارئ لا يدعم التلقين بكلمة محددة؛ تم تمييز الكلمة المطلوبة بصريًا حتى لا تُعاد الآية من أولها.',
        );
        if (params.purpose === 'correction') {
          setSheikhStateSync(params.afterState);
        }
        return;
      }

      const requestSessionId = sessionIdRef.current;
      const requestId = ++sheikhPlayRequestIdRef.current;

      // Stop any other active audio player (global reciter bar or MemorizePage) to prevent overlap
      claimActiveAudio('recite');
      if (globalAudioPlaying) stopPlaybackKeepingReciter();

      const ayahWords = tokensRef.current.filter(
        (t) => t.surahNumber === surahNumberRef.current && t.ayahNumber === params.ayahNumber,
      );
      const nextSheikhState: SheikhSessionState =
        params.purpose === 'correction' ? 'CORRECTING' : 'PROMPTING';

      // Gate ASR & silence timer synchronously BEFORE fetching or starting audio
      if (phaseRef.current === 'active') {
        if (pauseAsrDuringSheikhRef.current) {
          gateAsrForSheikhAudio();
        } else {
          isSheikhAudioActiveRef.current = true;
          monitorRef.current.setPaused(true);
        }
        setSheikhStateSync(nextSheikhState);
      }
      setPlayingHelpAudio(true);
      setRecError(null);
      if (params.promptNoteAr) setBriefPromptNote(params.promptNoteAr);

      const finishAndResume = () => {
        if (requestId !== sheikhPlayRequestIdRef.current) return;
        lastSheikhEndedAtRef.current = Date.now();
        setPlayingHelpAudio(false);
        if (requestSessionId !== sessionIdRef.current) {
          isSheikhAudioActiveRef.current = false;
          if (phaseRef.current === 'idle') setSheikhStateSync('IDLE');
          else if (phaseRef.current === 'paused') setSheikhStateSync('PAUSED');
          else if (engineRef.current.status === 'completed') setSheikhStateSync('COMPLETED');
          return;
        }
        if (phaseRef.current === 'active') {
          if (autoResumeAsrAfterSheikhRef.current) {
            resumeAsrAfterSheikhAudio(params.afterState);
          } else {
            isSheikhAudioActiveRef.current = false;
            echoCooldownUntilRef.current = Date.now() + ECHO_COOLDOWN_MS;
            monitorRef.current.setPaused(false);
            monitorRef.current.resetSilenceTimer();
            setSheikhStateSync(params.afterState);
            setBriefPromptNote('انتهى صوت الشيخ. استئناف التعرف الصوتي التلقائي متوقف من الإعدادات.');
          }
        } else if (phaseRef.current === 'paused') {
          isSheikhAudioActiveRef.current = false;
          setSheikhStateSync('PAUSED');
        } else if (engineRef.current.status === 'completed') {
          isSheikhAudioActiveRef.current = false;
          setSheikhStateSync('COMPLETED');
        } else {
          isSheikhAudioActiveRef.current = false;
          setSheikhStateSync('IDLE');
        }
      };

      const plan = params.forceFullAyah
        ? {
            mode: 'full_ayah_fallback' as const,
            audioUrl: buildEveryAyahUrl(reciter.folder, surahNumberRef.current, params.ayahNumber),
            reason: 'unavailable' as const,
          }
        : await runWithSheikhGuardCleanup(
            () =>
              resolveWordSlicePlayback({
                reciterId: reciter.id,
                reciterFolder: reciter.folder,
                surahNumber: surahNumberRef.current,
                ayahNumber: params.ayahNumber,
                wordStartIndex: params.wordStartIndex,
                wordEndIndex: params.wordEndIndex,
                expectedWordCount: ayahWords.length,
              }),
            () => {
              if (requestId === sheikhPlayRequestIdRef.current) {
                setRecError('تعذر تجهيز مقطع صوت الشيخ حاليًا؛ تم استئناف الاستماع دون توقف.');
                finishAndResume();
              }
            },
          );

      // Abort safely if resolution failed (cleanup already called) or request superseded
      if (!plan || requestId !== sheikhPlayRequestIdRef.current) {
        return;
      }

      // For automatic silence prompts and single-word corrections, re-validate exact session,
      // ayah, and word cursor before playing a single millisecond of audio.
      if (
        (params.purpose === 'prompt' || params.purpose === 'correction') &&
        typeof params.expectedCursorIndex === 'number' &&
        typeof params.expectedGlobalIndex === 'number'
      ) {
        const liveTok = tokensRef.current[engineRef.current.cursorIndex] ?? null;
        const stillValid = shouldExecuteDeferredPrompt({
          activeSessionId: sessionIdRef.current,
          requestSessionId,
          activeRequestId: sheikhPlayRequestIdRef.current,
          requestId,
          phase: phaseRef.current,
          engineStatus: engineRef.current.status,
          currentCursorIndex: engineRef.current.cursorIndex,
          expectedCursorIndex: params.expectedCursorIndex,
          currentAyahNumber: liveTok?.ayahNumber ?? null,
          expectedAyahNumber: params.ayahNumber,
          currentGlobalIndex: liveTok?.globalIndex ?? null,
          expectedGlobalIndex: params.expectedGlobalIndex,
        });
        if (!stillValid) {
          finishAndResume();
          return;
        }
      }

      // Guard if user paused/ended/reset while resolving segment metadata
      if (phaseRef.current === 'idle' || phaseRef.current === 'paused' || phaseRef.current === 'ended') {
        if (params.purpose !== 'manual') {
          finishAndResume();
          return;
        }
      }

      if (plan.mode === 'full_ayah_fallback' && !params.forceFullAyah) {
        const reasonLabelAr =
          plan.reason === 'unsupported_reciter'
            ? 'هذا القارئ لا يدعم التلقين بكلمة محددة'
            : plan.reason === 'word_mismatch'
              ? 'تعذر مطابقة موضع الكلمة صوتيًا في هذه الآية'
              : 'تعذر تحميل توقيت الكلمات حاليًا';
        setFallbackBadgeReason(reasonLabelAr);

        // CRITICAL: Never silently play a full ayah from word #1 during a silence prompt
        // or single-word correction when the student is at a specific word position.
        if (params.purpose === 'prompt' || params.purpose === 'correction') {
          setBriefPromptNote(`${reasonLabelAr}؛ تم تمييز الكلمة المطلوبة بصريًا حتى لا تُعاد الآية من أولها.`);
          finishAndResume();
          return;
        }
      } else if (plan.mode === 'word_segment') {
        setFallbackBadgeReason(null);
      }

      segmentPlayerRef.current.play(
        plan,
        {
          onEnd: finishAndResume,
          onError: (msgAr) => {
            if (requestId !== sheikhPlayRequestIdRef.current) return;
            setRecError(msgAr);
            finishAndResume();
          },
        },
        { volume: sheikhVolumeRef.current },
      );
    },
    [gateAsrForSheikhAudio, globalAudioPlaying, resumeAsrAfterSheikhAudio, setSheikhStateSync, stopPlaybackKeepingReciter],
  );

  // Silence / Hesitation timer — completely independent from error-count escalation!
  useEffect(() => {
    if (phase !== 'active') return;
    const timerSessionId = sessionIdRef.current;
    const id = window.setInterval(() => {
      if (timerSessionId !== sessionIdRef.current || phaseRef.current !== 'active') {
        return;
      }
      // Strict echo & state guard: pause silence timer whenever Sheikh audio is active or cooling down
      if (
        isSheikhAudioActiveRef.current ||
        Date.now() < echoCooldownUntilRef.current ||
        (sheikhStateRef.current !== 'LISTENING' && sheikhStateRef.current !== 'WAITING_REPEAT')
      ) {
        return;
      }

      const current = engineRef.current;
      if (current.status === 'completed') {
        setPhase('ended');
        setSheikhStateSync('COMPLETED');
        return;
      }

      const diagnosis = diagnosePromptTargetResolution({
        tokens: tokensRef.current,
        state: current,
        behavior: silenceBehaviorRef.current,
      });
      if (!diagnosis.target) {
        if (diagnosis.reason === 'completed') {
          if (current.cursorIndex >= tokensRef.current.length && tokensRef.current.length > 0) {
            setPhase('ended');
            setSheikhStateSync('COMPLETED');
          }
          return;
        }
        // Uncertain or inconsistent position: stop automatic prompting instead of guessing word #1.
        if (diagnosis.reason !== 'empty_tokens') {
          setBriefPromptNote(
            'تعذر تحديد موضع الكلمة التالية بدقة؛ تم إيقاف التلقين التلقائي مؤقتًا لمنع تكرار أول كلمة.',
          );
          updateEngine((prev) => ({ ...prev, lastSpeechAtMs: Date.now() }));
        }
        return;
      }
      const target = diagnosis.target;

      const elapsedSec = (Date.now() - current.lastSpeechAtMs) / 1000;
      if (elapsedSec < silenceWaitRef.current) return;

      const decision = evaluateSilencePromptAttempt({
        tracker: autoPromptStateRef.current,
        sessionId: sessionIdRef.current,
        currentWordGlobalIndex: target.expectedGlobalIndex,
        currentMatchedCount: current.matchedCount,
        maxAutoPrompts: maxPromptsRef.current,
      });
      autoPromptStateRef.current = decision.nextTracker;

      if (!decision.shouldAutoPrompt) {
        setSilencePromptExhausted(true);
        setBriefPromptNote(
          `أُوقف التلقين التلقائي لهذا الموضع بعد ${maxPromptsRef.current} ${maxPromptsRef.current === 1 ? 'محاولة' : 'محاولات'} حتى لا يتكرر الصوت. يمكنك إعادة الاستماع يدويًا أو مواصلة التلاوة.`,
        );
        updateEngine((prev) => ({ ...prev, lastSpeechAtMs: Date.now() }));
        return;
      }

      setSilencePromptExhausted(false);

      updateEngine((prev) =>
        registerSilencePrompt(
          prev,
          tokensRef.current,
          target.globalIndices,
          silenceBehaviorRef.current,
          Date.now(),
          isSheikhAudioActiveRef.current,
        ),
      );

      // Clear brief prompt highlight after 4.5s (guarded by sessionId + expected word)
      if (promptHighlightTimerRef.current !== null) {
        window.clearTimeout(promptHighlightTimerRef.current);
      }
      const highlightSessionId = sessionIdRef.current;
      const highlightGlobalIndex = target.expectedGlobalIndex;
      promptHighlightTimerRef.current = window.setTimeout(() => {
        promptHighlightTimerRef.current = null;
        if (highlightSessionId !== sessionIdRef.current) return;
        const curTok = tokensRef.current[engineRef.current.cursorIndex];
        if (!curTok || curTok.globalIndex !== highlightGlobalIndex) return;
        updateEngine((prev) => ({ ...prev, promptedGlobalIndices: [] }));
      }, 4500);

      if (target.mode === 'visual_hint') {
        setBriefPromptNote('تلميح بصري لمساعدتك على التذكر — واصل التلاوة عندما تكون جاهزًا.');
        return;
      }

      void playSheikhSegment({
        purpose: 'prompt',
        ayahNumber: target.ayahNumber,
        wordStartIndex: target.wordStartIndex,
        wordEndIndex: target.wordEndIndex,
        forceFullAyah: target.mode === 'full_ayah',
        afterState: 'LISTENING',
        expectedCursorIndex: target.cursorIndex,
        expectedGlobalIndex: target.expectedGlobalIndex,
        promptNoteAr:
          target.mode === 'full_ayah'
            ? 'الشيخ يعيد الآية لتنشيط التذكر — واصل بعدها.'
            : 'الشيخ يلقّنك بداية الموضع — واصل التلاوة من الكلمة التالية.',
      });
    }, 450);
    return () => window.clearInterval(id);
  }, [phase, playSheikhSegment, setSheikhStateSync, updateEngine]);

  const applySpokenWord = useCallback(
    (word: string, confidence: number, deltaItem?: AsrDeltaWord): AsrWordDisposition => {
      // Strict echo prevention: discard any delayed/buffered speech result during audio or cooldown
      const suppressed =
        isSheikhAudioActiveRef.current ||
        Date.now() < echoCooldownUntilRef.current ||
        sheikhStateRef.current === 'CORRECTING' ||
        sheikhStateRef.current === 'PROMPTING' ||
        sheikhStateRef.current === 'PAUSED';
      if (suppressed) {
        if (deltaItem) {
          recordAsrWordOutcome({
            tracker: asrTrackerRef.current,
            item: deltaItem,
            disposition: 'suppressed',
            confidence,
            audioQuality: qualityRef.current,
            cursorBefore: engineRef.current.cursorIndex,
          });
        }
        return 'suppressed';
      }

      const prev = engineRef.current;
      const minConfidence = resolveMatchAccuracyConfidence(matchAccuracyRef.current);
      const activeQuality = qualityRef.current;
      const next = processSpokenWord({
        state: prev,
        tokens: tokensRef.current,
        spokenRaw: word,
        confidence,
        audioQuality: activeQuality,
        mode: modeRef.current,
        maxAutoHelpLevel: maxHelpRef.current,
        minConfidence,
        config: escalationRef.current,
        nowMs: Date.now(),
        suppressed: false,
        speculative: Boolean(deltaItem?.speculative),
      });

      const disposition: AsrWordDisposition =
        next.cursorIndex > prev.cursorIndex
          ? 'accepted'
          : next.errors.length > prev.errors.length
            ? 'rejected'
            : 'pending';

      if (deltaItem) {
        recordAsrWordOutcome({
          tracker: asrTrackerRef.current,
          item: deltaItem,
          disposition,
          confidence,
          audioQuality: activeQuality,
          cursorBefore: prev.cursorIndex,
        });
      }

      updateEngine(next);

      if (next.status === 'completed') {
        shouldRestartAsrRef.current = false;
        setSilencePromptExhausted(false);
        setPhase('ended');
        setSheikhStateSync('COMPLETED');
        return disposition;
      }

      // If student recovered and matched the word -> reset auto-prompt tracker & return cleanly to LISTENING
      if (next.cursorIndex > prev.cursorIndex) {
        autoPromptStateRef.current = createSilencePromptTracker(sessionIdRef.current);
        setSilencePromptExhausted(false);
        setBriefPromptNote(null);
        setSheikhStateSync('LISTENING');
        return disposition;
      }

      // If a confirmed mistake occurred on the locked word -> evaluate Sheikh correction trigger
      if (next.status === 'locked_error' && next.activeError && next.errors.length > prev.errors.length) {
        const errToken = tokensRef.current[next.cursorIndex];
        if (!errToken) return disposition;
        const ayahWords = tokensRef.current.filter(
          (t) => t.surahNumber === errToken.surahNumber && t.ayahNumber === errToken.ayahNumber,
        );
        const action = resolveErrorCorrectionAction({
          enabled: autoCorrectRef.current,
          attemptNumber: next.currentWordAttempts,
          triggerAfterAttempt: correctAfterRef.current,
          scope: correctionScopeRef.current,
          ayahWords,
          currentWordIndexInAyah: errToken.wordIndexInAyah,
        });

        const safeToPlayCorrection = canPlaySheikhCorrectionAudio({
          playCorrectionAudio: playCorrectionAudioRef.current,
          guardAgainstSheikhEcho: guardAgainstSheikhEchoRef.current,
          isSheikhAudioActive: isSheikhAudioActiveRef.current,
          inEchoCooldown: Date.now() < echoCooldownUntilRef.current,
          micRecentlyHeardSheikhEcho:
            Date.now() < lastSheikhEndedAtRef.current + 900 &&
            monitorRef.current.isRecentlySpeaking(350),
        });

        if (action.shouldPlay && safeToPlayCorrection) {
          void playSheikhSegment({
            purpose: 'correction',
            ayahNumber: errToken.ayahNumber,
            wordStartIndex: action.wordStartIndex,
            wordEndIndex: action.wordEndIndex,
            forceFullAyah: action.isEscalatedFullAyah,
            afterState: 'WAITING_REPEAT',
            expectedCursorIndex: next.cursorIndex,
            expectedGlobalIndex: errToken.globalIndex,
            promptNoteAr: action.isEscalatedFullAyah
              ? 'استمع للآية كاملة ثم أعد الكلمة الصحيحة.'
              : 'استمع لتصحيح الشيخ ثم أعد الكلمة الصحيحة.',
          });
        } else {
          setSheikhStateSync('WAITING_REPEAT');
        }
      }
      return disposition;
    },
    [playSheikhSegment, setSheikhStateSync, updateEngine],
  );

  const detachRecognitionInstance = (rec: SpeechRecognitionLike | null) => {
    if (!rec) return;
    rec.onstart = null;
    rec.onaudiostart = null;
    rec.onsoundstart = null;
    rec.onspeechstart = null;
    rec.onresult = null;
    rec.onnomatch = null;
    rec.onaudioend = null;
    rec.onspeechend = null;
    rec.onerror = null;
    rec.onend = null;
    try {
      if (typeof rec.abort === 'function') rec.abort();
      else rec.stop();
    } catch {
      // ignore already-stopped errors
    }
  };

  const releaseConcurrentMediaStreamIfNeeded = () => {
    // Only release when local recording is NOT active, preventing Android Chrome mic contention
    if (recorderRef.current && recorderRef.current.state === 'recording') return false;
    monitorRef.current.stop();
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      streamRef.current = null;
    }
    releasedMonitorForAsrRef.current = true;
    return true;
  };

  const attachSpeechRecognition = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechCtor) {
      setAsrLifecycle('unsupported');
      setAsrLastEvent('SpeechRecognition غير متوفر');
      setRecError('المتصفح الحالي لا يدعم خدمة التعرف الصوتي التلقائي. يمكنك استخدام الاختبار اليدوي بالأسفل.');
      return;
    }
    if (!isOnlineRef.current) {
      setAsrLifecycle('offline');
      setAsrLastEvent('لا يوجد إنترنت');
      setRecError('لا يوجد اتصال بالإنترنت حاليًا؛ خدمة التعرف الصوتي المجانية في المتصفح تتطلب اتصالًا.');
      return;
    }

    // Detach & abort any previous recognition instance to prevent overlapping listeners
    const instanceId = ++recognitionInstanceIdRef.current;
    if (recognitionRef.current) {
      detachRecognitionInstance(recognitionRef.current);
      recognitionRef.current = null;
    }

    const rec = new SpeechCtor();
    rec.lang = speechLangRef.current;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    // Preserve pending/session state across restarts while isolating fresh resultIndex values
    asrTrackerRef.current.beginNextEpoch();
    setAsrLifecycle('starting');
    setAsrLastEvent('إنشاء مثيل جديد والبدء');

    rec.onstart = () => {
      if (instanceId !== recognitionInstanceIdRef.current) return;
      asrRestartAttemptsRef.current = 0;
      setAsrLastErrorCode(null);
      setAsrLifecycle('listening');
      setAsrLastEvent('onstart — تأكد الاستماع');
    };

    rec.onaudiostart = () => {
      if (instanceId !== recognitionInstanceIdRef.current) return;
      setAsrLastEvent('onaudiostart — بدأ التقاط الصوت');
    };

    rec.onsoundstart = () => {
      if (instanceId !== recognitionInstanceIdRef.current) return;
      setAsrLastEvent('onsoundstart — وصل صوت للميكروفون');
    };

    rec.onspeechstart = () => {
      if (instanceId !== recognitionInstanceIdRef.current) return;
      setAsrLifecycle('speech');
      setAsrLastEvent('onspeechstart — تم رصد كلام');
    };

    rec.onnomatch = () => {
      if (instanceId !== recognitionInstanceIdRef.current) return;
      setAsrLifecycle('no_match');
      setAsrLastEvent('onnomatch — صوت غير مطابق');
    };

    rec.onaudioend = () => {
      if (instanceId !== recognitionInstanceIdRef.current) return;
      setAsrLastEvent('onaudioend — توقف تدفق الصوت');
    };

    rec.onspeechend = () => {
      if (instanceId !== recognitionInstanceIdRef.current) return;
      setAsrLastEvent('onspeechend — انتهى الكلام الحالي');
    };

    rec.onresult = (ev) => {
      const dropReason = getOnResultDropReason({
        instanceMatches: instanceId === recognitionInstanceIdRef.current,
        phaseActive: phaseRef.current === 'active',
        sheikhAudioActive: isSheikhAudioActiveRef.current,
        inEchoCooldown: Date.now() < echoCooldownUntilRef.current,
      });
      if (dropReason) {
        setAsrDropCount((c) => c + 1);
        setAsrLastEvent(`onresult متجاهَل (${dropReason})`);
        return;
      }
      setAsrLifecycle('speech');
      setAsrLastEvent(`onresult (${ev.results.length})`);
      const transcriptParts: string[] = [];
      let sawActiveInterimSpeech = false;
      const minConfidence = resolveMatchAccuracyConfidence(matchAccuracyRef.current);
      const canContinueProcessing = () =>
        instanceId === recognitionInstanceIdRef.current &&
        phaseRef.current === 'active' &&
        !isSheikhAudioActiveRef.current &&
        engineRef.current.status !== 'completed';
      for (let i = 0; i < ev.results.length; i++) {
        if (!canContinueProcessing()) {
          break;
        }
        const res = ev.results[i];
        if (!res || !res[0]) continue;
        const text = res[0].transcript || '';
        transcriptParts.push(text);
        const rawConf = typeof res[0].confidence === 'number' ? res[0].confidence : 0;
        const delta = extractAsrResultDelta({
          tracker: asrTrackerRef.current,
          resultIndex: i,
          transcript: text,
          isFinal: Boolean(res.isFinal),
          rawConfidence: rawConf,
          minConfidence,
          audioQuality: qualityRef.current,
        });
        if (delta.itemsToProcess.length > 0) {
          for (const item of delta.itemsToProcess) {
            if (!canContinueProcessing()) {
              break;
            }
            const disp = applySpokenWord(item.word, delta.effectiveConfidence, item);
            if (disp === 'pending') {
              sawActiveInterimSpeech = true;
            }
          }
        } else if (delta.hasSpeechActivity) {
          sawActiveInterimSpeech = true;
        }
      }
      if (sawActiveInterimSpeech && canContinueProcessing()) {
        // Active speech keeps the silence timer alive in BOTH engineRef and React state
        // without advancing cursorIndex or recording speculative errors.
        updateEngine((prev) => ({ ...prev, lastSpeechAtMs: Date.now() }));
        monitorRef.current.resetSilenceTimer();
      }
      if (transcriptParts.length > 0) {
        setLiveTranscript(transcriptParts.join(' ').trim());
      }
    };

    rec.onerror = (ev) => {
      if (instanceId !== recognitionInstanceIdRef.current) return;
      const info = classifySpeechRecognitionError(ev.error);
      setAsrLastErrorCode(info.code);
      setAsrLastEvent(`onerror: ${info.code}`);

      if (info.code === 'aborted') {
        return;
      }
      if (info.code === 'no-speech') {
        setAsrLifecycle('no_match');
        return;
      }

      setRecError(info.userMessageAr);
      if (info.fatal) {
        shouldRestartAsrRef.current = false;
        setAsrLifecycle('error');
        setSheikhStateSync('PAUSED');
        return;
      }

      setAsrLifecycle('error');
      if (info.suggestReleaseMediaStream && !releasedMonitorForAsrRef.current) {
        releaseConcurrentMediaStreamIfNeeded();
      }
      if (info.suggestFreshInstance && shouldRestartAsrRef.current && phaseRef.current === 'active') {
        const attempt = asrRestartAttemptsRef.current;
        if (attempt < 3) {
          asrRestartAttemptsRef.current = attempt + 1;
          const delayMs = getAsrRestartDelayMs(attempt);
          setAsrLifecycle('restarting');
          if (restartTimerRef.current !== null) window.clearTimeout(restartTimerRef.current);
          restartTimerRef.current = window.setTimeout(() => {
            restartTimerRef.current = null;
            if (shouldRestartAsrRef.current && phaseRef.current === 'active' && !isSheikhAudioActiveRef.current) {
              attachSpeechRecognition();
            }
          }, delayMs);
        }
      }
    };

    rec.onend = () => {
      if (instanceId !== recognitionInstanceIdRef.current) return;
      asrTrackerRef.current.beginNextEpoch();
      setAsrLastEvent('onend');
      if (
        shouldRestartAsrRef.current &&
        phaseRef.current === 'active' &&
        !isSheikhAudioActiveRef.current
      ) {
        const attempt = asrRestartAttemptsRef.current;
        if (attempt < 4) {
          asrRestartAttemptsRef.current = attempt + 1;
          const delayMs = getAsrRestartDelayMs(attempt);
          setAsrLifecycle('restarting');
          if (restartTimerRef.current !== null) window.clearTimeout(restartTimerRef.current);
          restartTimerRef.current = window.setTimeout(() => {
            restartTimerRef.current = null;
            if (
              !shouldRestartAsrRef.current ||
              phaseRef.current !== 'active' ||
              isSheikhAudioActiveRef.current
            ) {
              return;
            }
            // Create a fresh SpeechRecognition instance on restart retries to avoid stale browser state
            attachSpeechRecognition();
          }, delayMs);
        } else {
          setAsrLifecycle('ended');
          setRecError('توقفت خدمة التعرف الصوتي بعد عدة محاولات إعادة تشغيل. اضغط إيقاف مؤقت ثم متابعة لإعادة المحاولة.');
        }
      } else {
        setAsrLifecycle('ended');
      }
    };

    recognitionRef.current = rec;
    shouldRestartAsrRef.current = true;
    try {
      rec.start();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setAsrLastErrorCode('start_threw');
      setAsrLastEvent(`فشل start(): ${msg.slice(0, 60)}`);
      setAsrLifecycle('error');
      setRecError('تعذر بدء خدمة التعرف الصوتي في المتصفح. جرّب المتابعة أو إعادة تحميل الصفحة.');
    }
  };

  const startSession = async () => {
    setRecError(null);
    setSaveFeedback(null);
    setBriefPromptNote(null);
    setLiveTranscript('');
    setRevealInTestMode(false);

    if (!privacyAccepted) {
      setRecError('يرجى الموافقة أولًا على إشعار الميكروفون والخصوصية قبل بدء التسميع المباشر.');
      return;
    }
    if (!tokens.length) {
      setRecError('انتظر اكتمال تحميل النص القرآني المعتمد أولًا.');
      return;
    }

    claimActiveAudio('recite');
    if (globalAudioPlaying) stopPlaybackKeepingReciter();

    sessionIdRef.current += 1;
    startedAtRef.current = Date.now();
    setLastSessionDurationSec(0);
    autoPromptStateRef.current = createSilencePromptTracker(sessionIdRef.current);
    setSilencePromptExhausted(false);
    asrTrackerRef.current.clear();
    const fresh = createInitialEngineState(Date.now());
    updateEngine(fresh);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      monitorRef.current.start(
        stream,
        (snap) => {
          setAudioSnap(snap);
        },
        {
          sensitivity: vadSensitivity,
          breathingPauseMaxSec,
          longPauseSec: Math.max(breathingPauseMaxSec + 1.0, silenceWaitSec),
          onMicDisconnected: () => {
            setRecError('انقطع الاتصال بالميكروفون فجأة. تم إيقاف الجلسة مؤقتًا؛ يمكنك إعادة التوصيل والمتابعة.');
            pauseSession();
          },
        },
      );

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

      phaseRef.current = 'active';
      setPhase('active');
      asrRestartAttemptsRef.current = 0;
      releasedMonitorForAsrRef.current = false;
      setAsrLastErrorCode(null);
      setAsrDropCount(0);
      setSheikhStateSync('LISTENING');

      if (!speechSupported) {
        setAsrLifecycle('unsupported');
        setAsrLastEvent('SpeechRecognition غير مدعوم');
        setRecError('المتصفح لا يدعم التعرف الصوتي التلقائي؛ يمكنك استخدام الاختبار اليدوي بالأسفل.');
      } else if (!isOnline) {
        setAsrLifecycle('offline');
        setAsrLastEvent('لا يوجد اتصال بالإنترنت');
        setRecError('أنت غير متصل بالإنترنت حاليًا؛ خدمة التعرف الصوتي المجانية تتطلب اتصالًا.');
      } else {
        attachSpeechRecognition();
      }
    } catch {
      setAsrLifecycle('error');
      setAsrLastEvent('فشل getUserMedia');
      setSheikhStateSync('IDLE');
      setRecError('تعذر الوصول إلى الميكروفون. يرجى السماح بإذن الميكروفون من إعدادات المتصفح.');
    }
  };

  const pauseSession = () => {
    sessionIdRef.current += 1;
    clearTimers();
    stopHelpAudio();
    phaseRef.current = 'paused';
    setPhase('paused');
    setSheikhStateSync('PAUSED');
    shouldRestartAsrRef.current = false;
    monitorRef.current.setPaused(true);
    asrTrackerRef.current.beginNextEpoch();
    if (recognitionRef.current) {
      try {
        if (typeof recognitionRef.current.abort === 'function') {
          recognitionRef.current.abort();
        } else {
          recognitionRef.current.stop();
        }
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
    phaseRef.current = 'active';
    setPhase('active');
    const nextState: SheikhSessionState =
      engineRef.current.status === 'locked_error' ? 'WAITING_REPEAT' : 'LISTENING';
    setSheikhStateSync(nextState);
    asrTrackerRef.current.beginNextEpoch();
    monitorRef.current.setPaused(false);
    monitorRef.current.resetSilenceTimer();
    updateEngine((prev) => ({ ...prev, lastSpeechAtMs: Date.now() }));
    if (recorderRef.current && recorderRef.current.state === 'paused') {
      try {
        recorderRef.current.resume();
      } catch {
        // ignore
      }
    }
    if (speechSupported && isOnline) {
      shouldRestartAsrRef.current = true;
      if (!recognitionRef.current) {
        attachSpeechRecognition();
      } else {
        try {
          recognitionRef.current.start();
        } catch {
          attachSpeechRecognition();
        }
      }
    }
  };

  const endSession = () => {
    if (startedAtRef.current > 0) {
      setLastSessionDurationSec(Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)));
    }
    stopHelpAudio();
    teardownStreams();
    phaseRef.current = 'ended';
    setPhase('ended');
    setSheikhStateSync('IDLE');
  };

  const resetSession = () => {
    stopHelpAudio();
    teardownStreams();
    autoPromptStateRef.current = createSilencePromptTracker(sessionIdRef.current);
    setSilencePromptExhausted(false);
    asrTrackerRef.current.clear();
    const fresh = createInitialEngineState(Date.now());
    updateEngine(fresh);
    setLiveTranscript('');
    setBriefPromptNote(null);
    setAudioSnap(IDLE_AUDIO);
    setSaveFeedback(null);
    setRevealInTestMode(false);
    phaseRef.current = 'idle';
    setPhase('idle');
    setSheikhStateSync('IDLE');
  };

  const restartCurrentAyah = () => {
    if (!activeToken) return;
    const firstIdx = tokens.findIndex(
      (t) => t.surahNumber === activeToken.surahNumber && t.ayahNumber === activeToken.ayahNumber,
    );
    if (firstIdx < 0) return;
    sessionIdRef.current += 1;
    clearTimers();
    stopHelpAudio(phaseRef.current === 'active' ? 'LISTENING' : undefined);
    autoPromptStateRef.current = createSilencePromptTracker(sessionIdRef.current);
    asrTrackerRef.current.clear();
    setSilencePromptExhausted(false);
    setBriefPromptNote(null);
    updateEngine((prev) => ({
      ...prev,
      cursorIndex: firstIdx,
      matchedCount: Math.min(prev.matchedCount, firstIdx),
      acceptedGlobalIndices: (prev.acceptedGlobalIndices ?? []).filter((idx) => idx < firstIdx),
      status: 'listening',
      activeError: null,
      lastUncertainMessage: null,
      currentWordAttempts: 0,
      hintLevel: 0,
      promptedGlobalIndices: [],
      lastAcceptedNorm: firstIdx > 0 ? tokens[firstIdx - 1].normalized : '',
      lastSpeechAtMs: Date.now(),
    }));
    if (phaseRef.current === 'active') setSheikhStateSync('LISTENING');
  };

  const requestExtraHint = () => {
    if (mode === 'test') return;
    updateEngine((prev) => ({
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
    setSavingSession(true);
    setSaveFeedback(null);
    const mastered = canMarkRangeAsMastered(engine, tokens.length);

    const durationSec =
      lastSessionDurationSec > 0
        ? lastSessionDurationSec
        : startedAtRef.current > 0
          ? Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000))
          : 0;

    // Always persist metadata locally so Guest Report & offline recovery never lose progress
    const localRes = recordGuestRecitationSession({
      surahNumber,
      startAyah,
      endAyah,
      transcriptPreview: liveTranscript,
      totalWords: tokens.length,
      state: engine,
      mastered,
      durationSec,
    });

    if (!user || !user.emailVerified) {
      setSaveFeedback({
        type: 'ok',
        text: `تم حفظ تقرير الجلسة محليًا على جهازك (${localRes.savedWordsCount} كلمة صعبة، ${localRes.savedPromptedCount} تلقين). سجّل الدخول ووثّق بريدك لمزامنتها سحابيًا.`,
      });
      setSavingSession(false);
      return;
    }

    try {
      const pauseCounts = monitorRef.current.getPauseCounts();
      const res = await syncSmartRecitationSession({
        uid: user.uid,
        surahNumber,
        startAyah,
        endAyah,
        transcriptPreview: liveTranscript,
        tokens,
        state: engine,
        storedLocallyOnly: true,
        durationSec,
        breathingPauseCount: pauseCounts.breathingPauseCount,
        longPauseCount: pauseCounts.longPauseCount,
      });
      setSaveFeedback({
        type: 'ok',
        text: res.markedMastered
          ? 'تم حفظ الجلسة بنجاح وتحديث جدول المراجعة المتباعدة وتوثيق إتقان هذا النطاق.'
          : `تم حفظ الجلسة (${res.savedWordsCount} كلمة صعبة، ${engine.promptedWords.length} تلقين) وجدولة المراجعة القريبة تلقائيًا.`,
      });
    } catch {
      setSaveFeedback({
        type: 'err',
        text: 'حُفظت الجلسة محليًا، لكن تعذر رفعها الآن إلى السحابة. يمكنك المزامنة لاحقًا من تقرير الكلمات الصعبة.',
      });
    } finally {
      setSavingSession(false);
    }
  };

  const handleSyncGuestReport = async () => {
    if (!user || !user.emailVerified) return;
    setSyncingGuest(true);
    setReportError(null);
    try {
      await syncGuestDataToCloud(user);
      await fetchReport();
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'تعذرت المزامنة حاليًا.');
    } finally {
      setSyncingGuest(false);
    }
  };

  const handleMarkWordResolved = async (id: string) => {
    setReportError(null);
    if (!user || !user.emailVerified || report?.source === 'local') {
      markGuestDifficultWordResolved(id);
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
      return;
    }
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
      setReportError('تعذر تحديث حالة الكلمة في قاعدة البيانات. تحقق من الاتصال بالإنترنت.');
    }
  };

  const handleDeleteClip = async (id: string) => {
    await deleteLocalClip(id);
    await refreshClips();
  };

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
  const promptedWordsCount = engine.promptedWords.length;

  const errorBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const e of engine.errors) {
      counts[e.type] = (counts[e.type] ?? 0) + 1;
    }
    return Object.entries(counts);
  }, [engine.errors]);

  const sheikhBadgeClasses =
    sheikhState === 'LISTENING' || sheikhState === 'COMPLETED'
      ? 'bg-[#EAF1F8] text-[#12694D] border-[#12694D]/30 dark:bg-[#132540] dark:text-[#66C2A3] dark:border-[#5CC4A0]/30'
      : sheikhState === 'CORRECTING' || sheikhState === 'PROMPTING' || sheikhState === 'WAITING_REPEAT'
        ? 'bg-[#FAF4E8] text-[#7D5E24] border-[#9A6E1B]/40 dark:bg-[#282217] dark:text-[#F0D89C] dark:border-[#E0BC6D]/40'
        : 'bg-[#EBF0F7] text-[#52667D] border-[#DCE3EE] dark:bg-[#172B49] dark:text-[#B8C7DB] dark:border-[#2B4469]';

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header with pure Arabic RTL eyebrow */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#9A6E1B] dark:text-[#E0BC6D]">
            حِفْظ بواسطة أمير · التسميع الذكي · رواية حفص عن عاصم · مجاني بالكامل
          </p>
          <h1 className="mt-2.5 pt-0.5 font-editorial text-3xl font-bold leading-[1.45] text-[#0D1B2E] sm:text-4xl dark:text-[#F1F5FA]">
            التسميع الذكي المباشر
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-[#3E5168] dark:text-[#B8C7DB]">
            متابعة كلمة بكلمة فوق النص القرآني المعتمد (حفص عن عاصم)، مع تصحيح وتلقين تفاعلي بصوت الشيخ المختار
            وعزل كامل للصدى وتقارير محلية وسحابية.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-[#DCE3EE] bg-white p-1 dark:border-[#1F3350] dark:bg-[#0E1C31]">
          <button
            type="button"
            onClick={() => setTab('live')}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md px-4 text-xs font-medium cursor-pointer transition-colors ${
              tab === 'live'
                ? 'bg-[#12694D] text-white dark:bg-[#1B7D5D]'
                : 'text-[#3E5168] hover:bg-[#EBF0F7] dark:text-[#B8C7DB] dark:hover:bg-[#172B49]'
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
                ? 'bg-[#12694D] text-white dark:bg-[#1B7D5D]'
                : 'text-[#3E5168] hover:bg-[#EBF0F7] dark:text-[#B8C7DB] dark:hover:bg-[#172B49]'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>تقرير الكلمات الصعبة</span>
          </button>
          <button
            type="button"
            onClick={() => setShowTutorial(true)}
            aria-label="دليل استخدام التسميع الذكي"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md px-3 text-xs font-medium text-[#9A6E1B] cursor-pointer hover:bg-[#FAF4E8] dark:text-[#F0D89C] dark:hover:bg-[#282217]"
          >
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">الدليل</span>
          </button>
        </div>
      </div>

      {/* Honest scientific & free-technology disclosure */}
      <div className="mt-5 rounded-xl border border-[#D9CFC0] bg-[#FAF7F2] px-5 py-4 text-xs leading-7 text-[#3E5168] dark:border-[#3D3628] dark:bg-[#1E1C17] dark:text-[#B3C2D6]">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-1 h-4 w-4 shrink-0 text-[#9A6E1B] dark:text-[#E0BC6D]" aria-hidden="true" />
          <div>
            <strong>شفافية علمية وتقنية:</strong> يعمل النظام مجانًا عبر مراقبة الصوت محليًا (Web Audio API) والتعرف
            الصوتي في المتصفح (Web Speech API). لا يُستخدم الذكاء الاصطناعي لتوليد أو تعديل النص القرآني مطلقًا. هذه الأداة{' '}
            <strong>مساعدة لمتابعة الكلمات والاسترجاع وليست بديلًا عن معلم مجاز</strong>.
            {!speechSupported && (
              <span className="mt-1 block font-semibold text-red-700 dark:text-red-400">
                متصفحك الحالي لا يدعم التعرف الصوتي المستمر؛ يمكنك استخدام الإدخال اليدوي للاختبار أو التسجيل المحلي.
              </span>
            )}
            {!isOnline && (
              <span className="mt-1 block font-semibold text-amber-800 dark:text-amber-300">
                أنت غير متصل بالإنترنت حاليًا: فحص الميكروفون والتقرير المحلي يعملان، بينما يحتاج التعرف الصوتي إلى إنترنت.
              </span>
            )}
          </div>
        </div>
      </div>

      {tab === 'report' ? (
        <section className="mt-6 space-y-6">
          {/* Guest notice & Cloud Sync trigger */}
          {(!user || !user.emailVerified) ? (
            <div className="rounded-xl border border-[#D9CFC0] bg-[#FAF7F2] px-5 py-4 text-xs leading-6 text-[#3E5168] dark:border-[#3D3628] dark:bg-[#1E1C17] dark:text-[#B3C2D6]">
              <strong>وضع الزائر المحلي:</strong> تُعرض تقاريرك (الكلمات الصعبة، الكلمات التي احتاجت تلقينًا، والنطاقات
              المتقنة) من ذاكرة جهازك مباشرة. يمكنك تسجيل الدخول وتوثيق بريدك الإلكتروني لاحقًا لمزامنتها مع حسابك السحابي.
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE3EE] bg-white px-5 py-3.5 text-xs dark:border-[#1F3350] dark:bg-[#0E1C31]">
              <span className="text-[#3E5168] dark:text-[#B8C7DB]">
                يُعرض التقرير من حسابك الموثق. إذا كانت لديك جلسات سابقة في وضع الزائر يمكنك مزامنتها الآن.
              </span>
              <button
                type="button"
                disabled={syncingGuest}
                onClick={() => void handleSyncGuestReport()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#12694D] px-3.5 font-medium text-[#12694D] cursor-pointer hover:bg-[#EAF1F8] disabled:opacity-60 dark:border-[#5CC4A0] dark:text-[#5CC4A0]"
              >
                <CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{syncingGuest ? 'جاري المزامنة...' : 'مزامنة تقارير الزائر'}</span>
              </button>
            </div>
          )}

          {reportError && (
            <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
              {reportError}
            </p>
          )}

          {loadingReport ? (
            <p className="text-sm text-[#52667D]">جاري تحميل تقريرك...</p>
          ) : report ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: 'عدد جلسات التسميع', val: String(report.totalSessions) },
                  { label: 'نطاقات متقنة بدون أخطاء', val: String(report.masteredRanges.length) },
                  { label: 'كلمات صعبة نشطة', val: String(report.difficultWords.filter((w) => !w.resolved).length) },
                  { label: 'كلمات احتاجت تلقينًا', val: String(report.promptedWords.length) },
                ].map((k) => (
                  <div
                    key={k.label}
                    className="rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]"
                  >
                    <p className="text-xs text-[#52667D] dark:text-[#94A9C4]">{k.label}</p>
                    <p className="mt-2 font-editorial text-2xl font-bold tabular-nums">{k.val}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
                <h2 className="text-base font-semibold">الكلمات الصعبة والأخطاء المتكررة</h2>
                {report.difficultWords.length === 0 ? (
                  <p className="mt-3 text-sm text-[#52667D]">لا توجد كلمات صعبة مسجلة حتى الآن.</p>
                ) : (
                  <div className="mt-4 divide-y divide-[#DCE3EE] dark:divide-[#1F3350]">
                    {report.difficultWords.map((w) => (
                      <div key={w.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div>
                          <p className="font-editorial text-xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                            {w.wordText}{' '}
                            <span className="font-sans text-xs font-normal text-[#5A6E85] tabular-nums">
                              (سورة {w.surahNumber} · آية {w.ayahNumber})
                            </span>
                          </p>
                          <p className="mt-0.5 text-xs text-[#52667D] tabular-nums">
                            {errorTypeLabelAr(w.lastErrorType)} · {w.errorCount} أخطاء في {w.sessionCount} جلسات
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
                            className="min-h-[34px] rounded-lg border border-[#12694D] px-3 text-xs font-medium text-[#12694D] cursor-pointer hover:bg-[#EAF1F8] dark:border-[#5CC4A0] dark:text-[#5CC4A0]"
                          >
                            تدريب الآن
                          </button>
                          {!w.resolved ? (
                            <button
                              type="button"
                              onClick={() => void handleMarkWordResolved(w.id)}
                              className="min-h-[34px] rounded-lg border border-[#C5D0E0] px-3 text-xs cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469]"
                            >
                              تم التثبيت
                            </button>
                          ) : (
                            <span className="text-xs font-medium text-[#12694D] dark:text-[#5CC4A0]">مثبّتة ✓</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                <div className="rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
                  <h2 className="text-base font-semibold">كلمات احتاجت تلقينًا عند السكوت</h2>
                  {report.promptedWords.length === 0 ? (
                    <p className="mt-3 text-sm text-[#52667D]">لا توجد كلمات احتاجت تلقينًا بعد.</p>
                  ) : (
                    <ul className="mt-3 space-y-2 text-sm tabular-nums">
                      {report.promptedWords.slice(0, 15).map((p) => (
                        <li key={p.id} className="flex items-center justify-between gap-2">
                          <span>
                            <strong className="font-editorial text-lg">{p.wordText}</strong>{' '}
                            <span className="text-xs text-[#5A6E85]">
                              (سورة {p.surahNumber} · آية {p.ayahNumber})
                            </span>
                          </span>
                          <span className="text-xs text-[#9A6E1B] dark:text-[#E0BC6D]">{p.promptCount}×</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
                  <h2 className="text-base font-semibold">نطاقات متقنة</h2>
                  {report.masteredRanges.length === 0 ? (
                    <p className="mt-3 text-sm text-[#52667D]">لم يُوثّق نطاق خالٍ من الأخطاء والتلقين بعد.</p>
                  ) : (
                    <ul className="mt-3 space-y-2 text-sm tabular-nums">
                      {report.masteredRanges.map((r, i) => (
                        <li key={i} className="flex items-center justify-between">
                          <span>سورة {r.surahNumber} · الآيات {r.startAyah}–{r.endAyah}</span>
                          <span className="text-xs text-[#12694D] dark:text-[#5CC4A0]">متقن</span>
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
          <div className="mt-6 rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={phase === 'active' || phase === 'paused'}
                  onClick={() => setMode('memorize')}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3.5 text-xs font-medium cursor-pointer disabled:opacity-60 ${
                    mode === 'memorize'
                      ? 'border-[#12694D] bg-[#EAF1F8] text-[#12694D] dark:border-[#5CC4A0] dark:bg-[#132540] dark:text-[#5CC4A0]'
                      : 'border-[#C5D0E0] text-[#3E5168] dark:border-[#2B4469] dark:text-[#B8C7DB]'
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>وضع الحفظ (مع تلميحات)</span>
                </button>
                <button
                  type="button"
                  disabled={phase === 'active' || phase === 'paused'}
                  onClick={() => setMode('test')}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3.5 text-xs font-medium cursor-pointer disabled:opacity-60 ${
                    mode === 'test'
                      ? 'border-[#9A6E1B] bg-[#FAF4E8] text-[#7D5E24] dark:border-[#E0BC6D] dark:bg-[#282217] dark:text-[#F0D89C]'
                      : 'border-[#C5D0E0] text-[#3E5168] dark:border-[#2B4469] dark:text-[#B8C7DB]'
                  }`}
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>وضع الاختبار</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowSettings((p) => !p)}
                  aria-expanded={showSettings}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C5D0E0] px-3.5 text-xs font-medium cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:hover:bg-[#172B49]"
                >
                  <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>إعدادات سريعة</span>
                </button>
                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#12694D]/40 bg-[#EAF1F8] px-3.5 text-xs font-medium text-[#12694D] cursor-pointer hover:bg-[#DFEBE5] dark:border-[#5CC4A0]/45 dark:bg-[#132540] dark:text-[#7FD6B8]"
                  >
                    <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>صفحة الإعدادات الكاملة</span>
                  </button>
                )}
              </div>
            </div>

            {quran && currentSurah && (
              <div className="mt-4 grid gap-4 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <label htmlFor="recite-surah" className="block text-xs font-medium text-[#52667D]">السورة</label>
                  <select
                    id="recite-surah"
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
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-sm disabled:opacity-60 dark:border-[#2B4469] dark:bg-[#0E1C31]"
                  >
                    {quran.bundle.surahs.map((s) => (
                      <option key={s.number} value={s.number}>
                        {s.number}. {s.name} ({formatAyahCount(s.numberOfAyahs)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="recite-start-ayah" className="block text-xs font-medium text-[#52667D]">من آية</label>
                  <NumberStepper
                    id="recite-start-ayah"
                    disabled={phase === 'active' || phase === 'paused'}
                    min={1}
                    max={currentSurah.numberOfAyahs}
                    value={startAyah}
                    ariaLabelAr="من آية"
                    onChange={(val) => {
                      setStartAyah(val);
                      if (endAyah < val) setEndAyah(val);
                      resetSession();
                    }}
                  />
                </div>
                <div>
                  <label htmlFor="recite-end-ayah" className="block text-xs font-medium text-[#52667D]">إلى آية</label>
                  <NumberStepper
                    id="recite-end-ayah"
                    disabled={phase === 'active' || phase === 'paused'}
                    min={startAyah}
                    max={currentSurah.numberOfAyahs}
                    value={endAyah}
                    ariaLabelAr="إلى آية"
                    onChange={(val) => {
                      setEndAyah(val);
                      resetSession();
                    }}
                  />
                </div>
              </div>
            )}

            {/* Expanded Interactive Sheikh & Recitation Settings */}
            {showSettings && (
              <div className="mt-5 space-y-5 border-t border-[#DCE3EE] pt-4 dark:border-[#1F3350]">
                {/* Section 1: Sheikh Mistake Correction (3 explicit modes) */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="opt-correction-mode" className="block text-xs font-medium text-[#52667D]">
                      وضع التصحيح الصوتي عند الخطأ
                    </label>
                    <select
                      id="opt-correction-mode"
                      value={correctionTriggerMode}
                      onChange={(e) => {
                        const nextMode = e.target.value as CorrectionTriggerMode;
                        setCorrectionTriggerMode(nextMode);
                        saveRecitationSettings(userId, { correctionTriggerMode: nextMode });
                      }}
                      className="mt-1.5 h-9 w-full rounded-lg border border-[#C5D0E0] bg-white px-2.5 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
                    >
                      <option value="immediate">فوري (من أول خطأ مؤكد)</option>
                      <option value="after_n">بعد عدد محدد من المحاولات</option>
                      <option value="manual_only">يدوي فقط (عند الضغط على زر القارئ)</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="opt-correct-after" className="block text-xs font-medium text-[#52667D]">
                      التصحيح بعد خطأ رقم (1–5)
                    </label>
                    <NumberStepper
                      id="opt-correct-after"
                      min={1}
                      max={5}
                      heightClass="h-9"
                      textClass="text-xs"
                      disabled={correctionTriggerMode !== 'after_n'}
                      value={correctAfterAttempt}
                      ariaLabelAr="عدد الأخطاء قبل التصحيح"
                      onChange={(val) => {
                        setCorrectAfterAttempt(val);
                        saveRecitationSettings(userId, { correctAfterAttempt: val });
                      }}
                    />
                  </div>
                  <div>
                    <label htmlFor="opt-correct-scope" className="block text-xs font-medium text-[#52667D]">
                      نطاق التصحيح الصوتي
                    </label>
                    <select
                      id="opt-correct-scope"
                      value={correctionScope}
                      onChange={(e) => setCorrectionScope(e.target.value as CorrectionScope)}
                      className="mt-1.5 h-9 w-full rounded-lg border border-[#C5D0E0] bg-white px-2.5 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
                    >
                      <option value="single_word">كلمة واحدة فقط</option>
                      <option value="with_previous">كلمة مع السابقة</option>
                    </select>
                  </div>
                </div>

                {/* Section 2: Sheikh Silence / Hesitation Prompting */}
                <div className="grid gap-4 border-t border-[#ECEAE3] pt-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-[#182942]">
                  <div>
                    <label htmlFor="opt-silence-wait" className="block text-xs font-medium text-[#52667D]">
                      مدة الانتظار قبل التلقين (ثوانٍ)
                    </label>
                    <NumberStepper
                      id="opt-silence-wait"
                      min={2}
                      max={20}
                      heightClass="h-9"
                      textClass="text-xs"
                      value={silenceWaitSec}
                      ariaLabelAr="مدة الانتظار قبل التلقين"
                      onChange={(val) => setSilenceWaitSec(val)}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="opt-silence-behavior" className="block text-xs font-medium text-[#52667D]">
                      سلوك الشيخ عند السكوت
                    </label>
                    <select
                      id="opt-silence-behavior"
                      value={silenceBehavior}
                      onChange={(e) => setSilenceBehavior(e.target.value as SilenceBehavior)}
                      className="mt-1.5 h-9 w-full rounded-lg border border-[#C5D0E0] bg-white px-2.5 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
                    >
                      <option value="visual_hint">تلميح بصري فقط (أول حرف)</option>
                      <option value="one_word">تلقين كلمة واحدة بصوت الشيخ</option>
                      <option value="two_words">تلقين كلمتين بصوت الشيخ</option>
                      <option value="to_end_of_ayah">تلقين حتى نهاية الآية</option>
                      <option value="full_ayah">تشغيل الآية كاملة</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2 pt-5">
                    <input
                      id="opt-reveal-prompt-test"
                      type="checkbox"
                      checked={revealPromptInTest}
                      onChange={(e) => setRevealPromptInTest(e.target.checked)}
                      className="h-4 w-4 accent-[#9A6E1B]"
                    />
                    <label htmlFor="opt-reveal-prompt-test" className="text-xs text-[#3E5168] dark:text-[#B8C7DB] cursor-pointer">
                      كشف الكلمة الملقَّنة مؤقتًا في الاختبار
                    </label>
                  </div>
                </div>

                {/* Section 3: Reciter, Language, Existing Progressive Settings & Local Audio */}
                <div className="grid gap-4 border-t border-[#ECEAE3] pt-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-[#182942]">
                  <div>
                    <label htmlFor="opt-reciter" className="block text-xs font-medium text-[#52667D]">القارئ المعتمد</label>
                    <select
                      id="opt-reciter"
                      value={reciterFolder}
                      onChange={(e) => {
                        const nextFolder = e.target.value;
                        if (isSheikhAudioActiveRef.current) {
                          stopHelpAudio(
                            phaseRef.current === 'active'
                              ? engineRef.current.status === 'locked_error'
                                ? 'WAITING_REPEAT'
                                : 'LISTENING'
                              : undefined,
                          );
                        }
                        setReciterFolder(nextFolder);
                        void changePreferredReciter(nextFolder);
                      }}
                      className="mt-1.5 h-9 w-full rounded-lg border border-[#C5D0E0] bg-white px-2.5 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
                    >
                      {VERIFIED_RECITERS.map((r) => (
                        <option key={r.id} value={r.folder}>{r.nameAr}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="opt-speech-lang" className="block text-xs font-medium text-[#52667D]">نطاق لغة المتصفح الصوتي</label>
                    <select
                      id="opt-speech-lang"
                      value={speechLang}
                      onChange={(e) => {
                        const nextLang = e.target.value as 'ar-SA' | 'ar-EG' | 'ar-AE';
                        setSpeechLang(nextLang);
                        saveRecitationSettings(userId, { speechLang: nextLang });
                      }}
                      className="mt-1.5 h-9 w-full rounded-lg border border-[#C5D0E0] bg-white px-2.5 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
                    >
                      <option value="ar-SA">العربية (ar-SA) – الأفضل للفصحى</option>
                      <option value="ar-EG">العربية (ar-EG)</option>
                      <option value="ar-AE">العربية (ar-AE)</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="opt-max-help" className="block text-xs font-medium text-[#52667D]">أقصى مستوى تلميح تلقائي (1–5)</label>
                    <select
                      id="opt-max-help"
                      value={maxHelpLevel}
                      onChange={(e) => setMaxHelpLevel(Number(e.target.value))}
                      className="mt-1.5 h-9 w-full rounded-lg border border-[#C5D0E0] bg-white px-2.5 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
                    >
                      <option value={1}>1 – انتظار وتنبيه فقط</option>
                      <option value={2}>2 – تلميح أول حرف</option>
                      <option value={3}>3 – جزء مساعد من الكلمة</option>
                      <option value={4}>4 – تصحيح صوتي</option>
                      <option value={5}>5 – طلب إعادة الآية</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="opt-hint-after" className="block text-xs font-medium text-[#52667D]">إعطاء تلميح بصري بعد خطأ رقم</label>
                    <NumberStepper
                      id="opt-hint-after"
                      min={1}
                      max={5}
                      heightClass="h-9"
                      textClass="text-xs"
                      value={escalation.hintAfterAttempts}
                      ariaLabelAr="عدد الأخطاء قبل التلميح البصري"
                      onChange={(val) =>
                        setEscalation((p) => ({
                          ...p,
                          hintAfterAttempts: val,
                        }))
                      }
                    />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center gap-x-6 gap-y-2 pt-1">
                    <label htmlFor="opt-eyes-closed" className="inline-flex items-center gap-2 text-xs text-[#3E5168] dark:text-[#B8C7DB] cursor-pointer">
                      <input
                        id="opt-eyes-closed"
                        type="checkbox"
                        checked={eyesClosedExam}
                        onChange={(e) => {
                          setEyesClosedExam(e.target.checked);
                          if (e.target.checked) setMode('test');
                        }}
                        className="h-4 w-4 accent-[#9A6E1B]"
                      />
                      <span><strong>امتحان بعيون مغلقة:</strong> إخفاء كامل للنص القرآني حتى إنهاء الجلسة أو الطلب</span>
                    </label>
                    <label htmlFor="opt-advanced-accuracy" className="inline-flex items-center gap-2 text-xs text-[#3E5168] dark:text-[#B8C7DB] cursor-pointer">
                      <input
                        id="opt-advanced-accuracy"
                        type="checkbox"
                        checked={advancedAccuracy}
                        onChange={(e) => {
                          const strictOn = e.target.checked;
                          const nextAcc: MatchAccuracyLevel = strictOn ? 'strict' : 'balanced';
                          setAdvancedAccuracy(strictOn);
                          setMatchAccuracy(nextAcc);
                          saveRecitationSettings(userId, { matchAccuracy: nextAcc });
                        }}
                        className="h-4 w-4 accent-[#12694D]"
                      />
                      <span><strong>وضع الدقة المتقدمة:</strong> رفع عتبة الثقة إلى 68% لتقليل الأخطاء الوهمية</span>
                    </label>
                    <label htmlFor="opt-local-audio" className="inline-flex items-center gap-2 text-xs text-[#3E5168] dark:text-[#B8C7DB] cursor-pointer">
                      <input
                        id="opt-local-audio"
                        type="checkbox"
                        checked={saveAudioLocally}
                        onChange={(e) => setSaveAudioLocally(e.target.checked)}
                        className="h-4 w-4 accent-[#12694D]"
                      />
                      <span>
                        حفظ نسخة صوتية <strong>محليًا على جهازي فقط</strong> للمراجعة الذاتية
                        {isKid && ' (معطل افتراضيًا لحماية خصوصية الأطفال)'}
                      </span>
                    </label>
                  </div>
                  <div className="sm:col-span-2 grid gap-4 pt-1 sm:grid-cols-2">
                    <div>
                      <label htmlFor="opt-vad-sensitivity" className="block text-xs font-medium text-[#52667D]">
                        حساسية رصد الصوت (VAD): <span className="tabular-nums">{vadSensitivity.toFixed(1)}×</span>
                      </label>
                      <input
                        id="opt-vad-sensitivity"
                        type="range"
                        min={0.6}
                        max={1.6}
                        step={0.1}
                        value={vadSensitivity}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setVadSensitivity(v);
                          monitorRef.current.updateOptions({ sensitivity: v });
                        }}
                        className="mt-2 w-full accent-[#12694D]"
                      />
                    </div>
                    <div>
                      <label htmlFor="opt-breathing-max" className="block text-xs font-medium text-[#52667D]">
                        حد توقف التنفّس الطبيعي: <span className="tabular-nums">{breathingPauseMaxSec.toFixed(1)} ث</span>
                      </label>
                      <input
                        id="opt-breathing-max"
                        type="range"
                        min={1.5}
                        max={4.0}
                        step={0.1}
                        value={breathingPauseMaxSec}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setBreathingPauseMaxSec(v);
                          monitorRef.current.updateOptions({
                            breathingPauseMaxSec: v,
                            longPauseSec: Math.max(v + 1.0, silenceWaitSec),
                          });
                        }}
                        className="mt-2 w-full accent-[#9A6E1B]"
                      />
                    </div>
                  </div>
                  <p className="sm:col-span-2 lg:col-span-4 text-[11px] leading-5 text-[#5A6E85] dark:text-[#8398B5]">
                    ملاحظة حول التعرف الصوتي دون إنترنت: يستخدم المتصفح خدمة Web Speech API المجانية عبر الإنترنت؛ لا نقوم بتحميل نماذج WASM ثقيلة غير موثَّقة لضمان خفة التطبيق ومصداقيته.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Privacy Consent before Live Listening */}
          {phase === 'idle' && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#DCE3EE] bg-white px-5 py-3.5 text-xs leading-6 text-[#3E5168] dark:border-[#1F3350] dark:bg-[#0E1C31] dark:text-[#B8C7DB]">
              <input
                id="privacy-consent-recite"
                type="checkbox"
                checked={privacyAccepted}
                onChange={(e) => setPrivacyAccepted(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 accent-[#12694D]"
              />
              <label htmlFor="privacy-consent-recite" className="cursor-pointer">
                أوافق على استخدام الميكروفون للاستماع المباشر. أعلم أن التعرف الصوتي في المتصفح (Web Speech API) يعالج
                الصوت عبر خدمة المتصفح المجانية، وأن منصة حِفْظ بواسطة أمير <strong>لا ترفع صوتي إلى خوادمها أو تخزنه سحابيًا</strong>.
              </label>
            </div>
          )}

          {/* Live Control Bar & Deterministic Sheikh State Indicator */}
          <div className="mt-4 rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2.5">
                {phase === 'idle' || phase === 'ended' ? (
                  <button
                    type="button"
                    onClick={() => void startSession()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#12694D] px-5 text-sm font-medium text-white cursor-pointer hover:bg-[#0D523C] dark:bg-[#1B7D5D]"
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
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#C5D0E0] px-4 text-sm font-medium cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469]"
                      >
                        <Pause className="h-4 w-4" aria-hidden="true" />
                        <span>إيقاف مؤقت</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={resumeSession}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#12694D] px-4 text-sm font-medium text-white cursor-pointer"
                      >
                        <Play className="h-4 w-4" aria-hidden="true" />
                        <span>استكمال التسميع</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={endSession}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-red-700 px-4 text-sm font-medium text-white cursor-pointer hover:bg-red-800"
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
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#9A6E1B] px-3.5 text-xs font-medium text-[#7D5E24] cursor-pointer hover:bg-[#FAF4E8] dark:border-[#E0BC6D] dark:text-[#F0D89C]"
                  >
                    <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>طلب تلميح</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    playingHelpAudio
                      ? stopHelpAudio(engineRef.current.status === 'locked_error' ? 'WAITING_REPEAT' : 'LISTENING')
                      : void playSheikhSegment({
                          purpose: 'manual',
                          ayahNumber: activeAyahNumber,
                          wordStartIndex: 0,
                          wordEndIndex: 0,
                          forceFullAyah: true,
                          afterState: engineRef.current.status === 'locked_error' ? 'WAITING_REPEAT' : 'LISTENING',
                        })
                  }
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#C5D0E0] px-3.5 text-xs font-medium cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469]"
                >
                  <Volume2 className="h-3.5 w-3.5 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
                  <span>{playingHelpAudio ? 'إيقاف القارئ' : `تلاوة الآية (${activeReciter.nameAr})`}</span>
                </button>
              </div>

              {/* Sheikh State Badge + Mic Quality Meter */}
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span
                  role="status"
                  aria-live="polite"
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-medium ${sheikhBadgeClasses}`}
                >
                  {sheikhState === 'LISTENING' && isConfirmedListening(asrLifecycle) ? (
                    <span className="h-2 w-2 rounded-full bg-emerald-600 animate-pulse" aria-hidden="true" />
                  ) : sheikhState === 'CORRECTING' || sheikhState === 'PROMPTING' ? (
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <MicOff className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
                  )}
                  <span>
                    {resolveDisplayedSheikhLabel(
                      sheikhState,
                      SHEIKH_STATE_LABELS_AR[sheikhState],
                      asrLifecycle,
                    )}
                  </span>
                </span>

                {phase === 'active' && audioSnap.pauseKind !== 'none' && (
                  <span className="rounded-full border border-[#DFD5C3] bg-[#FAF6EE] px-2.5 py-0.5 text-[11px] font-medium text-[#7A5411] dark:border-[#4A3F2B] dark:bg-[#231E15] dark:text-[#F0D89C]">
                    {audioSnap.pauseKind === 'breathing'
                      ? 'توقف تنفّس طبيعي'
                      : audioSnap.pauseKind === 'hesitation'
                        ? 'وقفة تردّد'
                        : 'توقف طويل'}
                  </span>
                )}

                <div className="h-2 w-16 overflow-hidden rounded-full bg-[#ECEAE3] dark:bg-[#172B49]" aria-label="مستوى الصوت">
                  <div
                    className={`h-full transition-all duration-100 ${
                      audioSnap.isClipping ? 'bg-red-600' : 'bg-[#12694D] dark:bg-[#5CC4A0]'
                    }`}
                    style={{ width: `${Math.round(audioSnap.level * 100)}%` }}
                  />
                </div>
                <span
                  className={`font-medium ${
                    audioSnap.quality === 'good'
                      ? 'text-[#12694D] dark:text-[#5CC4A0]'
                      : audioSnap.quality === 'fair'
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  جودة: {audioSnap.quality === 'good' ? 'جيدة' : audioSnap.quality === 'fair' ? 'متوسطة' : 'منخفضة'}
                </span>
              </div>
            </div>

            {fallbackBadgeReason && (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-[#FAF4E8] px-2.5 py-1 text-[11px] font-medium text-[#7D5E24] dark:bg-[#282217] dark:text-[#F0D89C]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{fallbackBadgeReason}</span>
              </p>
            )}

            {recError && (
              <p role="alert" className="mt-3 text-xs text-red-700 dark:text-red-400">
                {recError}
              </p>
            )}

            {/* Live Status Strip with separate Mistake & Prompted counters */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE3EE] pt-3.5 text-xs tabular-nums dark:border-[#1F3350]">
              <span>
                {currentSurah?.name ?? `سورة ${surahNumber}`} · الآية: <strong>{activeAyahNumber}</strong> ·
                التقدم: <strong>{progressPct}%</strong> ({engine.cursorIndex}/{tokens.length} كلمة)
              </span>
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>
                  الأخطاء المسجلة: <strong className="text-red-700 dark:text-red-400">{engine.errors.length}</strong>
                </span>
                <span>
                  كلمات احتاجت تلقين: <strong className="text-[#9A6E1B] dark:text-[#F0D89C]">{promptedWordsCount}</strong>
                </span>
                <span>
                  غير مؤكد: <strong>{engine.uncertainCount}</strong>
                </span>
              </span>
            </div>
          </div>

          {/* Active Error / Sheikh Prompt / Uncertain Banner */}
          {(engine.activeError || engine.lastUncertainMessage || currentHintText || briefPromptNote || sheikhState === 'WAITING_REPEAT') && (
            <div
              role="status"
              aria-live="polite"
              className={`mt-4 rounded-xl border p-5 text-sm ${
                engine.activeError
                  ? 'border-red-300 bg-red-50/70 dark:border-red-900/60 dark:bg-red-950/20'
                  : engine.status === 'uncertain'
                    ? 'border-amber-300 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/20'
                    : 'border-[#D9CFC0] bg-[#FAF7F2] dark:border-[#3D3628] dark:bg-[#1E1C17]'
              }`}
            >
              {engine.activeError && (
                <div>
                  <p className="font-semibold text-red-800 dark:text-red-300">
                    {errorTypeLabelAr(engine.activeError.type)} (محاولة #{engine.activeError.attemptNumber})
                    {sheikhState === 'WAITING_REPEAT' ? ' — أعد الكلمة الصحيحة للمتابعة' : ''}
                  </p>
                  <p className="mt-1 text-xs leading-6 text-red-700 dark:text-red-200">{engine.activeError.messageAr}</p>
                  {engine.activeError.spokenWord && (
                    <p className="mt-1 text-xs text-[#52667D] dark:text-[#B8C7DB]">
                      الكلمة الملتقطة تقريبًا: «{engine.activeError.spokenWord}»
                    </p>
                  )}
                </div>
              )}

              {briefPromptNote && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium text-[#7D5E24] dark:text-[#F0D89C]">{briefPromptNote}</p>
                  {silencePromptExhausted && phase === 'active' && activeToken && (
                    <button
                      type="button"
                      onClick={() => {
                        const diagnosis = diagnosePromptTargetResolution({
                          tokens: tokensRef.current,
                          state: engineRef.current,
                          behavior:
                            silenceBehaviorRef.current === 'visual_hint'
                              ? 'one_word'
                              : silenceBehaviorRef.current,
                        });
                        if (!diagnosis.target) {
                          if (diagnosis.reason !== 'completed') {
                            setBriefPromptNote(
                              'تعذر تحديد موضع الكلمة التالية بدقة؛ لم يُشغَّل الصوت لمنع تكرار أول كلمة.',
                            );
                          }
                          return;
                        }
                        const target = diagnosis.target;
                        void playSheikhSegment({
                          purpose: 'prompt',
                          ayahNumber: target.ayahNumber,
                          wordStartIndex: target.wordStartIndex,
                          wordEndIndex: target.wordEndIndex,
                          forceFullAyah: target.mode === 'full_ayah',
                          expectedCursorIndex: target.cursorIndex,
                          expectedGlobalIndex: target.expectedGlobalIndex,
                          afterState:
                            engineRef.current.status === 'locked_error'
                              ? 'WAITING_REPEAT'
                              : 'LISTENING',
                        });
                      }}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#9A6E1B] bg-white px-3 text-xs font-medium text-[#7D5E24] cursor-pointer hover:bg-[#FAF4E8] dark:border-[#E0BC6D] dark:bg-[#0E1C31] dark:text-[#F0D89C]"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>إعادة الاستماع لهذا الموضع</span>
                    </button>
                  )}
                </div>
              )}

              {engine.lastUncertainMessage && (
                <p className="mt-2 text-xs font-medium text-amber-900 dark:text-amber-200">{engine.lastUncertainMessage}</p>
              )}

              {currentHintText && mode === 'memorize' && (
                <p className="mt-2 rounded-lg bg-white/80 px-3.5 py-2 text-sm font-medium text-[#12694D] dark:bg-[#07111F] dark:text-[#5CC4A0]">
                  تلميح مساعد (المستوى {engine.hintLevel}): {currentHintText}
                </p>
              )}

              {mode === 'memorize' && engine.hintLevel >= 5 && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={restartCurrentAyah}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#12694D] bg-white px-3 text-xs font-medium text-[#12694D] cursor-pointer dark:bg-[#0E1C31] dark:text-[#5CC4A0]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>إعادة الآية {activeAyahNumber} من بدايتها</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Verified Quran Text Board with Live Word-by-Word <span> Tracking */}
          <div className="mt-5 rounded-xl border border-[#DCE3EE] bg-white p-5 sm:p-8 dark:border-[#1F3350] dark:bg-[#0E1C31]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE3EE] pb-3 dark:border-[#1F3350]">
              <span className="text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">
                النص القرآني المعتمد (حفص عن عاصم) · لا يُعدَّل النص أبدًا
              </span>
              {mode === 'test' && (
                <button
                  type="button"
                  onClick={() => setRevealInTestMode((p) => !p)}
                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#C5D0E0] px-3 text-xs cursor-pointer dark:border-[#2B4469]"
                >
                  {revealInTestMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  <span>{revealInTestMode ? 'إخفاء الآيات للاختبار' : 'إظهار الآيات للمراجعة'}</span>
                </button>
              )}
            </div>

            {!quran ? (
              <p className="text-sm text-[#52667D]">جاري التحقق من البصمة الرقمية للنص القرآني...</p>
            ) : eyesClosedExam && phase !== 'ended' && !revealInTestMode ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#9A6E1B]/50 bg-[#FAF7F2] px-6 py-14 text-center dark:border-[#E0BC6D]/40 dark:bg-[#1E1C17]">
                <EyeOff className="h-8 w-8 text-[#9A6E1B] dark:text-[#E0BC6D]" aria-hidden="true" />
                <h3 className="mt-3 font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                  وضع الامتحان بعيون مغلقة نشط
                </h3>
                <p className="mt-2 max-w-md text-xs leading-6 text-[#52667D] dark:text-[#B8C7DB]">
                  النص القرآني مخفي بالكامل لاختبار حفظك اعتمادًا على ذاكرتك وسمعك فقط. سيظهر النص كاملًا تلقائيًا فور إنهاء الجلسة.
                </p>
                <p className="mt-4 text-xs font-semibold tabular-nums text-[#12694D] dark:text-[#7FD6B8]">
                  الآية الحالية: {activeAyahNumber} · التقدم: {progressPct}% ({engine.cursorIndex}/{tokens.length} كلمة)
                </p>
              </div>
            ) : (
              <div className="space-y-6" dir="rtl">
                {tokensByAyah.map((group) => (
                  <div
                    key={group.ayahNumber}
                    className={`rounded-xl p-3 sm:p-4 transition-colors ${
                      group.ayahNumber === activeAyahNumber && phase !== 'idle'
                        ? 'bg-[#F5F7FB] ring-1 ring-[#12694D]/25 dark:bg-[#141A18] dark:ring-[#5CC4A0]/30'
                        : ''
                    }`}
                  >
                    <p className="font-editorial text-2xl leading-[2.4] text-[#0D1B2E] sm:text-3xl dark:text-[#F1F5FA]">
                      {group.words.map((token, idx) => {
                        const hl = resolveWordHighlightState({
                          token,
                          state: engine,
                          phase,
                        });
                        const { isMatched, isCurrent, isErrorLocked, wasPrompted, isPrompted } = hl;
                        const allowPromptReveal = mode === 'memorize' || revealPromptInTest;
                        // In Test Mode: highlight wrong word clearly WITHOUT exposing other hidden words
                        const shouldMask =
                          mode === 'test' &&
                          !isMatched &&
                          !revealInTestMode &&
                          phase !== 'ended' &&
                          !(isPrompted && allowPromptReveal) &&
                          !(isErrorLocked && sheikhState === 'CORRECTING');

                        return (
                          <span key={token.globalIndex}>
                            <span
                              title={wasPrompted ? 'تم تلقين هذه الكلمة بصوت الشيخ' : undefined}
                              className={`mx-0.5 inline-block rounded px-1 transition-colors ${
                                isMatched && wasPrompted && recSettings.highlightPromptedWords
                                  ? 'bg-[#FAF4E8] text-[#7D5E24] border-b-2 border-[#9A6E1B]/60 dark:bg-[#282217] dark:text-[#F0D89C] dark:border-[#E0BC6D]/60'
                                  : isMatched && recSettings.highlightCorrectWords
                                    ? 'bg-[#EAF1F8] text-[#12694D] dark:bg-[#132540] dark:text-[#66C2A3]'
                                    : isErrorLocked && recSettings.highlightErrors
                                      ? 'bg-red-100 text-red-900 ring-2 ring-red-500 dark:bg-red-950/60 dark:text-red-200'
                                      : isPrompted && recSettings.highlightPromptedWords
                                        ? 'bg-[#FAF4E8] text-[#7D5E24] ring-2 ring-[#9A6E1B] dark:bg-[#282217] dark:text-[#F0D89C] dark:ring-[#E0BC6D]'
                                        : isCurrent && recSettings.showCurrentWordIndicator
                                          ? 'bg-[#FAF4E8] text-[#0D1B2E] ring-2 ring-[#9A6E1B]/70 dark:bg-[#282217] dark:text-[#F1F5FA] dark:ring-[#E0BC6D]/70'
                                          : isMatched
                                            ? 'text-[#0D1B2E] dark:text-[#F1F5FA]'
                                            : 'text-[#5A6E85] dark:text-[#7F8C85]'
                              }`}
                            >
                              {shouldMask ? '••••' : token.originalText}
                            </span>
                            {idx < group.words.length - 1 ? ' ' : ''}
                          </span>
                        );
                      })}{' '}
                      <span className="font-sans text-base text-[#9A6E1B] tabular-nums dark:text-[#E0BC6D]">
                        ﴿{group.ayahNumber}﴾
                      </span>
                    </p>
                  </div>
                ))}
              </div>
            )}

            {recSettings.showDiagnostics && (
              <div className="mt-5 rounded-lg border border-dashed border-[#C5D0E0] bg-[#F0F4FA] px-4 py-3 text-[11px] leading-6 text-[#3E5168] tabular-nums dark:border-[#2B4469] dark:bg-[#0B1728] dark:text-[#B8C7DB]">
                <p className="font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">التفاصيل التشخيصية للتسميع</p>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                  <span>اللغة: <strong>{speechLang}</strong></span>
                  <span>عتبة الدقة: <strong>{Math.round(resolveMatchAccuracyConfidence(matchAccuracy) * 100)}%</strong> ({matchAccuracy === 'strict' ? 'دقيق' : matchAccuracy === 'flexible' ? 'مرن' : 'متوازن'})</span>
                  <span>حساسية الصوت: <strong>{vadSensitivity.toFixed(2)}×</strong></span>
                  <span>أرضية الضوضاء: <strong>{audioSnap.noiseFloor.toFixed(3)}</strong></span>
                  <span>مستوى الصوت: <strong>{Math.round(audioSnap.level * 100)}%</strong></span>
                  <span>دورة ASR: <strong>#{asrTrackerRef.current.epoch}</strong></span>
                  <span>كلمات معلقة: <strong>{asrTrackerRef.current.pendingHistory.length}</strong></span>
                  <span>القارئ: <strong>{reciterSupportsWordSegments(activeReciter.id) ? 'توقيت كلمات' : 'آية كاملة'}</strong></span>
                  <span>صوت الشيخ: <strong>{Math.round(recSettings.sheikhVolume * 100)}%</strong></span>
                  <span>المؤشر/المقبول: <strong>{engine.cursorIndex}/{engine.matchedCount}</strong></span>
                  <span>آخر تلقين: <strong>{autoPromptStateRef.current.lastPromptedIndex}</strong> (×{autoPromptStateRef.current.promptCountForCurrentWord})</span>
                  <span>حالة ASR: <strong>{ASR_LIFECYCLE_LABELS_AR[asrLifecycle]}</strong></span>
                  <span>آخر حدث ASR: <strong>{asrLastEvent}</strong></span>
                  {asrLastErrorCode && <span>خطأ ASR: <strong>{asrLastErrorCode}</strong></span>}
                  <span>نتائج متجاهلة: <strong>{asrDropCount}</strong></span>
                  <span>فصل المراقب للميكروفون: <strong>{releasedMonitorForAsrRef.current ? 'نعم' : 'لا'}</strong></span>
                  <span>جلسة: <strong>#{sessionIdRef.current}</strong></span>
                </div>
              </div>
            )}

            {((recSettings.showLiveTranscript && liveTranscript) || phase === 'active' || !speechSupported) && (
              <div className="mt-6 border-t border-[#DCE3EE] pt-4 dark:border-[#1F3350]">
                {recSettings.showLiveTranscript && (
                  <div className="mb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">الكلام الملتقط لحظيًا (مساعدة فقط):</p>
                      {phase === 'active' && (
                        <span className="text-[11px] text-[#5A6E85] dark:text-[#8398B5]">
                          {ASR_LIFECYCLE_LABELS_AR[asrLifecycle]}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 rounded-lg bg-[#F5F7FB] px-4 py-2.5 text-sm leading-7 dark:bg-[#07111F]">
                      {liveTranscript ||
                        (phase === 'active'
                          ? isConfirmedListening(asrLifecycle)
                            ? 'لم يُلتقط نص بعد — تحدّث بصوت واضح بالقرب من الميكروفون...'
                            : ASR_LIFECYCLE_LABELS_AR[asrLifecycle]
                          : '')}
                    </p>
                  </div>
                )}

                {phase === 'active' && (
                  <form onSubmit={handleManualWordCheck} className="flex flex-wrap items-center gap-2">
                    <label htmlFor="manual-word-check" className="sr-only">اختبار يدوي للكلمة</label>
                    <input
                      id="manual-word-check"
                      type="text"
                      value={manualInput}
                      onChange={(e) => setManualInput(e.target.value)}
                      placeholder="اختبار يدوي للمحرك أو عند غياب دعم الصوت في المتصفح…"
                      className="h-9 flex-1 min-w-[180px] rounded-lg border border-[#C5D0E0] bg-transparent px-3 text-xs dark:border-[#2B4469]"
                    />
                    <button
                      type="submit"
                      className="min-h-[36px] rounded-lg border border-[#12694D] px-4 text-xs font-medium text-[#12694D] cursor-pointer dark:border-[#5CC4A0] dark:text-[#5CC4A0]"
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
            <section className="mt-6 rounded-xl border border-[#12694D]/30 bg-white p-6 dark:border-[#5CC4A0]/30 dark:bg-[#0E1C31]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {isMasteredResult ? (
                    <CheckCircle2 className="h-5 w-5 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="h-5 w-5 text-[#9A6E1B] dark:text-[#E0BC6D]" aria-hidden="true" />
                  )}
                  <h2 className="font-editorial text-2xl font-bold">ملخص جلسة التسميع</h2>
                </div>
                <span
                  className={`text-xs font-semibold ${
                    isMasteredResult ? 'text-[#12694D] dark:text-[#5CC4A0]' : 'text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {isMasteredResult ? 'مؤهل للتسجيل كمتقن (0 أخطاء و0 تلقين)' : 'يحتاج مراجعة قبل اعتباره متقنًا'}
                </span>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-4">
                <div className="rounded-lg bg-[#F5F7FB] p-4 dark:bg-[#07111F]">
                  <p className="text-xs text-[#52667D]">نسبة المطابقة النصية</p>
                  <p className="mt-1 font-editorial text-2xl font-bold tabular-nums">{accuracyPct}%</p>
                </div>
                <div className="rounded-lg bg-[#F5F7FB] p-4 dark:bg-[#07111F]">
                  <p className="text-xs text-[#52667D]">الكلمات المطابقة بالترتيب</p>
                  <p className="mt-1 font-editorial text-2xl font-bold tabular-nums">
                    {engine.matchedCount}/{tokens.length}
                  </p>
                </div>
                <div className="rounded-lg bg-[#F5F7FB] p-4 dark:bg-[#07111F]">
                  <p className="text-xs text-[#52667D]">الأخطاء المسجلة</p>
                  <p className="mt-1 font-editorial text-2xl font-bold tabular-nums">{engine.errors.length}</p>
                </div>
                <div className="rounded-lg bg-[#F5F7FB] p-4 dark:bg-[#07111F]">
                  <p className="text-xs text-[#52667D]">كلمات احتاجت تلقين</p>
                  <p className="mt-1 font-editorial text-2xl font-bold tabular-nums">{promptedWordsCount}</p>
                </div>
              </div>

              {errorBreakdown.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-3 text-xs text-[#3E5168] dark:text-[#B8C7DB]">
                  {errorBreakdown.map(([type, count]) => (
                    <span key={type} className="rounded-lg border border-[#DCE3EE] px-3 py-1.5 tabular-nums dark:border-[#1F3350]">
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
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#12694D] px-5 text-sm font-medium text-white cursor-pointer disabled:opacity-60 dark:bg-[#1B7D5D]"
                >
                  <span>{savingSession ? 'جاري الحفظ...' : 'حفظ التقرير وتحديث المراجعة'}</span>
                </button>
                <button
                  type="button"
                  onClick={resetSession}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#C5D0E0] px-5 text-sm font-medium cursor-pointer dark:border-[#2B4469]"
                >
                  إعادة التسميع
                </button>
              </div>
              {saveFeedback && (
                <p
                  role="status"
                  className={`mt-3 text-xs ${
                    saveFeedback.type === 'ok'
                      ? 'text-[#12694D] dark:text-[#5CC4A0]'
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
            <h2 className="text-base font-semibold text-[#0D1B2E] tabular-nums dark:text-[#F1F5FA]">
              تسجيلاتك الصوتية المحلية على هذا الجهاز فقط ({clips.length})
            </h2>
            {clips.length === 0 ? (
              <p className="mt-2 text-xs text-[#52667D] dark:text-[#94A9C4]">
                لا توجد تسجيلات محلية محفوظة (الحفظ المحلي اختياري ومعطّل افتراضيًا لحماية خصوصيتك).
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {clips.map((clip) => (
                  <div
                    key={clip.id}
                    className="flex flex-col gap-3 rounded-xl border border-[#DCE3EE] bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#1F3350] dark:bg-[#0E1C31]"
                  >
                    <div>
                      <p className="text-sm font-medium">
                        سورة {clip.surahNumber} · الآيات {clip.startAyah}–{clip.endAyah}
                      </p>
                      <p className="text-xs text-[#5A6E85] tabular-nums">
                        {new Date(clip.createdAtIso).toLocaleString('ar-EG')} · {clip.durationSec} ثانية
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <audio
                        ref={(el) => {
                          if (el) clipAudioElsRef.current.set(clip.id, el);
                          else clipAudioElsRef.current.delete(clip.id);
                        }}
                        controls
                        src={clip.url}
                        onPlay={() => {
                          claimActiveAudio('recite_clip');
                          for (const [id, el] of clipAudioElsRef.current.entries()) {
                            if (id !== clip.id) {
                              try {
                                el.pause();
                              } catch {
                                // ignore
                              }
                            }
                          }
                        }}
                        className="h-9 max-w-[240px]"
                      />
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

      <ReciteTutorialModal
        open={showTutorial}
        onClose={(dontShowAgain) => {
          setShowTutorial(false);
          if (dontShowAgain) {
            try {
              window.localStorage.setItem(RECITE_TUTORIAL_KEY, '1');
            } catch {
              // ignore storage errors
            }
          }
        }}
      />
    </div>
  );
}
