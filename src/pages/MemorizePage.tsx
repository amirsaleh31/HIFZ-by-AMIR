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
  ShieldAlert,
  ShieldCheck,
  BookOpen,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { VERIFIED_RECITERS, buildEveryAyahUrl } from '../lib/audio-recitation';
import { db } from '../lib/firebase';
import { OperationType, handleFirestoreError } from '../lib/firestore-errors';
import {
  loadVerifiedQuran,
  verifySurahIntegrity,
  type VerifiedQuranState,
} from '../lib/quran-loader';
import { computeNextRevision } from '../lib/spaced-repetition';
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
  const { user, settings } = useAuth();
  const [quran, setQuran] = useState<VerifiedQuranState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [surahNumber, setSurahNumber] = useState<number>(initialTarget?.surah ?? 1);
  const [surahVerified, setSurahVerified] = useState<boolean | null>(null);
  const [startAyah, setStartAyah] = useState<number>(initialTarget?.ayah ?? 1);
  const [endAyah, setEndAyah] = useState<number>(initialTarget ? initialTarget.ayah + 6 : 7);

  // Memorization testing display mode (CSS masking only — never alters source text)
  const [revealMode, setRevealMode] = useState<RevealMode>('all');
  const [gradualCount, setGradualCount] = useState<number>(1);
  const [revealedIds, setRevealedIds] = useState<Record<number, boolean>>({});

  // Audio player state (EveryAyah.com)
  const [reciterFolder, setReciterFolder] = useState<string>(VERIFIED_RECITERS[0].folder);

  useEffect(() => {
    const saved = settings?.preferredReciter;
    if (saved && VERIFIED_RECITERS.some((r) => r.folder === saved)) {
      setReciterFolder(saved);
    }
  }, [settings?.preferredReciter]);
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
  }, []);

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
    setAudioError(null);
    const url = buildEveryAyahUrl(reciterFolder, surahNumber, ayahNum);
    audioRef.current.src = url;
    audioRef.current.playbackRate = playbackRate;
    setActiveAudioAyah(ayahNum);
    audioRef.current
      .play()
      .then(() => setIsPlaying(true))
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

  useEffect(() => () => stopAudio(), []);

  const handleRecordMemorized = async () => {
    if (!user) {
      setSaveMsg({ type: 'err', text: 'سجّل الدخول أولًا لحفظ تقدمك ومزامنته مع تطبيق Android.' });
      return;
    }
    if (!user.emailVerified) {
      setSaveMsg({ type: 'err', text: 'يرجى توثيق بريدك الإلكتروني أولًا لتسجيل التقدم في قاعدة البيانات.' });
      return;
    }
    if (!currentSurah || !surahVerified) {
      setSaveMsg({ type: 'err', text: 'لا يمكن تسجيل التقدم قبل اجتياز التحقق من سلامة السورة.' });
      return;
    }

    setSaving(true);
    setSaveMsg(null);
    const rangeCount = selectedAyahs.length;
    const status = mastery >= 4 ? 'memorized' : mastery >= 2 ? 'learning' : 'needs_review';
    const sm2 = computeNextRevision(0, 2.5, mastery);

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
        text: `تم تسجيل الجلسة (${currentSurah.name} · الآيات ${startAyah}–${endAyah}) وجدولة المراجعة التالية بعد ${sm2.intervalDays} يوم.`,
      });
    } catch (error) {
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
              <h1 className="font-editorial text-2xl font-bold">توقف عرض النص القرآني حفاظًا على سلامته</h1>
              <p className="mt-2 text-sm leading-7">{loadError}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!quran || !currentSurah) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-[#5A635E] dark:text-[#9BA8A1]">
        جاري تحميل النص القرآني المعتمد والتحقق من بصمة SHA-256...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <audio ref={audioRef} onEnded={handleAudioEnded} preload="none" />

      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E2DA] pb-6 dark:border-[#28332F]">
        <div>
          <p className="text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">
            {audioOnlyMode ? 'الاستماع للتلاوة الموثوقة' : 'نظام حفظ القرآن الكريم'} · رواية {quran.manifest.narration} · مصدر{' '}
            <a href="https://tanzil.net" target="_blank" rel="noopener noreferrer" className="underline hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]">
              Tanzil v{quran.manifest.version}
            </a>
          </p>
          <h1 className="mt-1.5 font-editorial text-3xl font-bold text-[#1E2421] sm:text-4xl dark:text-[#EDF1EE]">
            {currentSurah.name}
          </h1>
          <p className="mt-1 text-xs text-[#6B746F] tabular-nums dark:text-[#86948C]">
            {currentSurah.revelationType} · {currentSurah.numberOfAyahs} آية · بصمة SHA-256:{' '}
            <span className="font-mono">{quran.verifiedBundleSha256.slice(0, 16)}…</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
          {onOpenTafsir && (
            <button
              type="button"
              onClick={() => onOpenTafsir(currentSurah.number, startAyah)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4CFC3] bg-white px-3.5 text-xs font-medium text-[#1E2421] cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:bg-[#18201D] dark:text-[#EDF1EE] dark:hover:bg-[#222D28]"
            >
              <BookOpen className="h-4 w-4 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
              <span>تفسير السورة</span>
            </button>
          )}
          {surahVerified === true ? (
            <span className="inline-flex items-center gap-1.5 text-[#1B5E4A] dark:text-[#4DA88A]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>مطابقة البصمة سليمة</span>
            </span>
          ) : surahVerified === false ? (
            <span className="inline-flex items-center gap-1.5 text-red-700 dark:text-red-400">
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              <span>فشل التحقق — العرض موقوف</span>
            </span>
          ) : (
            <span className="text-[#5A635E]">جاري التحقق من السورة...</span>
          )}
        </div>
      </div>

      {/* Controls Toolbar */}
      <section className="mt-6 grid gap-4 rounded-xl border border-[#E5E2DA] bg-white p-5 sm:grid-cols-2 lg:grid-cols-6 dark:border-[#28332F] dark:bg-[#18201D]">
        <div className="lg:col-span-2">
          <label className="block text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">السورة (1–114)</label>
          <select
            value={surahNumber}
            onChange={(e) => handleSelectSurah(Number(e.target.value))}
            className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-white px-3 text-sm dark:border-[#2E3B36] dark:bg-[#18201D]"
          >
            {quran.bundle.surahs.map((s) => (
              <option key={s.number} value={s.number}>
                {s.number}. {s.name} ({s.numberOfAyahs} آية)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">من آية</label>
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
            className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-transparent px-3 text-sm tabular-nums dark:border-[#2E3B36]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">إلى آية</label>
          <input
            type="number"
            min={startAyah}
            max={currentSurah.numberOfAyahs}
            value={endAyah}
            onChange={(e) => setEndAyah(Math.max(startAyah, Math.min(currentSurah.numberOfAyahs, Number(e.target.value) || startAyah)))}
            className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-transparent px-3 text-sm tabular-nums dark:border-[#2E3B36]"
          />
        </div>

        <div className="lg:col-span-2">
          <label className="block text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">القارئ (EveryAyah.com)</label>
          <select
            value={reciterFolder}
            onChange={(e) => {
              stopAudio();
              setReciterFolder(e.target.value);
            }}
            className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-white px-3 text-sm dark:border-[#2E3B36] dark:bg-[#18201D]"
          >
            {VERIFIED_RECITERS.map((r) => (
              <option key={r.id} value={r.folder}>
                {r.nameAr} — {r.styleAr}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Audio & Masking Controls */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E5E2DA] bg-white px-5 py-3.5 dark:border-[#28332F] dark:bg-[#18201D]">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleStartRangePlay}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#1B5E4A] px-4 text-sm font-medium text-white cursor-pointer hover:bg-[#144838] dark:bg-[#2F7D63] dark:hover:bg-[#266852]"
          >
            {isPlaying ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
            <span>{isPlaying ? 'إيقاف التلاوة' : 'تشغيل النطاق'}</span>
          </button>

          <label className="inline-flex items-center gap-1.5 text-xs text-[#4C5550] dark:text-[#A3B0A9]">
            <span>تكرار الآية</span>
            <select
              value={repeatPerAyah}
              onChange={(e) => setRepeatPerAyah(Number(e.target.value))}
              className="h-8 rounded border border-[#D4CFC3] bg-white px-2 text-xs tabular-nums dark:border-[#2E3B36] dark:bg-[#18201D]"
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
                ? 'border-[#1B5E4A] bg-[#EEF4F1] text-[#1B5E4A] dark:border-[#4DA88A] dark:bg-[#192822] dark:text-[#4DA88A]'
                : 'border-[#D4CFC3] text-[#4C5550] dark:border-[#2E3B36] dark:text-[#A3B0A9]'
            }`}
          >
            <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
            <span>تكرار النطاق</span>
          </button>

          <label className="inline-flex items-center gap-1.5 text-xs text-[#4C5550] dark:text-[#A3B0A9]">
            <span>السرعة</span>
            <select
              value={playbackRate}
              onChange={(e) => setPlaybackRate(Number(e.target.value))}
              className="h-8 rounded border border-[#D4CFC3] bg-white px-2 text-xs tabular-nums dark:border-[#2E3B36] dark:bg-[#18201D]"
            >
              <option value={0.75}>0.75×</option>
              <option value={1}>1.0×</option>
              <option value={1.25}>1.25×</option>
              <option value={1.5}>1.5×</option>
            </select>
          </label>
        </div>

        {!audioOnlyMode && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-[#F1EFE9] p-1 dark:bg-[#111614]">
            <button
              type="button"
              onClick={() => {
                setRevealMode('all');
                setRevealedIds({});
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                revealMode === 'all' ? 'bg-white text-[#1E2421] dark:bg-[#24302B] dark:text-[#EDF1EE]' : 'text-[#5A635E] dark:text-[#9BA8A1]'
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
                revealMode === 'hidden' ? 'bg-white text-[#1E2421] dark:bg-[#24302B] dark:text-[#EDF1EE]' : 'text-[#5A635E] dark:text-[#9BA8A1]'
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
                revealMode === 'gradual' ? 'bg-white text-[#1E2421] dark:bg-[#24302B] dark:text-[#EDF1EE]' : 'text-[#5A635E] dark:text-[#9BA8A1]'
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
        <section className="mt-6 rounded-xl border border-[#E5E2DA] bg-white p-6 sm:p-10 dark:border-[#28332F] dark:bg-[#18201D]">
          {currentSurah.bismillah && startAyah === 1 && (
            <p className="mb-8 text-center font-editorial text-2xl text-[#1E2421] sm:text-3xl dark:text-[#EDF1EE]">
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
                      ? 'border-[#1B5E4A] bg-[#F3F8F5] dark:border-[#4DA88A] dark:bg-[#192822]'
                      : 'border-[#EAE7DF] dark:border-[#25302C]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 text-xs text-[#6B746F] dark:text-[#86948C]">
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
                        className="inline-flex items-center gap-1 font-medium text-[#1B5E4A] cursor-pointer hover:underline dark:text-[#4DA88A]"
                      >
                        {isActive ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
                        <span>{isActive ? 'إيقاف' : 'استماع'}</span>
                      </button>

                      {onOpenTafsir && (
                        <button
                          type="button"
                          onClick={() => onOpenTafsir(currentSurah.number, ayah.number)}
                          className="inline-flex items-center gap-1 font-medium text-[#9C7A3C] cursor-pointer hover:underline dark:text-[#C5A059]"
                        >
                          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>التفسير</span>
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
                          className="inline-flex items-center gap-1 font-medium text-[#4C5550] cursor-pointer hover:text-[#1E2421] dark:text-[#A3B0A9] dark:hover:text-[#EDF1EE]"
                        >
                          {isHidden ? <Eye className="h-3.5 w-3.5" aria-hidden="true" /> : <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />}
                          <span>{isHidden ? 'إظهار' : 'إخفاء'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isHidden ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (revealMode === 'gradual') {
                          setGradualCount((c) => Math.max(c, idx + 1));
                        } else {
                          setRevealedIds((prev) => ({ ...prev, [ayah.number]: true }));
                        }
                      }}
                      className="w-full rounded-md bg-[#F4F2EC] py-5 text-center text-sm text-[#5A635E] cursor-pointer hover:bg-[#ECE9E0] dark:bg-[#111614] dark:text-[#9BA8A1] dark:hover:bg-[#1B2420]"
                    >
                      الآية مخفية لاختبار الحفظ — اضغط لإظهارها كما وردت في المصدر المعتمد
                    </button>
                  ) : (
                    <p
                      className="font-editorial text-2xl leading-[2.2] text-[#1E2421] sm:text-3xl dark:text-[#EDF1EE]"
                      dir="rtl"
                    >
                      {ayah.text}{' '}
                      <span className="font-sans text-base text-[#9C7A3C] tabular-nums dark:text-[#C5A059]">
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
                className="inline-flex min-h-[42px] items-center rounded-lg border border-[#1B5E4A] px-5 text-sm font-medium text-[#1B5E4A] cursor-pointer hover:bg-[#EEF4F1] dark:border-[#4DA88A] dark:text-[#4DA88A]"
              >
                إظهار الآية التالية
              </button>
            </div>
          )}

          {/* Save Memorization Mastery */}
          {!audioOnlyMode && (
            <div className="mt-10 border-t border-[#E5E2DA] pt-6 dark:border-[#28332F]">
              <div className="flex flex-wrap items-end justify-between gap-5">
                <div>
                  <label className="block text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">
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
                            ? 'border-[#1B5E4A] bg-[#1B5E4A] text-white dark:border-[#4DA88A] dark:bg-[#2F7D63]'
                            : 'border-[#D4CFC3] text-[#4C5550] hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:text-[#A3B0A9]'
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
                    className="inline-flex min-h-[42px] items-center rounded-lg bg-[#1B5E4A] px-5 text-sm font-medium text-white cursor-pointer hover:bg-[#144838] disabled:opacity-60 dark:bg-[#2F7D63] dark:hover:bg-[#266852]"
                  >
                    {saving ? 'جاري الحفظ...' : 'تسجيل التقدم وجدولة المراجعة'}
                  </button>
                  <button
                    type="button"
                    onClick={handleNextSection}
                    className="inline-flex min-h-[42px] items-center gap-1 rounded-lg border border-[#D4CFC3] px-4 text-sm font-medium cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:hover:bg-[#222D28]"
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
                      ? 'border-[#1B5E4A]/30 bg-[#EEF4F1] text-[#144838] dark:border-[#4DA88A]/40 dark:bg-[#192822] dark:text-[#A3DCC7]'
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

          <p className="mt-8 border-t border-[#E5E2DA] pt-4 text-xs text-[#6B746F] dark:border-[#28332F] dark:text-[#86948C]">
            المصدر: {quran.manifest.sourceName} (الإصدار {quran.manifest.version}) · {quran.manifest.license} ·{' '}
            <a href="https://tanzil.net" target="_blank" rel="noopener noreferrer" className="underline">
              tanzil.net
            </a>
            . النتيجة البرمجية للتحقق لا تغني عن مراجعة بشرية من متخصص قرآني مؤهل.
          </p>
        </section>
      )}
    </div>
  );
}
