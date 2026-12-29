import {
  addDoc,
  collection,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import {
  ChevronLeft,
  Eye,
  EyeOff,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  BookOpen,
  Lightbulb,
  Shuffle,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { QuranAyahReference } from '../components/kids/QuranAyahReference';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { useAuth } from '../context/AuthContext';
import { getMutashabihatForSurah, JUZ_STARTS, resolveMushafPageStart } from '../data/quranMutashabihat';
import { formatAyahCount, formatDayCount, formatRevelationTypeAr } from '../lib/arabic-format';
import { VERIFIED_RECITERS, buildEveryAyahUrl } from '../lib/audio-recitation';
import { claimActiveAudio, registerAudioStopHandler } from '../lib/audio-coordinator';
import { db } from '../lib/firebase';
import { OperationType, handleFirestoreError, isOfflineOrUnavailableError } from '../lib/firestore-errors';
import { addGuestListeningSeconds, recordGuestSession } from '../lib/guest-store';
import {
  loadVerifiedQuran,
  resetVerifiedQuranCache,
  verifySurahIntegrity,
  type VerifiedQuranState,
} from '../lib/quran-loader';
import { computeAdaptiveRevision } from '../lib/spaced-repetition';
import { fetchSurahTafsir } from '../lib/tafsir-loader';
import type { AppRoute } from '../types/navigation';

interface MemorizePageProps {
  onNavigate: (route: AppRoute) => void;
  audioOnlyMode?: boolean;
  initialTarget?: { surah: number; ayah: number } | null;
  onOpenTafsir?: (surah: number, ayah: number) => void;
}

type RevealMode = 'all' | 'hidden' | 'gradual';

export function MemorizePage({
  onNavigate,
  audioOnlyMode = false,
  initialTarget,
  onOpenTafsir,
}: MemorizePageProps) {
  const { user } = useAuth();
  const { preferredReciter, changePreferredReciter } = useAudioPlayer();
  const [quran, setQuran] = useState<VerifiedQuranState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState<number>(0);
  const [surahNumber, setSurahNumber] = useState<number>(initialTarget?.surah ?? 1);
  const [surahVerified, setSurahVerified] = useState<boolean | null>(null);
  const [startAyah, setStartAyah] = useState<number>(initialTarget?.ayah ?? 1);
  const [endAyah, setEndAyah] = useState<number>(initialTarget ? initialTarget.ayah + 6 : 7);

  // Memorization testing display mode (CSS masking only — never alters source text)
  const [revealMode, setRevealMode] = useState<RevealMode>('all');
  const [gradualCount, setGradualCount] = useState<number>(1);
  const [revealedIds, setRevealedIds] = useState<Record<number, boolean>>({});
  const [hintIds, setHintIds] = useState<Record<number, boolean>>({});

  // Page 1-604 jump & Word/Ayah meaning popover (Jalalayn)
  const [pageInput, setPageInput] = useState<number>(1);
  const [pageJumpMsg, setPageJumpMsg] = useState<string | null>(null);
  const [pageLoading, setPageLoading] = useState<boolean>(false);
  const [meaningAyah, setMeaningAyah] = useState<{ number: number; text: string } | null>(null);
  const [meaningLoading, setMeaningLoading] = useState<boolean>(false);
  const listenStartRef = useRef<number | null>(null);

  // Audio player state (EveryAyah.com) — unified single source of truth (Alafasy default)
  const [reciterFolder, setReciterFolder] = useState<string>(preferredReciter.folder);

  useEffect(() => {
    setReciterFolder(preferredReciter.folder);
  }, [preferredReciter.folder]);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [repeatPerAyah, setRepeatPerAyah] = useState<number>(1);
  const [repeatRange, setRepeatRange] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [activeAudioAyah, setActiveAudioAyah] = useState<number | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const repeatCounterRef = useRef<number>(1);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Progress saving state
  const [mastery, setMastery] = useState<number>(3);
  const [saving, setSaving] = useState<boolean>(false);
  const [saveMsg, setSaveMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    setLoadError(null);
    loadVerifiedQuran()
      .then((state) => {
        if (!active) return;
        setQuran(state);
        setLoadError(null);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'تعذر التحقق من نص القرآن.');
      });
    return () => {
      active = false;
    };
  }, [retryNonce]);

  const currentSurah = useMemo(
    () => quran?.bundle.surahs.find((s) => s.number === surahNumber) ?? null,
    [quran, surahNumber],
  );

  // Sync incoming cross-link target from TafsirPage
  useEffect(() => {
    if (!initialTarget || !quran) return;
    const s = quran.bundle.surahs.find((x) => x.number === initialTarget.surah);
    if (!s) return;
    setSurahNumber(s.number);
    const safeStart = Math.max(1, Math.min(s.numberOfAyahs, initialTarget.ayah));
    setStartAyah(safeStart);
    setEndAyah(Math.min(s.numberOfAyahs, safeStart + 6));
  }, [initialTarget, quran]);

  // Per-surah SHA-256 verification before rendering ayahs
  useEffect(() => {
    let active = true;
    if (!quran || !currentSurah) return;
    setSurahVerified(null);
    verifySurahIntegrity(currentSurah, quran.manifest)
      .then((ok) => {
        if (active) setSurahVerified(ok);
      })
      .catch(() => {
        if (active) setSurahVerified(false);
      });
    return () => {
      active = false;
    };
  }, [quran, currentSurah]);

  // Reset range when surah changes
  const handleSelectSurah = (num: number) => {
    stopAudio();
    setSurahNumber(num);
    const s = quran?.bundle.surahs.find((x) => x.number === num);
    setStartAyah(1);
    setEndAyah(Math.min(s?.numberOfAyahs ?? 7, audioOnlyMode ? s?.numberOfAyahs ?? 10 : 7));
    setGradualCount(1);
    setRevealedIds({});
    setSaveMsg(null);
  };

  const selectedAyahs = useMemo(() => {
    if (!currentSurah) return [];
    const safeStart = Math.max(1, Math.min(startAyah, currentSurah.numberOfAyahs));
    const safeEnd = Math.max(safeStart, Math.min(endAyah, currentSurah.numberOfAyahs));
    return currentSurah.ayahs.filter((a) => a.number >= safeStart && a.number <= safeEnd);
  }, [currentSurah, startAyah, endAyah]);

  const stopAudio = () => {
    if (listenStartRef.current) {
      const elapsedSec = (Date.now() - listenStartRef.current) / 1000;
      if (elapsedSec >= 3) addGuestListeningSeconds(elapsedSec);
      listenStartRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
    }
    setIsPlaying(false);
    setActiveAudioAyah(null);
    setAudioError(null);
  };

  const playAyahNumber = (ayahNum: number) => {
    if (!audioRef.current) return;
    claimActiveAudio('memorize');
    setAudioError(null);
    const url = buildEveryAyahUrl(reciterFolder, surahNumber, ayahNum);
    audioRef.current.src = url;
    audioRef.current.playbackRate = playbackRate;
    setActiveAudioAyah(ayahNum);
    audioRef.current
      .play()
      .then(() => {
        setIsPlaying(true);
        if (!listenStartRef.current) listenStartRef.current = Date.now();
      })
      .catch(() => {
        setIsPlaying(false);
        setAudioError('تعذر تشغيل التلاوة من EveryAyah.com. تحقق من الاتصال بالإنترنت أو جرّب قارئًا آخر.');
      });
  };

  const handleStartRangePlay = () => {
    if (isPlaying) {
      stopAudio();
      return;
    }
    if (!selectedAyahs.length) return;
    repeatCounterRef.current = 1;
    playAyahNumber(selectedAyahs[0].number);
  };

  const handleAudioEnded = () => {
    if (!activeAudioAyah || !selectedAyahs.length) {
      stopAudio();
      return;
    }
    if (repeatCounterRef.current < repeatPerAyah) {
      repeatCounterRef.current += 1;
      playAyahNumber(activeAudioAyah);
      return;
    }
    repeatCounterRef.current = 1;
    const idx = selectedAyahs.findIndex((a) => a.number === activeAudioAyah);
    if (idx >= 0 && idx < selectedAyahs.length - 1) {
      playAyahNumber(selectedAyahs[idx + 1].number);
    } else if (repeatRange) {
      playAyahNumber(selectedAyahs[0].number);
    } else {
      stopAudio();
    }
  };

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = playbackRate;
  }, [playbackRate]);

  const stopAudioRef = useRef(stopAudio);
  stopAudioRef.current = stopAudio;
  useEffect(() => {
    const unregister = registerAudioStopHandler('memorize', () => {
      stopAudioRef.current();
    });
    return () => {
      unregister();
      stopAudioRef.current();
    };
  }, []);

  const handleJumpJuz = (juzNum: number) => {
    const target = JUZ_STARTS.find((j) => j.juz === juzNum);
    if (!target || !quran) return;
    stopAudio();
    const s = quran.bundle.surahs.find((x) => x.number === target.surah);
    if (!s) return;
    setSurahNumber(s.number);
    setStartAyah(target.ayah);
    setEndAyah(Math.min(s.numberOfAyahs, target.ayah + 6));
    setRevealedIds({});
    setHintIds({});
    setPageJumpMsg(null);
  };

  const handleJumpPage = async () => {
    if (!quran) return;
    const safePage = Math.max(1, Math.min(604, Math.floor(pageInput || 1)));
    setPageLoading(true);
    setPageJumpMsg(null);
    try {
      const coords = await resolveMushafPageStart(safePage);
      const s = quran.bundle.surahs.find((x) => x.number === coords.surah);
      if (s) {
        stopAudio();
        setSurahNumber(s.number);
        setStartAyah(coords.ayah);
        setEndAyah(Math.min(s.numberOfAyahs, coords.ayah + 6));
        setRevealedIds({});
        setHintIds({});
        setPageJumpMsg(`تم الانتقال إلى بداية صفحة ${safePage}: ${s.name} · آية ${coords.ayah}.`);
      }
    } catch (err) {
      setPageJumpMsg(err instanceof Error ? err.message : 'تعذر تحديد بداية الصفحة.');
    } finally {
      setPageLoading(false);
    }
  };

  const handleRandomTest = () => {
    if (!currentSurah) return;
    const maxStart = Math.max(1, currentSurah.numberOfAyahs - 3);
    const randStart = Math.floor(Math.random() * maxStart) + 1;
    const randEnd = Math.min(currentSurah.numberOfAyahs, randStart + 2);
    setStartAyah(randStart);
    setEndAyah(randEnd);
    setRevealMode('hidden');
    setRevealedIds({});
    setHintIds({});
    setSaveMsg({
      type: 'ok',
      text: `اختبار عشوائي: تم اختيار الآيات ${randStart}–${randEnd} وإخفاؤها لتسميعك.`,
    });
  };

  const handleShowMeaning = async (ayahNum: number) => {
    setMeaningLoading(true);
    setMeaningAyah({ number: ayahNum, text: '' });
    try {
      const loaded = await fetchSurahTafsir('ar.jalalayn', surahNumber, currentSurah?.numberOfAyahs);
      const text = loaded.entries[ayahNum];
      setMeaningAyah({
        number: ayahNum,
        text: text || 'المعنى غير متوفر حاليًا لهذه الآية في تفسير الجلالين.',
      });
    } catch {
      setMeaningAyah({
        number: ayahNum,
        text: 'تعذر تحميل معنى الآية من تفسير الجلالين حاليًا. تحقق من الاتصال وحاول مجددًا.',
      });
    } finally {
      setMeaningLoading(false);
    }
  };

  const handleRecordMemorized = async () => {
    if (!currentSurah || !surahVerified) {
      setSaveMsg({ type: 'err', text: 'لا يمكن تسجيل التقدم قبل اجتياز التحقق من سلامة السورة.' });
      return;
    }

    setSaving(true);
    setSaveMsg(null);
    const rangeCount = selectedAyahs.length;
    const status = mastery >= 4 ? 'memorized' : mastery >= 2 ? 'learning' : 'needs_review';
    const sm2 = computeAdaptiveRevision({
      currentIntervalDays: 0,
      currentEase: 2.5,
      qualityScore: mastery,
      metrics: {
        successCount: 0,
        mistakeCount: 0,
        promptCount: 0,
        consecutiveClean: 0,
        flaggedForExtraReview: mastery < 3,
      },
    });

    // Guest Mode (or unverified email): save cleanly to localStorage so user never loses progress
    if (!user || !user.emailVerified) {
      recordGuestSession(
        {
          surahNumber: currentSurah.number,
          startAyah,
          endAyah,
          masteryLevel: mastery,
          status,
          memorizedCount: status === 'memorized' ? rangeCount : 0,
          mistakeCount: mastery < 3 ? 1 : 0,
        },
        {
          surahNumber: currentSurah.number,
          startAyah,
          endAyah,
          intervalDays: sm2.intervalDays,
          easeFactor: sm2.easeFactor,
          qualityScore: mastery,
          dueDateIso: sm2.dueDateIso,
          needsHardReview: sm2.needsHardReview,
          successCount: sm2.successCount,
          mistakeCount: sm2.mistakeCount,
          promptCount: sm2.promptCount,
          consecutiveClean: sm2.consecutiveClean,
          flaggedForExtraReview: sm2.flaggedForExtraReview,
        },
      );
      setSaveMsg({
        type: 'ok',
        text: `حُفظت جلستك محليًا في وضع الزائر (${currentSurah.name} · الآيات ${startAyah}–${endAyah}) والمراجعة بعد ${formatDayCount(sm2.intervalDays)}. يمكنك مزامنتها عند تسجيل الدخول.`,
      });
      setSaving(false);
      return;
    }

    try {
      await addDoc(collection(db, 'memorization_progress'), {
        ownerId: user.uid,
        surahNumber: currentSurah.number,
        startAyah,
        endAyah,
        masteryLevel: mastery,
        status,
        memorizedCount: status === 'memorized' ? rangeCount : 0,
        mistakeCount: mastery < 3 ? 1 : 0,
        lastPracticedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'revision_records'), {
        ownerId: user.uid,
        surahNumber: currentSurah.number,
        startAyah,
        endAyah,
        intervalDays: sm2.intervalDays,
        easeFactor: sm2.easeFactor,
        qualityScore: mastery,
        dueDateIso: sm2.dueDateIso,
        needsHardReview: sm2.needsHardReview,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Unlock first-memorization badge genuinely if not yet unlocked
      const achQuery = query(
        collection(db, 'achievements'),
        where('ownerId', '==', user.uid),
        where('badgeKey', '==', 'first_session'),
        limit(1),
      );
      const achSnap = await getDocs(achQuery);
      if (achSnap.empty) {
        await addDoc(collection(db, 'achievements'), {
          ownerId: user.uid,
          badgeKey: 'first_session',
          titleAr: 'أول جلسة حفظ موثقة',
          unlockedAt: serverTimestamp(),
        });
      }

      setSaveMsg({
        type: 'ok',
        text: `تم تسجيل الجلسة (${currentSurah.name} · الآيات ${startAyah}–${endAyah}) وجدولة المراجعة التالية بعد ${formatDayCount(sm2.intervalDays)}.`,
      });
    } catch (error) {
      if (isOfflineOrUnavailableError(error)) {
        recordGuestSession(
          {
            surahNumber: currentSurah.number,
            startAyah,
            endAyah,
            masteryLevel: mastery,
            status,
            memorizedCount: status === 'memorized' ? rangeCount : 0,
            mistakeCount: mastery < 3 ? 1 : 0,
          },
          {
            surahNumber: currentSurah.number,
            startAyah,
            endAyah,
            intervalDays: sm2.intervalDays,
            easeFactor: sm2.easeFactor,
            qualityScore: mastery,
            dueDateIso: sm2.dueDateIso,
            needsHardReview: sm2.needsHardReview,
          },
        );
        setSaveMsg({
          type: 'ok',
          text: 'تعذر الوصول للخادم مؤقتًا؛ حُفظت جلستك محليًا ويمكنك مزامنتها من لوحة التقدم عند عودة الاتصال.',
        });
        return;
      }
      handleFirestoreError(error, OperationType.CREATE, 'memorization_progress');
    } finally {
      setSaving(false);
    }
  };

  const handleNextSection = () => {
    if (!currentSurah) return;
    if (endAyah < currentSurah.numberOfAyahs) {
      const span = Math.max(1, endAyah - startAyah + 1);
      const nextStart = endAyah + 1;
      const nextEnd = Math.min(currentSurah.numberOfAyahs, nextStart + span - 1);
      setStartAyah(nextStart);
      setEndAyah(nextEnd);
      setGradualCount(1);
      setRevealedIds({});
      setSaveMsg(null);
    } else if (surahNumber < 114) {
      handleSelectSurah(surahNumber + 1);
    }
  };

  if (loadError) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <div className="rounded-xl border border-red-300 bg-red-50 p-8 text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
            <div>
              <h1 className="font-editorial text-2xl font-bold leading-[1.5]">توقف عرض النص القرآني حفاظًا على سلامته</h1>
              <p className="mt-2 text-sm leading-7">{loadError}</p>
              <button
                type="button"
                onClick={() => {
                  resetVerifiedQuranCache();
                  setLoadError(null);
                  setRetryNonce((n) => n + 1);
                }}
                className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#12694D] px-4 text-xs font-medium text-white cursor-pointer hover:bg-[#0D523C] dark:bg-[#1B7D5D]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>إعادة المحاولة</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!quran || !currentSurah) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-[#52667D] dark:text-[#94A9C4]">
        جاري تحميل النص القرآني المعتمد والتحقق من بصمة SHA-256...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <audio ref={audioRef} onEnded={handleAudioEnded} preload="none" />

      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DCE3EE] pb-6 dark:border-[#1F3350]">
        <div>
          <p className="text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">
            {audioOnlyMode ? 'الاستماع للتلاوة الموثوقة' : 'نظام حفظ القرآن الكريم'} · رواية {quran.manifest.narration} · مصدر{' '}
            <a href="https://tanzil.net" target="_blank" rel="noopener noreferrer" className="underline hover:text-[#12694D] dark:hover:text-[#5CC4A0]">
              Tanzil v{quran.manifest.version}
            </a>
          </p>
          <h1 className="mt-3 pt-1 font-editorial text-3xl font-bold leading-[1.55] text-[#0D1B2E] sm:text-4xl dark:text-[#F1F5FA]">
            {currentSurah.name}
          </h1>
          <p className="mt-1 text-xs text-[#5A6E85] tabular-nums dark:text-[#8398B5]">
            {formatRevelationTypeAr(currentSurah.revelationType)} · {formatAyahCount(currentSurah.numberOfAyahs)} · رواية حفص عن عاصم
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
          {onOpenTafsir && (
            <button
              type="button"
              onClick={() => onOpenTafsir(currentSurah.number, startAyah)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C5D0E0] bg-white px-3.5 text-xs font-medium text-[#0D1B2E] cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:bg-[#0E1C31] dark:text-[#F1F5FA] dark:hover:bg-[#172B49]"
            >
              <BookOpen className="h-4 w-4 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
              <span>تفسير السورة</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('planner')}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C5D0E0] bg-white px-3.5 text-xs font-medium text-[#0D1B2E] cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:bg-[#0E1C31] dark:text-[#F1F5FA] dark:hover:bg-[#172B49]"
          >
            <span>حاسبة خطة الحفظ</span>
          </button>
          {surahVerified === true ? (
            <span className="inline-flex items-center gap-1.5 text-[#12694D] dark:text-[#5CC4A0]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>مطابقة البصمة سليمة</span>
            </span>
          ) : surahVerified === false ? (
            <span className="inline-flex items-center gap-1.5 text-red-700 dark:text-red-400">
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              <span>فشل التحقق — العرض موقوف</span>
            </span>
          ) : (
            <span className="text-[#52667D]">جاري التحقق من السورة...</span>
          )}
        </div>
      </div>

      {/* Controls Toolbar */}
      <section className="mt-6 grid gap-4 rounded-xl border border-[#DCE3EE] bg-white p-5 sm:grid-cols-2 lg:grid-cols-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <div className="lg:col-span-2">
          <label className="block text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">السورة (1–114)</label>
          <select
            value={surahNumber}
            onChange={(e) => handleSelectSurah(Number(e.target.value))}
            className="mt-1.5 h-10 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-sm dark:border-[#2B4469] dark:bg-[#0E1C31]"
          >
            {quran.bundle.surahs.map((s) => (
              <option key={s.number} value={s.number}>
                {s.number}. {s.name} ({formatAyahCount(s.numberOfAyahs)})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">من آية</label>
          <input
            type="number"
            min={1}
            max={currentSurah.numberOfAyahs}
            value={startAyah}
            onChange={(e) => {
              const v = Math.max(1, Math.min(currentSurah.numberOfAyahs, Number(e.target.value) || 1));
              setStartAyah(v);
              if (endAyah < v) setEndAyah(v);
            }}
            className="mt-1.5 h-10 w-full rounded-lg border border-[#C5D0E0] bg-transparent px-3 text-sm tabular-nums dark:border-[#2B4469]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">إلى آية</label>
          <input
            type="number"
            min={startAyah}
            max={currentSurah.numberOfAyahs}
            value={endAyah}
            onChange={(e) => setEndAyah(Math.max(startAyah, Math.min(currentSurah.numberOfAyahs, Number(e.target.value) || startAyah)))}
            className="mt-1.5 h-10 w-full rounded-lg border border-[#C5D0E0] bg-transparent px-3 text-sm tabular-nums dark:border-[#2B4469]"
          />
        </div>

        <div className="lg:col-span-2">
          <label className="block text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">القارئ (EveryAyah.com)</label>
          <select
            value={reciterFolder}
            onChange={(e) => {
              const nextFolder = e.target.value;
              stopAudio();
              setReciterFolder(nextFolder);
              void changePreferredReciter(nextFolder);
            }}
            className="mt-1.5 h-10 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-sm dark:border-[#2B4469] dark:bg-[#0E1C31]"
          >
            {VERIFIED_RECITERS.map((r) => (
              <option key={r.id} value={r.folder}>
                {r.nameAr} — {r.styleAr}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Juz 1-30 & Mushaf Page 1-604 Quick Navigation */}
      <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-[#DCE3EE] bg-[#FAF8F3] px-4 py-3 text-xs dark:border-[#2C3A34] dark:bg-[#141D19]">
        <label className="inline-flex items-center gap-1.5 text-[#3E5168] dark:text-[#B8C7DB]">
          <span>الجزء:</span>
          <select
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) handleJumpJuz(Number(e.target.value));
            }}
            className="h-8 rounded-lg border border-[#C5D0E0] bg-white px-2 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
          >
            <option value="">اختر جزءًا (1–30)</option>
            {JUZ_STARTS.map((j) => (
              <option key={j.juz} value={j.juz}>
                {j.juz}. {j.nameAr}
              </option>
            ))}
          </select>
        </label>

        <div className="inline-flex items-center gap-1.5">
          <label htmlFor="mushaf-page-num" className="text-[#3E5168] dark:text-[#B8C7DB]">
            الصفحة (1–604):
          </label>
          <input
            id="mushaf-page-num"
            type="number"
            min={1}
            max={604}
            value={pageInput}
            onChange={(e) => setPageInput(Math.max(1, Math.min(604, Number(e.target.value) || 1)))}
            className="h-8 w-20 rounded-lg border border-[#C5D0E0] bg-white px-2 text-xs tabular-nums dark:border-[#2B4469] dark:bg-[#0E1C31]"
          />
          <button
            type="button"
            disabled={pageLoading}
            onClick={() => void handleJumpPage()}
            className="h-8 rounded-lg border border-[#12694D] bg-white px-3 text-xs font-medium text-[#12694D] cursor-pointer hover:bg-[#EAF1F8] disabled:opacity-50 dark:border-[#5CC4A0] dark:bg-[#0E1C31] dark:text-[#7FD6B8]"
          >
            {pageLoading ? 'جارٍ...' : 'انتقال'}
          </button>
        </div>

        {!audioOnlyMode && (
          <button
            type="button"
            onClick={handleRandomTest}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#9A6E1B] bg-white px-3 text-xs font-medium text-[#7A5411] cursor-pointer hover:bg-[#FAF6EC] dark:border-[#C7A667] dark:bg-[#0E1C31] dark:text-[#E9CD8C]"
          >
            <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>اختبار عشوائي</span>
          </button>
        )}

        {pageJumpMsg && <span className="text-[#12694D] dark:text-[#7FD6B8]">{pageJumpMsg}</span>}
      </div>

      {/* Audio & Masking Controls */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#DCE3EE] bg-white px-5 py-3.5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleStartRangePlay}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#12694D] px-4 text-sm font-medium text-white cursor-pointer hover:bg-[#0D523C] dark:bg-[#1B7D5D] dark:hover:bg-[#266852]"
          >
            {isPlaying ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
            <span>{isPlaying ? 'إيقاف التلاوة' : 'تشغيل النطاق'}</span>
          </button>

          <label className="inline-flex items-center gap-1.5 text-xs text-[#3E5168] dark:text-[#B8C7DB]">
            <span>تكرار الآية</span>
            <select
              value={repeatPerAyah}
              onChange={(e) => setRepeatPerAyah(Number(e.target.value))}
              className="h-8 rounded border border-[#C5D0E0] bg-white px-2 text-xs tabular-nums dark:border-[#2B4469] dark:bg-[#0E1C31]"
            >
              {[1, 2, 3, 5, 7, 10].map((n) => (
                <option key={n} value={n}>
                  {n}×
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => setRepeatRange((v) => !v)}
            className={`inline-flex h-8 items-center gap-1 rounded border px-2.5 text-xs font-medium cursor-pointer ${
              repeatRange
                ? 'border-[#12694D] bg-[#EAF1F8] text-[#12694D] dark:border-[#5CC4A0] dark:bg-[#132540] dark:text-[#5CC4A0]'
                : 'border-[#C5D0E0] text-[#3E5168] dark:border-[#2B4469] dark:text-[#B8C7DB]'
            }`}
          >
            <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
            <span>تكرار النطاق</span>
          </button>

          <label className="inline-flex items-center gap-1.5 text-xs text-[#3E5168] dark:text-[#B8C7DB]">
            <span>السرعة</span>
            <select
              value={playbackRate}
              onChange={(e) => setPlaybackRate(Number(e.target.value))}
              className="h-8 rounded border border-[#C5D0E0] bg-white px-2 text-xs tabular-nums dark:border-[#2B4469] dark:bg-[#0E1C31]"
            >
              <option value={0.75}>0.75×</option>
              <option value={1}>1.0×</option>
              <option value={1.25}>1.25×</option>
              <option value={1.5}>1.5×</option>
            </select>
          </label>
        </div>

        {!audioOnlyMode && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-[#F1EFE9] p-1 dark:bg-[#07111F]">
            <button
              type="button"
              onClick={() => {
                setRevealMode('all');
                setRevealedIds({});
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                revealMode === 'all' ? 'bg-white text-[#0D1B2E] dark:bg-[#24302B] dark:text-[#F1F5FA]' : 'text-[#52667D] dark:text-[#94A9C4]'
              }`}
            >
              إظهار الكل
            </button>
            <button
              type="button"
              onClick={() => {
                setRevealMode('hidden');
                setRevealedIds({});
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                revealMode === 'hidden' ? 'bg-white text-[#0D1B2E] dark:bg-[#24302B] dark:text-[#F1F5FA]' : 'text-[#52667D] dark:text-[#94A9C4]'
              }`}
            >
              إخفاء للاختبار
            </button>
            <button
              type="button"
              onClick={() => {
                setRevealMode('gradual');
                setGradualCount(1);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                revealMode === 'gradual' ? 'bg-white text-[#0D1B2E] dark:bg-[#24302B] dark:text-[#F1F5FA]' : 'text-[#52667D] dark:text-[#94A9C4]'
              }`}
            >
              عرض تدريجي
            </button>
          </div>
        )}
      </div>

      {audioError && (
        <p className="mt-3 rounded-lg border border-[#B45309]/30 bg-[#FEF6EE] px-4 py-2.5 text-xs text-[#854D0E] dark:bg-[#241B12] dark:text-[#FCD34D]">
          {audioError}
        </p>
      )}

      {/* Quran Verified Text Panel */}
      {surahVerified === true && (
        <section className="mt-6 rounded-xl border border-[#DCE3EE] bg-white p-6 sm:p-10 dark:border-[#1F3350] dark:bg-[#0E1C31]">
          {currentSurah.bismillah && startAyah === 1 && (
            <p className="mb-8 text-center font-editorial text-2xl text-[#0D1B2E] sm:text-3xl dark:text-[#F1F5FA]">
              {currentSurah.bismillah}
            </p>
          )}

          <div className="space-y-6">
            {selectedAyahs.map((ayah, idx) => {
              const isHidden =
                !audioOnlyMode &&
                ((revealMode === 'hidden' && !revealedIds[ayah.number]) ||
                  (revealMode === 'gradual' && idx >= gradualCount));
              const isActive = activeAudioAyah === ayah.number && isPlaying;

              return (
                <div
                  key={ayah.number}
                  className={`rounded-lg border px-5 py-4 transition-colors ${
                    isActive
                      ? 'border-[#12694D] bg-[#F3F8F5] dark:border-[#5CC4A0] dark:bg-[#132540]'
                      : 'border-[#E4EAF3] dark:border-[#182942]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 text-xs text-[#5A6E85] dark:text-[#8398B5]">
                    <span className="font-mono tabular-nums">
                      آية {ayah.number}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          if (isActive) {
                            stopAudio();
                          } else {
                            repeatCounterRef.current = 1;
                            playAyahNumber(ayah.number);
                          }
                        }}
                        className="inline-flex items-center gap-1 font-medium text-[#12694D] cursor-pointer hover:underline dark:text-[#5CC4A0]"
                      >
                        {isActive ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
                        <span>{isActive ? 'إيقاف' : 'استماع'}</span>
                      </button>

                      {onOpenTafsir && (
                        <button
                          type="button"
                          onClick={() => onOpenTafsir(currentSurah.number, ayah.number)}
                          className="inline-flex items-center gap-1 font-medium text-[#9A6E1B] cursor-pointer hover:underline dark:text-[#E0BC6D]"
                        >
                          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>التفسير</span>
                        </button>
                      )}

                      {!audioOnlyMode && (
                        <button
                          type="button"
                          onClick={() => void handleShowMeaning(ayah.number)}
                          className="inline-flex items-center gap-1 font-medium text-[#7A5411] cursor-pointer hover:underline dark:text-[#E9CD8C]"
                        >
                          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>المعنى</span>
                        </button>
                      )}

                      {!audioOnlyMode && revealMode === 'hidden' && isHidden && (
                        <button
                          type="button"
                          onClick={() =>
                            setHintIds((prev) => ({
                              ...prev,
                              [ayah.number]: !prev[ayah.number],
                            }))
                          }
                          className="inline-flex items-center gap-1 font-medium text-[#12694D] cursor-pointer hover:underline dark:text-[#7FD6B8]"
                        >
                          <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{hintIds[ayah.number] ? 'إخفاء التلميح' : 'تلميح'}</span>
                        </button>
                      )}

                      {!audioOnlyMode && revealMode === 'hidden' && (
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedIds((prev) => ({
                              ...prev,
                              [ayah.number]: !prev[ayah.number],
                            }))
                          }
                          className="inline-flex items-center gap-1 font-medium text-[#3E5168] cursor-pointer hover:text-[#0D1B2E] dark:text-[#B8C7DB] dark:hover:text-[#F1F5FA]"
                        >
                          {isHidden ? <Eye className="h-3.5 w-3.5" aria-hidden="true" /> : <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />}
                          <span>{isHidden ? 'إظهار' : 'إخفاء'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isHidden ? (
                    <div className="space-y-2">
                      {hintIds[ayah.number] && (
                        <p className="rounded-md border border-[#DFD9CB] bg-[#FAF8F3] px-4 py-2 font-quran text-xl text-[#12694D] dark:border-[#2C3A34] dark:bg-[#141D19] dark:text-[#7FD6B8]">
                          تلميح: {ayah.text.trim().split(/\s+/).slice(0, 2).join(' ')} …
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (revealMode === 'gradual') {
                            setGradualCount((c) => Math.max(c, idx + 1));
                          } else {
                            setRevealedIds((prev) => ({ ...prev, [ayah.number]: true }));
                          }
                        }}
                        className="w-full rounded-md bg-[#F4F2EC] py-5 text-center text-sm text-[#52667D] cursor-pointer hover:bg-[#ECE9E0] dark:bg-[#07111F] dark:text-[#94A9C4] dark:hover:bg-[#1B2420]"
                      >
                        الآية مخفية لاختبار الحفظ — اضغط لإظهارها كما وردت في المصدر المعتمد
                      </button>
                    </div>
                  ) : (
                    <p
                      className="font-quran text-2xl leading-[2.35] text-[#0D1B2E] sm:text-3xl dark:text-[#F1F5FA]"
                      dir="rtl"
                    >
                      {ayah.text}{' '}
                      <span className="font-sans text-base text-[#9A6E1B] tabular-nums dark:text-[#E0BC6D]">
                        ﴿{ayah.number}﴾
                      </span>
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {!audioOnlyMode && revealMode === 'gradual' && gradualCount < selectedAyahs.length && (
            <div className="mt-6 text-center">
              <button
                type="button"
                onClick={() => setGradualCount((c) => Math.min(selectedAyahs.length, c + 1))}
                className="inline-flex min-h-[42px] items-center rounded-lg border border-[#12694D] px-5 text-sm font-medium text-[#12694D] cursor-pointer hover:bg-[#EAF1F8] dark:border-[#5CC4A0] dark:text-[#5CC4A0]"
              >
                إظهار الآية التالية
              </button>
            </div>
          )}

          {/* Save Memorization Mastery */}
          {!audioOnlyMode && (
            <div className="mt-10 border-t border-[#DCE3EE] pt-6 dark:border-[#1F3350]">
              <div className="flex flex-wrap items-end justify-between gap-5">
                <div>
                  <label className="block text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">
                    تقييم إتقان هذا النطاق (لا يُعد محفوظًا بمجرد الفتح أو الاستماع)
                  </label>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {[
                      { val: 1, label: 'أحتاج إعادة' },
                      { val: 2, label: 'بداية حفظ' },
                      { val: 3, label: 'متوسط' },
                      { val: 4, label: 'جيد' },
                      { val: 5, label: 'متقن' },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => setMastery(opt.val)}
                        className={`min-h-[36px] rounded-lg border px-3 text-xs font-medium cursor-pointer ${
                          mastery === opt.val
                            ? 'border-[#12694D] bg-[#12694D] text-white dark:border-[#5CC4A0] dark:bg-[#1B7D5D]'
                            : 'border-[#C5D0E0] text-[#3E5168] hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:text-[#B8C7DB]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleRecordMemorized}
                    className="inline-flex min-h-[42px] items-center rounded-lg bg-[#12694D] px-5 text-sm font-medium text-white cursor-pointer hover:bg-[#0D523C] disabled:opacity-60 dark:bg-[#1B7D5D] dark:hover:bg-[#266852]"
                  >
                    {saving ? 'جاري الحفظ...' : 'تسجيل التقدم وجدولة المراجعة'}
                  </button>
                  <button
                    type="button"
                    onClick={handleNextSection}
                    className="inline-flex min-h-[42px] items-center gap-1 rounded-lg border border-[#C5D0E0] px-4 text-sm font-medium cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:hover:bg-[#172B49]"
                  >
                    <span>الجزء التالي</span>
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {saveMsg && (
                <p
                  className={`mt-4 rounded-lg border px-4 py-3 text-sm ${
                    saveMsg.type === 'ok'
                      ? 'border-[#12694D]/30 bg-[#EAF1F8] text-[#0D523C] dark:border-[#5CC4A0]/40 dark:bg-[#132540] dark:text-[#A3DCC7]'
                      : 'border-[#B45309]/30 bg-[#FEF6EE] text-[#854D0E] dark:bg-[#241B12] dark:text-[#FCD34D]'
                  }`}
                >
                  {saveMsg.text}{' '}
                  {!user && (
                    <button
                      type="button"
                      onClick={() => onNavigate('auth')}
                      className="underline font-medium cursor-pointer"
                    >
                      افتح صفحة الدخول
                    </button>
                  )}
                </p>
              )}
            </div>
          )}

          <p className="mt-8 border-t border-[#DCE3EE] pt-4 text-xs text-[#5A6E85] dark:border-[#1F3350] dark:text-[#8398B5]">
            المصدر: {quran.manifest.sourceName} (الإصدار {quran.manifest.version}) · {quran.manifest.license} ·{' '}
            <a href="https://tanzil.net" target="_blank" rel="noopener noreferrer" className="underline">
              tanzil.net
            </a>
          </p>
        </section>
      )}

      {/* Classical Mutashabihat (المتشابهات اللفظية) for current surah */}
      {(() => {
        const mutList = getMutashabihatForSurah(currentSurah.number);
        if (mutList.length === 0) return null;
        return (
          <section className="mt-6 rounded-xl border border-[#DFD9CB] bg-[#FAF8F3] p-6 dark:border-[#2C3A34] dark:bg-[#141D19]">
            <h2 className="font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
              المتشابهات اللفظية في {currentSurah.name}
            </h2>
            <p className="mt-1 text-xs text-[#52667D] dark:text-[#94A9C4]">
              مقارنة الآيات المتشابهة نصيًا من النسخة الموثقة لمساعدتك على التثبيت وعدم الالتباس.
            </p>
            <div className="mt-4 space-y-5">
              {mutList.map((entry) => (
                <article key={entry.id} className="rounded-xl border border-[#DCE3EE] bg-white p-4 dark:border-[#1F3350] dark:bg-[#0E1C31]">
                  <h3 className="text-sm font-bold text-[#12694D] dark:text-[#7FD6B8]">{entry.title}</h3>
                  <p className="mt-1 text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">{entry.differenceNote}</p>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    {entry.refs.map((r) => (
                      <QuranAyahReference
                        key={`${entry.id}-${r.surah}-${r.ayah}`}
                        quranRef={{ surah: r.surah, startAyah: r.ayah, label: r.label }}
                        compact
                      />
                    ))}
                  </div>
                  <p className="mt-2 text-[11px] text-[#5A6E85] dark:text-[#8398B5]">المصدر: {entry.sourceRef}</p>
                </article>
              ))}
            </div>
          </section>
        );
      })()}

      {/* Word / Ayah Meaning Modal (Jalalayn classical commentary) */}
      {meaningAyah && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="معنى الآية من تفسير الجلالين"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#DCE3EE] bg-white p-6 shadow-xl dark:border-[#1F3350] dark:bg-[#0E1C31]">
            <div className="flex items-start justify-between gap-3 border-b border-[#DCE3EE] pb-3 dark:border-[#1F3350]">
              <div>
                <p className="text-xs font-medium text-[#9A6E1B] dark:text-[#E9CD8C]">معاني الكلمات والبيان الموجز (تفسير الجلالين)</p>
                <h3 className="mt-0.5 font-editorial text-xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                  {currentSurah.name} — الآية {meaningAyah.number}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setMeaningAyah(null)}
                aria-label="إغلاق"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE3EE] cursor-pointer dark:border-[#1F3350]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-4 text-sm leading-8 text-[#2B332F] dark:text-[#DFE6E2]">
              {meaningLoading ? 'جارٍ تحميل المعنى من تفسير الجلالين...' : meaningAyah.text}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              {onOpenTafsir && (
                <button
                  type="button"
                  onClick={() => {
                    const num = meaningAyah.number;
                    setMeaningAyah(null);
                    onOpenTafsir(currentSurah.number, num);
                  }}
                  className="rounded-lg border border-[#12694D] px-4 py-2 text-xs font-medium text-[#12694D] cursor-pointer dark:border-[#5CC4A0] dark:text-[#7FD6B8]"
                >
                  فتح التفسير الكامل
                </button>
              )}
              <button
                type="button"
                onClick={() => setMeaningAyah(null)}
                className="rounded-lg bg-[#12694D] px-4 py-2 text-xs font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
