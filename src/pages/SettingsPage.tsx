import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  Lock,
  Mic,
  MicOff,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Square,
  UserCheck,
  Volume2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { LiveAudioMonitor, type AudioMonitorSnapshot } from '../lib/audio-monitor';
import { VERIFIED_RECITERS, getReciterByFolder } from '../lib/audio-recitation';
import {
  AudioSegmentPlayer,
  reciterSupportsWordSegments,
  resolveWordSlicePlayback,
} from '../lib/audio-segments';
import {
  ALLOWED_MAX_PROMPTS,
  ALLOWED_SILENCE_WAIT_SECS,
  RECITATION_SETTINGS_EVENT,
  loadRecitationSettings,
  resetRecitationSettings,
  resolveMatchAccuracyConfidence,
  resolveVadSensitivity,
  saveRecitationSettings,
  type MatchAccuracyLevel,
  type MaxPromptsPerWord,
  type MicSensitivityMode,
  type RecitationSettings,
  type RecitationSpeechLang,
  type SilenceWaitSeconds,
} from '../lib/recitation-settings';
import type { CorrectionTriggerMode } from '../lib/smart-recitation-engine';
import type { AppRoute } from '../types/navigation';

interface SettingsPageProps {
  onNavigate: (route: AppRoute) => void;
}

type MicStatus = 'checking' | 'ready' | 'needs_permission' | 'unavailable';

interface SpeechRecognitionCtorLike {
  new (): unknown;
}

function detectSpeechRecognitionSupport(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtorLike;
    webkitSpeechRecognition?: SpeechRecognitionCtorLike;
  };
  return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
}

function formatSavedTime(iso: string): string {
  if (!iso) return '';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return '';
    return dt.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch {
    return '';
  }
}

interface ToggleRowProps {
  id: string;
  title: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  badge?: string;
}

function ToggleRow({ id, title, description, checked, onChange, disabled, badge }: ToggleRowProps) {
  return (
    <div className="flex items-start justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor={id}
            className={`text-sm font-medium ${
              disabled
                ? 'text-[#5A635E] dark:text-[#9BA8A1]'
                : 'cursor-pointer text-[#1E2421] dark:text-[#EDF1EE]'
            }`}
          >
            {title}
          </label>
          {badge && (
            <span className="inline-flex items-center gap-1 rounded-md border border-[#1B5E4A]/30 bg-[#EEF4F1] px-2 py-0.5 text-[11px] font-medium text-[#1B5E4A] dark:border-[#4DA88A]/40 dark:bg-[#192822] dark:text-[#7ED3B6]">
              <Lock className="h-3 w-3" aria-hidden="true" />
              {badge}
            </span>
          )}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-[#5A635E] dark:text-[#9BA8A1]">{description}</p>
      </div>
      <div className="shrink-0 pt-0.5">
        <button
          id={id}
          type="button"
          role="switch"
          aria-checked={checked}
          disabled={disabled}
          onClick={() => {
            if (!disabled) onChange(!checked);
          }}
          className={`relative inline-flex h-6 w-11 items-center rounded-full border transition-colors ${
            disabled
              ? 'cursor-not-allowed border-[#1B5E4A]/40 bg-[#1B5E4A]/70 opacity-80 dark:border-[#4DA88A]/40 dark:bg-[#2F7D63]/70'
              : checked
                ? 'cursor-pointer border-[#1B5E4A] bg-[#1B5E4A] dark:border-[#4DA88A] dark:bg-[#2F7D63]'
                : 'cursor-pointer border-[#CFCAC0] bg-[#E5E2DA] dark:border-[#3A4842] dark:bg-[#26312C]'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
              checked ? '-translate-x-5' : '-translate-x-1'
            }`}
          />
        </button>
      </div>
    </div>
  );
}

export function SettingsPage({ onNavigate }: SettingsPageProps) {
  const { user } = useAuth();
  const userId = user?.uid ?? null;

  const [settings, setSettings] = useState<RecitationSettings>(() => loadRecitationSettings(userId));
  const [savedFeedback, setSavedFeedback] = useState<string>('');
  const [confirmReset, setConfirmReset] = useState<boolean>(false);

  // Sheikh volume preview state
  const previewPlayerRef = useRef<AudioSegmentPlayer>(new AudioSegmentPlayer());
  const [previewPlaying, setPreviewPlaying] = useState<boolean>(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  // Microphone honest status & live test state
  const [micStatus, setMicStatus] = useState<MicStatus>('checking');
  const [micStatusNote, setMicStatusNote] = useState<string>('');
  const [permissionApiSupported, setPermissionApiSupported] = useState<boolean>(true);
  const [micTesting, setMicTesting] = useState<boolean>(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [micSnapshot, setMicSnapshot] = useState<AudioMonitorSnapshot | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micMonitorRef = useRef<LiveAudioMonitor>(new LiveAudioMonitor());

  const speechSupported = useMemo(() => detectSpeechRecognitionSupport(), []);
  const selectedReciter = useMemo(
    () => getReciterByFolder(settings.defaultReciterFolder) ?? VERIFIED_RECITERS[3],
    [settings.defaultReciterFolder],
  );
  const confidencePct = Math.round(resolveMatchAccuracyConfidence(settings.matchAccuracy) * 100);

  // Sync settings when active user switches or another screen updates them
  useEffect(() => {
    setSettings(loadRecitationSettings(userId));
    setConfirmReset(false);
  }, [userId]);

  useEffect(() => {
    const onSettingsChanged = (ev: Event) => {
      const detail = (ev as CustomEvent<{ userId?: string; settings?: RecitationSettings }>).detail;
      const eventUid = detail?.userId ?? 'guest';
      const currentUid = userId ?? 'guest';
      if (eventUid === currentUid && detail?.settings) {
        setSettings(detail.settings);
      }
    };
    window.addEventListener(RECITATION_SETTINGS_EVENT, onSettingsChanged);
    return () => window.removeEventListener(RECITATION_SETTINGS_EVENT, onSettingsChanged);
  }, [userId]);

  const stopMicTest = useCallback(() => {
    micMonitorRef.current.stop();
    if (micStreamRef.current) {
      for (const track of micStreamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      micStreamRef.current = null;
    }
    setMicTesting(false);
    setMicSnapshot(null);
  }, []);

  const stopAudioPreview = useCallback(() => {
    previewPlayerRef.current.stop();
    setPreviewPlaying(false);
  }, []);

  // Cleanup active streams/audio on unmount
  useEffect(() => {
    const player = previewPlayerRef.current;
    return () => {
      player.stop();
      stopMicTest();
    };
  }, [stopMicTest]);

  // Honest initial microphone capability & permission check (never claims "جاهز" without proof)
  useEffect(() => {
    let cancelled = false;
    let permStatus: PermissionStatus | null = null;

    const checkMicCapability = async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        if (!cancelled) {
          setMicStatus('unavailable');
          setMicStatusNote('هذا المتصفح أو الرابط غير الآمن لا يتيح الوصول إلى الميكروفون (getUserMedia).');
          setPermissionApiSupported(false);
        }
        return;
      }

      if (!navigator.permissions?.query) {
        if (!cancelled) {
          setPermissionApiSupported(false);
          setMicStatus('needs_permission');
          setMicStatusNote('المتصفح لا يوفر فحصًا مسبقًا لحالة الإذن؛ اضغط «اختبار الميكروفون» للتحقق الفعلي.');
        }
        return;
      }

      try {
        permStatus = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        if (cancelled) return;
        const applyState = (state: PermissionState) => {
          if (cancelled) return;
          if (state === 'granted') {
            setMicStatus('ready');
            setMicStatusNote('تم منح إذن الميكروفون مسبقًا. يمكنك بدء الاختبار المباشر للتأكد من مستوى الصوت.');
          } else if (state === 'denied') {
            setMicStatus('unavailable');
            setMicStatusNote('إذن الميكروفون مرفوض في إعدادات المتصفح. اتبع خطوات التفعيل أدناه.');
          } else {
            setMicStatus('needs_permission');
            setMicStatusNote('لم يُمنح الإذن بعد. عند الضغط على «اختبار الميكروفون» سيطلب المتصفح الإذن.');
          }
        };
        applyState(permStatus.state);
        permStatus.onchange = () => {
          if (permStatus) applyState(permStatus.state);
        };
      } catch {
        if (!cancelled) {
          setPermissionApiSupported(false);
          setMicStatus('needs_permission');
          setMicStatusNote('تعذر قراءة حالة الإذن مسبقًا؛ اضغط «اختبار الميكروفون» للتحقق الفعلي.');
        }
      }
    };

    void checkMicCapability();
    return () => {
      cancelled = true;
      if (permStatus) permStatus.onchange = null;
    };
  }, []);

  const updateSetting = useCallback(
    (patch: Partial<RecitationSettings>) => {
      const next = saveRecitationSettings(userId, patch);
      setSettings(next);
      setConfirmReset(false);
      setSavedFeedback(`تم الحفظ تلقائيًا (${formatSavedTime(next.updatedAtIso) || 'الآن'})`);
    },
    [userId],
  );

  // Keep live monitor sensitivity synchronized while test is running
  useEffect(() => {
    if (micTesting) {
      micMonitorRef.current.updateOptions({
        sensitivity: resolveVadSensitivity(settings.micSensitivityMode),
      });
    }
  }, [micTesting, settings.micSensitivityMode]);

  const handleToggleMicTest = useCallback(async () => {
    if (micTesting) {
      stopMicTest();
      return;
    }

    setMicError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicStatus('unavailable');
      setMicError('واجهة الميكروفون غير متاحة في هذا المتصفح.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      micStreamRef.current = stream;
      setMicStatus('ready');
      setMicStatusNote('تم التحقق من الإذن وتدفق الصوت بنجاح. تحدّث بصوتك الطبيعي لمراقبة المؤشر.');
      setMicTesting(true);
      micMonitorRef.current.start(
        stream,
        (snap) => {
          setMicSnapshot(snap);
        },
        {
          sensitivity: resolveVadSensitivity(settings.micSensitivityMode),
          onMicDisconnected: () => {
            setMicStatus('unavailable');
            setMicError('انقطع اتصال الميكروفون أثناء الاختبار.');
            stopMicTest();
          },
        },
      );
    } catch (err) {
      stopMicTest();
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setMicStatus('unavailable');
        setMicError('تم رفض إذن الميكروفون. فعّل الإذن من إعدادات الموقع في المتصفح ثم أعد المحاولة.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setMicStatus('unavailable');
        setMicError('لم يتم العثور على ميكروفون متصل بهذا الجهاز.');
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setMicStatus('unavailable');
        setMicError('الميكروفون قيد الاستخدام من تطبيق آخر. أغلق التطبيقات المنافسة ثم حاول مجددًا.');
      } else {
        setMicStatus('needs_permission');
        setMicError('تعذر تشغيل الميكروفون في هذه المحاولة. تأكد من الإذن والاتصال الآمن (HTTPS).');
      }
    }
  }, [micTesting, settings.micSensitivityMode, stopMicTest]);

  const handleToggleSheikhPreview = useCallback(async () => {
    if (previewPlaying) {
      stopAudioPreview();
      return;
    }
    setPreviewError(null);
    setPreviewPlaying(true);
    try {
      const plan = await resolveWordSlicePlayback({
        reciterId: selectedReciter.id,
        reciterFolder: selectedReciter.folder,
        surahNumber: 1,
        ayahNumber: 1,
        wordStartIndex: 0,
        wordEndIndex: 3,
      });
      previewPlayerRef.current.play(
        plan,
        {
          onEnd: () => setPreviewPlaying(false),
          onError: (msg) => {
            setPreviewPlaying(false);
            setPreviewError(msg || 'تعذر تشغيل مقطع التجربة حاليًا.');
          },
        },
        { volume: settings.sheikhVolume },
      );
    } catch {
      setPreviewPlaying(false);
      setPreviewError('تعذر تحميل مقطع التجربة. تحقق من الاتصال بالإنترنت.');
    }
  }, [previewPlaying, selectedReciter, settings.sheikhVolume, stopAudioPreview]);

  const handleResetDefaults = useCallback(() => {
    const next = resetRecitationSettings(userId);
    setSettings(next);
    setConfirmReset(false);
    setSavedFeedback(`تمت استعادة الإعدادات الافتراضية (${formatSavedTime(next.updatedAtIso) || 'الآن'})`);
  }, [userId]);

  const micStatusBadge =
    micStatus === 'ready'
      ? {
          label: 'جاهز',
          cls: 'border-[#1B5E4A]/35 bg-[#EEF4F1] text-[#1B5E4A] dark:border-[#4DA88A]/45 dark:bg-[#192822] dark:text-[#7ED3B6]',
        }
      : micStatus === 'needs_permission'
        ? {
            label: 'يحتاج إذنًا',
            cls: 'border-[#9C7A3C]/40 bg-[#FAF5E9] text-[#7A5E29] dark:border-[#C5A059]/45 dark:bg-[#2A2316] dark:text-[#E5C989]',
          }
        : micStatus === 'unavailable'
          ? {
              label: 'غير متاح',
              cls: 'border-[#B42318]/35 bg-[#FEF3F2] text-[#912018] dark:border-[#F97066]/40 dark:bg-[#2D1816] dark:text-[#FDA29B]',
            }
          : {
              label: 'جارٍ الفحص...',
              cls: 'border-[#E5E2DA] bg-[#F7F6F2] text-[#5A635E] dark:border-[#28332F] dark:bg-[#141A18] dark:text-[#9BA8A1]',
            };

  const levelPct = micSnapshot ? Math.round(micSnapshot.level * 100) : 0;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {/* Page header */}
      <div className="flex flex-col gap-4 border-b border-[#E5E2DA] pb-6 sm:flex-row sm:items-end sm:justify-between dark:border-[#28332F]">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#1B5E4A] dark:text-[#7ED3B6]">
            <Sliders className="h-4 w-4" aria-hidden="true" />
            <span>إعدادات التسميع الذكي المباشر</span>
          </div>
          <h1 className="font-editorial mt-2 text-2xl font-semibold text-[#1E2421] sm:text-3xl dark:text-[#EDF1EE]">
            الإعدادات
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5A635E] dark:text-[#9BA8A1]">
            تحكم مباشر في محرك التسميع الذكي وصوت الشيخ والميكروفون وطريقة عرض الكلمات. تُطبَّق كل
            التعديلات فورًا وتُحفظ بشكل معزول لحسابك الحالي.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('recite')}
          className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[#1B5E4A] px-4 text-sm font-medium text-white cursor-pointer transition-colors hover:bg-[#144838] dark:bg-[#2F7D63] dark:hover:bg-[#266852]"
        >
          <span>العودة إلى التسميع</span>
          <ArrowRight className="h-4 w-4 rotate-180" aria-hidden="true" />
        </button>
      </div>

      {/* Auto-save feedback / active scope strip */}
      <div className="mt-5 flex flex-col gap-2 rounded-xl border border-[#E5E2DA] bg-[#FFFFFF] px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between dark:border-[#28332F] dark:bg-[#18201D]">
        <div className="flex items-center gap-2 text-[#4C5550] dark:text-[#CBD4CE]">
          <UserCheck className="h-4 w-4 shrink-0 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
          <span>
            نطاق الحفظ الحالي:{' '}
            <strong className="text-[#1E2421] dark:text-[#EDF1EE]">
              {user ? user.displayName || user.email || 'حساب مسجّل' : 'وضع الزائر (محلي)'}
            </strong>
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[#1B5E4A] dark:text-[#7ED3B6]" aria-live="polite">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {savedFeedback ||
              (settings.updatedAtIso
                ? `آخر حفظ: ${formatSavedTime(settings.updatedAtIso)}`
                : 'الإعدادات الافتراضية مفعلة — يُحفظ كل تعديل تلقائيًا')}
          </span>
        </div>
      </div>

      <div className="mt-6 space-y-6">
        {/* Section 1: إعدادات التسميع */}
        <section
          aria-labelledby="settings-recitation-heading"
          className="rounded-2xl border border-[#E5E2DA] bg-[#FFFFFF] p-5 sm:p-6 dark:border-[#28332F] dark:bg-[#18201D]"
        >
          <div className="mb-5 flex items-center gap-2.5 border-b border-[#ECEAE3] pb-3.5 dark:border-[#25302C]">
            <Sliders className="h-4.5 w-4.5 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
            <h2
              id="settings-recitation-heading"
              className="text-base font-semibold text-[#1E2421] dark:text-[#EDF1EE]"
            >
              1. إعدادات التسميع
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            {/* Speech language */}
            <div>
              <label
                htmlFor="set-speech-lang"
                className="block text-sm font-medium text-[#1E2421] dark:text-[#EDF1EE]"
              >
                لغة التعرف على الصوت
              </label>
              <select
                id="set-speech-lang"
                value={settings.speechLang}
                onChange={(e) => updateSetting({ speechLang: e.target.value as RecitationSpeechLang })}
                className="mt-1.5 min-h-[42px] w-full rounded-lg border border-[#D4CFC3] bg-[#FAF9F6] px-3 text-sm text-[#1E2421] dark:border-[#2E3B36] dark:bg-[#131917] dark:text-[#EDF1EE]"
              >
                <option value="ar-SA">العربية السعودية (ar-SA) — الافتراضي للفصحى</option>
                <option value="ar-EG">العربية المصرية (ar-EG)</option>
                <option value="ar-AE">العربية الإماراتية (ar-AE)</option>
              </select>
              <p className="mt-1.5 text-xs text-[#5A635E] dark:text-[#9BA8A1]">
                تُمرَّر مباشرةً لمحرك التعرف الصوتي في المتصفح (Web Speech API).
              </p>
            </div>

            {/* Match accuracy */}
            <div>
              <label
                htmlFor="set-match-accuracy"
                className="block text-sm font-medium text-[#1E2421] dark:text-[#EDF1EE]"
              >
                دقة المطابقة (عتبة الثقة:{' '}
                <span className="tabular-nums text-[#1B5E4A] dark:text-[#7ED3B6]">{confidencePct}%</span>)
              </label>
              <select
                id="set-match-accuracy"
                value={settings.matchAccuracy}
                onChange={(e) => updateSetting({ matchAccuracy: e.target.value as MatchAccuracyLevel })}
                className="mt-1.5 min-h-[42px] w-full rounded-lg border border-[#D4CFC3] bg-[#FAF9F6] px-3 text-sm text-[#1E2421] dark:border-[#2E3B36] dark:bg-[#131917] dark:text-[#EDF1EE]"
              >
                <option value="balanced">متوازن (55%) — الافتراضي</option>
                <option value="strict">دقيق (68%) — لتقليل الأخطاء الوهمية</option>
                <option value="flexible">مرن (45%) — للبيئات الهادئة والميكروفونات البسيطة</option>
              </select>
              <p className="mt-1.5 text-xs text-[#5A635E] dark:text-[#9BA8A1]">
                الوضع المرن يخفض عتبة ثقة المتصفح فقط؛ تبقى مطابقة الكلمة القرآنية صارمة ولا تُقبل كلمة خاطئة أبدًا.
              </p>
            </div>

            {/* Mic sensitivity */}
            <div>
              <label
                htmlFor="set-mic-sensitivity"
                className="block text-sm font-medium text-[#1E2421] dark:text-[#EDF1EE]"
              >
                حساسية الميكروفون
              </label>
              <select
                id="set-mic-sensitivity"
                value={settings.micSensitivityMode}
                onChange={(e) => updateSetting({ micSensitivityMode: e.target.value as MicSensitivityMode })}
                className="mt-1.5 min-h-[42px] w-full rounded-lg border border-[#D4CFC3] bg-[#FAF9F6] px-3 text-sm text-[#1E2421] dark:border-[#2E3B36] dark:bg-[#131917] dark:text-[#EDF1EE]"
              >
                <option value="auto">تلقائي (auto) — الافتراضي</option>
                <option value="high">مرتفعة (التقاط الصوت المنخفض)</option>
                <option value="medium">متوسطة</option>
                <option value="low">منخفضة (تصفية الضوضاء المحيطة)</option>
              </select>
              <p className="mt-1.5 text-xs text-[#5A635E] dark:text-[#9BA8A1]">
                تضبط معامل كشف الصوت (×{resolveVadSensitivity(settings.micSensitivityMode)}) داخل مراقب الميكروفون المحلي.
              </p>
            </div>

            {/* Silence wait */}
            <div>
              <span className="block text-sm font-medium text-[#1E2421] dark:text-[#EDF1EE]">
                مدة الانتظار قبل التلقين (ثوانٍ)
              </span>
              <div className="mt-1.5 grid grid-cols-4 gap-2" role="group" aria-label="مدة الانتظار قبل التلقين">
                {ALLOWED_SILENCE_WAIT_SECS.map((sec) => {
                  const active = settings.silenceWaitSec === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => updateSetting({ silenceWaitSec: sec as SilenceWaitSeconds })}
                      className={`min-h-[42px] rounded-lg border text-sm font-medium tabular-nums cursor-pointer transition-colors ${
                        active
                          ? 'border-[#1B5E4A] bg-[#EEF4F1] text-[#1B5E4A] dark:border-[#4DA88A] dark:bg-[#192822] dark:text-[#7ED3B6]'
                          : 'border-[#D4CFC3] bg-[#FAF9F6] text-[#4C5550] hover:bg-[#F0EEE8] dark:border-[#2E3B36] dark:bg-[#131917] dark:text-[#CBD4CE] dark:hover:bg-[#1E2724]'
                      }`}
                    >
                      {sec} ث
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-xs text-[#5A635E] dark:text-[#9BA8A1]">
                المهلة التي ينتظرها المحرك أثناء السكوت قبل تدخل الشيخ بالتلقين.
              </p>
            </div>

            {/* Max auto prompts */}
            <div>
              <span className="block text-sm font-medium text-[#1E2421] dark:text-[#EDF1EE]">
                أقصى عدد تلقينات تلقائية لكل كلمة
              </span>
              <div className="mt-1.5 grid grid-cols-3 gap-2" role="group" aria-label="أقصى عدد تلقينات تلقائية">
                {ALLOWED_MAX_PROMPTS.map((cnt) => {
                  const active = settings.maxAutoPromptsPerWord === cnt;
                  return (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => updateSetting({ maxAutoPromptsPerWord: cnt as MaxPromptsPerWord })}
                      className={`min-h-[42px] rounded-lg border text-sm font-medium tabular-nums cursor-pointer transition-colors ${
                        active
                          ? 'border-[#1B5E4A] bg-[#EEF4F1] text-[#1B5E4A] dark:border-[#4DA88A] dark:bg-[#192822] dark:text-[#7ED3B6]'
                          : 'border-[#D4CFC3] bg-[#FAF9F6] text-[#4C5550] hover:bg-[#F0EEE8] dark:border-[#2E3B36] dark:bg-[#131917] dark:text-[#CBD4CE] dark:hover:bg-[#1E2724]'
                      }`}
                    >
                      {cnt === 1 ? 'مرة واحدة' : cnt === 2 ? 'مرتان' : '3 مرات'}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-xs text-[#5A635E] dark:text-[#9BA8A1]">
                يتوقف التلقين التلقائي بعد هذا الحد وتظل الكلمة بانتظار قراءتك.
              </p>
            </div>

            {/* Correction trigger mode */}
            <div>
              <label
                htmlFor="set-correction-mode"
                className="block text-sm font-medium text-[#1E2421] dark:text-[#EDF1EE]"
              >
                وضع التصحيح عند الخطأ
              </label>
              <select
                id="set-correction-mode"
                value={settings.correctionTriggerMode}
                onChange={(e) =>
                  updateSetting({ correctionTriggerMode: e.target.value as CorrectionTriggerMode })
                }
                className="mt-1.5 min-h-[42px] w-full rounded-lg border border-[#D4CFC3] bg-[#FAF9F6] px-3 text-sm text-[#1E2421] dark:border-[#2E3B36] dark:bg-[#131917] dark:text-[#EDF1EE]"
              >
                <option value="immediate">فوري (من أول خطأ مؤكد) — الافتراضي</option>
                <option value="after_n">بعد عدد محدد من المحاولات</option>
                <option value="manual_only">يدوي فقط (عند الضغط على زر الشيخ)</option>
              </select>
              {settings.correctionTriggerMode === 'after_n' && (
                <div className="mt-2.5 flex items-center justify-between rounded-lg border border-[#E5E2DA] bg-[#FAF9F6] px-3 py-2 dark:border-[#28332F] dark:bg-[#131917]">
                  <span className="text-xs text-[#4C5550] dark:text-[#CBD4CE]">
                    التصحيح بعد المحاولة رقم:
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="تقليل عدد المحاولات"
                      onClick={() =>
                        updateSetting({ correctAfterAttempt: Math.max(1, settings.correctAfterAttempt - 1) })
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-md border border-[#D4CFC3] bg-white text-sm font-medium cursor-pointer dark:border-[#2E3B36] dark:bg-[#18201D]"
                    >
                      -
                    </button>
                    <span className="w-6 text-center text-sm font-semibold tabular-nums">
                      {settings.correctAfterAttempt}
                    </span>
                    <button
                      type="button"
                      aria-label="زيادة عدد المحاولات"
                      onClick={() =>
                        updateSetting({ correctAfterAttempt: Math.min(5, settings.correctAfterAttempt + 1) })
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-md border border-[#D4CFC3] bg-white text-sm font-medium cursor-pointer dark:border-[#2E3B36] dark:bg-[#18201D]"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Locked strict no-skip toggle */}
          <div className="mt-5 border-t border-[#ECEAE3] pt-4 dark:border-[#25302C]">
            <ToggleRow
              id="set-prevent-word-skip"
              title="منع تخطي الكلمات"
              description="لا يُسمح للمحرك بتجاوز أي كلمة قرآنية أو تقديم المؤشر عند انتهاء صوت الشيخ قبل نطق الكلمة الصحيحة من المستخدم."
              checked={true}
              disabled={true}
              badge="مقفل دائمًا لحماية النص القرآني"
              onChange={() => {}}
            />
          </div>
        </section>

        {/* Section 2: إعدادات صوت الشيخ */}
        <section
          aria-labelledby="settings-sheikh-heading"
          className="rounded-2xl border border-[#E5E2DA] bg-[#FFFFFF] p-5 sm:p-6 dark:border-[#28332F] dark:bg-[#18201D]"
        >
          <div className="mb-5 flex items-center gap-2.5 border-b border-[#ECEAE3] pb-3.5 dark:border-[#25302C]">
            <Volume2 className="h-4.5 w-4.5 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
            <h2
              id="settings-sheikh-heading"
              className="text-base font-semibold text-[#1E2421] dark:text-[#EDF1EE]"
            >
              2. إعدادات صوت الشيخ
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="set-default-reciter"
                className="block text-sm font-medium text-[#1E2421] dark:text-[#EDF1EE]"
              >
                القارئ الافتراضي للتسميع
              </label>
              <select
                id="set-default-reciter"
                value={settings.defaultReciterFolder}
                onChange={(e) => updateSetting({ defaultReciterFolder: e.target.value })}
                className="mt-1.5 min-h-[42px] w-full rounded-lg border border-[#D4CFC3] bg-[#FAF9F6] px-3 text-sm text-[#1E2421] dark:border-[#2E3B36] dark:bg-[#131917] dark:text-[#EDF1EE]"
              >
                {VERIFIED_RECITERS.map((r) => (
                  <option key={r.id} value={r.folder}>
                    {r.nameAr} — {reciterSupportsWordSegments(r.id) ? 'توقيت كلمات دقيق' : 'تلاوة آية كاملة'}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-[#5A635E] dark:text-[#9BA8A1]">
                {reciterSupportsWordSegments(selectedReciter.id)
                  ? 'يدعم هذا القارئ تشغيل الكلمة أو المقطع بدقة عبر توقيتات QDC.'
                  : 'هذا القارئ يستخدم تشغيل الآية كاملة كبديل موثق عند التصحيح والتلقين.'}
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="set-sheikh-volume"
                  className="text-sm font-medium text-[#1E2421] dark:text-[#EDF1EE]"
                >
                  مستوى صوت الشيخ
                </label>
                <span className="text-sm font-semibold tabular-nums text-[#1B5E4A] dark:text-[#7ED3B6]">
                  {Math.round(settings.sheikhVolume * 100)}%
                </span>
              </div>
              <input
                id="set-sheikh-volume"
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={settings.sheikhVolume}
                onChange={(e) => updateSetting({ sheikhVolume: Number(e.target.value) })}
                className="mt-3 w-full cursor-pointer accent-[#1B5E4A]"
              />
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleToggleSheikhPreview()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#1B5E4A]/35 bg-[#EEF4F1] px-3 text-xs font-medium text-[#1B5E4A] cursor-pointer hover:bg-[#DFEBE5] dark:border-[#4DA88A]/45 dark:bg-[#192822] dark:text-[#7ED3B6] dark:hover:bg-[#21352D]"
                >
                  {previewPlaying ? (
                    <>
                      <Square className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>إيقاف التجربة</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>تجربة الصوت</span>
                    </>
                  )}
                </button>
                <span className="text-[11px] text-[#5A635E] dark:text-[#9BA8A1]">
                  تشغيل البسملة بمستوى الصوت المحدد.
                </span>
              </div>
              {previewError && (
                <p className="mt-2 text-xs text-[#912018] dark:text-[#FDA29B]">{previewError}</p>
              )}
            </div>
          </div>

          <div className="mt-5 divide-y divide-[#ECEAE3] border-t border-[#ECEAE3] pt-2 dark:divide-[#25302C] dark:border-[#25302C]">
            <ToggleRow
              id="set-play-correction-audio"
              title="تشغيل صوت الشيخ عند التصحيح"
              description="تفعيل النطق الصوتي للتصحيح التلقائي عند خطأ مؤكد. عند الإيقاف يظهر التنبيه النصي فقط دون مقاطعة صوتية."
              checked={settings.playCorrectionAudio}
              onChange={(checked) => updateSetting({ playCorrectionAudio: checked })}
            />
            <ToggleRow
              id="set-pause-asr-during-sheikh"
              title="إيقاف التعرف الصوتي أثناء كلام الشيخ (موصى به)"
              description="يوقف جلسة الميكروفون مؤقتًا لحظة نطق الشيخ لمنع التداخل. حتى عند الإيقاف، تُهمَل نتائج الصدى القادمة أثناء تشغيل صوت الشيخ."
              checked={settings.pauseAsrDuringSheikh}
              onChange={(checked) => updateSetting({ pauseAsrDuringSheikh: checked })}
            />
            <ToggleRow
              id="set-auto-resume-asr"
              title="استئناف التعرف الصوتي تلقائيًا بعد انتهاء الشيخ"
              description="يعيد تشغيل الاستماع تلقائيًا بعد فترة تهدئة الصدى فور انتهاء صوت الشيخ."
              checked={settings.autoResumeAsrAfterSheikh}
              onChange={(checked) => updateSetting({ autoResumeAsrAfterSheikh: checked })}
            />
            <ToggleRow
              id="set-guard-sheikh-echo"
              title="حماية من صدى صوت الشيخ"
              description="يمنع تشغيل تصحيح تلقائي متداخل إذا كان الميكروفون قد التقط صوتًا حديثًا أو لم تنتهِ مهلة تهدئة الصدى."
              checked={settings.guardAgainstSheikhEcho}
              onChange={(checked) => updateSetting({ guardAgainstSheikhEcho: checked })}
            />
          </div>
        </section>

        {/* Section 3: إعدادات الميكروفون */}
        <section
          aria-labelledby="settings-mic-heading"
          className="rounded-2xl border border-[#E5E2DA] bg-[#FFFFFF] p-5 sm:p-6 dark:border-[#28332F] dark:bg-[#18201D]"
        >
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEAE3] pb-3.5 dark:border-[#25302C]">
            <div className="flex items-center gap-2.5">
              <Mic className="h-4.5 w-4.5 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
              <h2
                id="settings-mic-heading"
                className="text-base font-semibold text-[#1E2421] dark:text-[#EDF1EE]"
              >
                3. إعدادات الميكروفون والتوافق
              </h2>
            </div>
            <span
              className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-medium ${micStatusBadge.cls}`}
            >
              {micStatusBadge.label}
            </span>
          </div>

          <p className="text-xs leading-relaxed text-[#5A635E] dark:text-[#9BA8A1]">{micStatusNote}</p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleToggleMicTest()}
              className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium cursor-pointer transition-colors ${
                micTesting
                  ? 'border border-[#B42318]/40 bg-[#FEF3F2] text-[#912018] hover:bg-[#FEE4E2] dark:border-[#F97066]/45 dark:bg-[#2D1816] dark:text-[#FDA29B]'
                  : 'bg-[#1B5E4A] text-white hover:bg-[#144838] dark:bg-[#2F7D63] dark:hover:bg-[#266852]'
              }`}
            >
              {micTesting ? (
                <>
                  <MicOff className="h-4 w-4" aria-hidden="true" />
                  <span>إيقاف الاختبار</span>
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" aria-hidden="true" />
                  <span>اختبار الميكروفون</span>
                </>
              )}
            </button>

            <span className="text-xs text-[#5A635E] dark:text-[#9BA8A1]">
              دعم التعرف الصوتي (SpeechRecognition):{' '}
              <strong
                className={
                  speechSupported
                    ? 'text-[#1B5E4A] dark:text-[#7ED3B6]'
                    : 'text-[#912018] dark:text-[#FDA29B]'
                }
              >
                {speechSupported ? 'مدعوم في هذا المتصفح' : 'غير مدعوم في هذا المتصفح'}
              </strong>
            </span>
          </div>

          {!speechSupported && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#9C7A3C]/35 bg-[#FAF5E9] p-3.5 text-xs leading-relaxed text-[#6E5422] dark:border-[#C5A059]/40 dark:bg-[#2A2316] dark:text-[#E5C989]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>
                هذا المتصفح لا يدعم واجهة Web Speech Recognition اللازمة للتسميع الذكي المباشر. يُنصح
                باستخدام Google Chrome على أندرويد أو سطح المكتب (أو Microsoft Edge على سطح المكتب).
              </p>
            </div>
          )}

          {micError && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#B42318]/35 bg-[#FEF3F2] p-3.5 text-xs leading-relaxed text-[#912018] dark:border-[#F97066]/40 dark:bg-[#2D1816] dark:text-[#FDA29B]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>{micError}</p>
            </div>
          )}

          {micTesting && (
            <div className="mt-4 rounded-xl border border-[#E5E2DA] bg-[#FAF9F6] p-4 dark:border-[#28332F] dark:bg-[#131917]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#1E2421] dark:text-[#EDF1EE]">
                  مؤشر مستوى الصوت المباشر
                </span>
                <span className="tabular-nums text-[#5A635E] dark:text-[#9BA8A1]">
                  {levelPct}%
                  {micSnapshot?.isSpeaking ? ' · يُرصد صوت الآن' : ' · صمت'}
                </span>
              </div>
              <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-[#E5E2DA] dark:bg-[#28332F]">
                <div
                  className={`h-full rounded-full transition-all duration-100 ${
                    micSnapshot?.isClipping
                      ? 'bg-[#B42318] dark:bg-[#F97066]'
                      : micSnapshot?.isSpeaking
                        ? 'bg-[#1B5E4A] dark:bg-[#4DA88A]'
                        : 'bg-[#9C7A3C] dark:bg-[#C5A059]'
                  }`}
                  style={{ width: `${Math.max(2, levelPct)}%` }}
                />
              </div>
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5A635E] dark:text-[#9BA8A1]">
                <span>
                  جودة الإشارة:{' '}
                  <strong>
                    {micSnapshot?.quality === 'good'
                      ? 'جيدة'
                      : micSnapshot?.quality === 'fair'
                        ? 'مقبولة'
                        : 'منخفضة'}
                  </strong>
                </span>
                {micSnapshot?.isClipping && (
                  <span className="font-medium text-[#912018] dark:text-[#FDA29B]">
                    الصوت مرتفع جدًا — أبعد الميكروفون قليلًا
                  </span>
                )}
              </div>
            </div>
          )}

          {!permissionApiSupported && (
            <p className="mt-3 text-[11px] text-[#6B746F] dark:text-[#86948C]">
              ملاحظة تقنية: هذا المتصفح لا يتيح الاستعلام المسبق عن حالة الإذن عبر Permissions API، لذا لا
              يُؤكد التطبيق الجاهزية إلا بعد تشغيل «اختبار الميكروفون» بنجاح.
            </p>
          )}

          <div className="mt-4 rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-4 dark:border-[#25302C] dark:bg-[#131917]">
            <h3 className="text-xs font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
              خطوات منح إذن الميكروفون إذا كان مرفوضًا
            </h3>
            <ol className="mt-2 list-decimal space-y-1.5 pr-4 text-xs leading-relaxed text-[#5A635E] dark:text-[#9BA8A1]">
              <li>في Chrome على أندرويد: اضغط أيقونة القفل أو الإعدادات بجانب عنوان الموقع ← الأذونات ← الميكروفون ← سماح.</li>
              <li>على الكمبيوتر (Chrome / Edge): اضغط الأيقونة بيسار شريط العنوان ← الميكروفون ← سماح، ثم أعد تحميل الصفحة.</li>
              <li>في Safari على iOS: الإعدادات ← Safari ← الميكروفون ← سماح أو اسأل، مع مراعاة أن بعض إصدارات Safari تحدّ من التعرف الصوتي المستمر.</li>
            </ol>
          </div>
        </section>

        {/* Section 4: إعدادات عرض التسميع */}
        <section
          aria-labelledby="settings-display-heading"
          className="rounded-2xl border border-[#E5E2DA] bg-[#FFFFFF] p-5 sm:p-6 dark:border-[#28332F] dark:bg-[#18201D]"
        >
          <div className="mb-4 flex items-center gap-2.5 border-b border-[#ECEAE3] pb-3.5 dark:border-[#25302C]">
            <Eye className="h-4.5 w-4.5 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
            <h2
              id="settings-display-heading"
              className="text-base font-semibold text-[#1E2421] dark:text-[#EDF1EE]"
            >
              4. إعدادات عرض التسميع
            </h2>
          </div>

          <div className="divide-y divide-[#ECEAE3] dark:divide-[#25302C]">
            <ToggleRow
              id="set-show-live-transcript"
              title="إظهار النص الحي لما يلتقطه الميكروفون"
              description="يعرض مربع النص المباشر أسفل التسميع لمراجعة الكلمات التي التقطها المتصفح لحظيًا."
              checked={settings.showLiveTranscript}
              onChange={(checked) => updateSetting({ showLiveTranscript: checked })}
            />
            <ToggleRow
              id="set-highlight-correct"
              title="تلوين الكلمات الصحيحة"
              description="تمييز الكلمات التي تمت قراءتها بشكل صحيح باللون الأخضر الزمردي."
              checked={settings.highlightCorrectWords}
              onChange={(checked) => updateSetting({ highlightCorrectWords: checked })}
            />
            <ToggleRow
              id="set-highlight-errors"
              title="تلوين الأخطاء"
              description="إبراز الكلمات التي سُجلت عليها أخطاء قراءة للمساعدة في مراجعتها."
              checked={settings.highlightErrors}
              onChange={(checked) => updateSetting({ highlightErrors: checked })}
            />
            <ToggleRow
              id="set-highlight-prompted"
              title="تلوين الكلمات الملقَّنة من الشيخ"
              description="تمييز الكلمات التي لقّنها الشيخ أثناء السكوت بلون ذهبي خفيف."
              checked={settings.highlightPromptedWords}
              onChange={(checked) => updateSetting({ highlightPromptedWords: checked })}
            />
            <ToggleRow
              id="set-show-current-indicator"
              title="إظهار مؤشر الكلمة الحالية"
              description="إطار واضح حول الكلمة المطلوبة الآن لتوجيه العين أثناء القراءة."
              checked={settings.showCurrentWordIndicator}
              onChange={(checked) => updateSetting({ showCurrentWordIndicator: checked })}
            />
            <ToggleRow
              id="set-show-diagnostics"
              title="إظهار شريط التشخيص المتقدم"
              description="يعرض عتبة الدقة الحالية وبعض قيم المتابعة داخل صفحة التسميع عند الحاجة (معطل افتراضيًا)."
              checked={settings.showDiagnostics}
              onChange={(checked) => updateSetting({ showDiagnostics: checked })}
            />
          </div>
        </section>

        {/* Section 5: إعدادات عامة */}
        <section
          aria-labelledby="settings-general-heading"
          className="rounded-2xl border border-[#E5E2DA] bg-[#FFFFFF] p-5 sm:p-6 dark:border-[#28332F] dark:bg-[#18201D]"
        >
          <div className="mb-4 flex items-center gap-2.5 border-b border-[#ECEAE3] pb-3.5 dark:border-[#25302C]">
            <ShieldCheck className="h-4.5 w-4.5 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
            <h2
              id="settings-general-heading"
              className="text-base font-semibold text-[#1E2421] dark:text-[#EDF1EE]"
            >
              5. إعدادات عامة وخصوصية الحفظ
            </h2>
          </div>

          <p className="text-xs leading-relaxed text-[#5A635E] dark:text-[#9BA8A1]">
            تُحفظ إعدادات التسميع تلقائيًا على هذا الجهاز مع عزل كامل لكل مستخدم (الحساب المسجّل مقابل وضع
            الزائر). استعادة الإعدادات الافتراضية <strong>لا تحذف</strong> تقدّم الحفظ ولا جلسات التسميع
            ولا التسجيلات المحلية ولا أي بيانات في حسابك.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#D4CFC3] bg-[#FAF9F6] px-4 text-xs font-medium text-[#1E2421] cursor-pointer hover:bg-[#EFECE5] dark:border-[#2E3B36] dark:bg-[#131917] dark:text-[#EDF1EE] dark:hover:bg-[#1E2724]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>استعادة الإعدادات الافتراضية</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-[#9C7A3C]/40 bg-[#FAF5E9] px-3.5 py-2.5 dark:border-[#C5A059]/45 dark:bg-[#2A2316]">
                <span className="text-xs font-medium text-[#6E5422] dark:text-[#E5C989]">
                  تأكيد إعادة ضبط إعدادات التسميع فقط؟ (لن يتأثر حفظك أو بياناتك)
                </span>
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="inline-flex min-h-[34px] items-center rounded-md bg-[#9C7A3C] px-3 text-xs font-medium text-white cursor-pointer hover:bg-[#82642F] dark:bg-[#B08D4B] dark:hover:bg-[#9C7A3C]"
                >
                  نعم، استعادة
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="inline-flex min-h-[34px] items-center rounded-md border border-[#CFCAC0] bg-white px-3 text-xs font-medium text-[#333B37] cursor-pointer hover:bg-[#F3F2ED] dark:border-[#3A4842] dark:bg-[#18201D] dark:text-[#CBD4CE]"
                >
                  إلغاء
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
