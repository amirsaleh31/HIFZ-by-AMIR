import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  HardDrive,
  Headphones,
  Info,
  Pause,
  Play,
  Repeat,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trash2,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  VERIFIED_RECITERS,
  buildEveryAyahUrl,
  buildFullSurahUrl,
  fetchReciterSurahAvailability,
  getReciterByFolder,
  getReciterById,
  type LiveSurahAvailability,
  type ReciterSpec,
} from '../lib/audio-recitation';
import {
  clearAllOfflineSurahs,
  deleteOfflineSurah,
  downloadAndSaveOfflineSurah,
  formatBytesAr,
  getBrowserStorageEstimate,
  getOfflineSurahBlob,
  listOfflineSurahs,
  offlineSurahKey,
  type OfflineSurahMeta,
} from '../lib/offline-recitations';
import {
  loadVerifiedQuran,
  verifySurahIntegrity,
  type VerifiedQuranState,
} from '../lib/quran-loader';
import { normalizeArabicSearch } from '../lib/tafsir-loader';
import type { AppRoute } from '../types/navigation';

type PlaybackMode = 'surah' | 'ayah';
type SurahRepeatMode = 'off' | 'repeat_one' | 'auto_next';

interface RecitersPageProps {
  onNavigate: (route: AppRoute) => void;
  initialReciterId?: string | null;
  onSelectReciterRoute?: (reciterId: string | null) => void;
  onOpenMemorize?: (surah: number, ayah: number) => void;
  onOpenTafsir?: (surah: number, ayah: number) => void;
}

const PREF_RECITER_STORAGE_KEY = 'hifz-preferred-reciter-folder';

function readLocalPreferredFolder(): string {
  try {
    const val = localStorage.getItem(PREF_RECITER_STORAGE_KEY);
    if (val && getReciterByFolder(val)) return val;
  } catch {
    // ignore storage errors
  }
  return VERIFIED_RECITERS[0].folder;
}

function formatTimeSec(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function RecitersPage({
  onNavigate,
  initialReciterId,
  onSelectReciterRoute,
  onOpenMemorize,
  onOpenTafsir,
}: RecitersPageProps) {
  const { user, settings, saveSettings } = useAuth();

  const [quran, setQuran] = useState<VerifiedQuranState | null>(null);
  const [quranError, setQuranError] = useState<string | null>(null);

  const [activeReciterId, setActiveReciterId] = useState<string | null>(
    initialReciterId && getReciterById(initialReciterId) ? initialReciterId : null,
  );
  const [reciterSearch, setReciterSearch] = useState('');
  const [surahSearch, setSurahSearch] = useState('');

  // Preferred reciter state (Firestore synced when signed in & verified)
  const [localPreferredFolder, setLocalPreferredFolder] = useState<string>(readLocalPreferredFolder);
  const [prefMsg, setPrefMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [savingPref, setSavingPref] = useState(false);

  // Live surah availability check per reciter
  const [availability, setAvailability] = useState<LiveSurahAvailability | null>(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);

  // Offline downloads & storage
  const [offlineList, setOfflineList] = useState<OfflineSurahMeta[]>([]);
  const [storageEst, setStorageEst] = useState<{ usage: number | null; quota: number | null }>({
    usage: null,
    quota: null,
  });
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<{ loaded: number; total: number | null }>({
    loaded: 0,
    total: null,
  });
  const [downloadMsg, setDownloadMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const downloadAbortRef = useRef<AbortController | null>(null);

  // Audio player state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const [playbackMode, setPlaybackMode] = useState<PlaybackMode>('surah');
  const [surahNumber, setSurahNumber] = useState<number>(1);
  const [surahVerified, setSurahVerified] = useState<boolean | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [audioLoading, setAudioLoading] = useState<boolean>(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [playingFromOffline, setPlayingFromOffline] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [volume, setVolume] = useState<number>(1);
  const [muted, setMuted] = useState<boolean>(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);

  // Repeat controls
  const [surahRepeatMode, setSurahRepeatMode] = useState<SurahRepeatMode>('auto_next');
  const [rangeStart, setRangeStart] = useState<number>(1);
  const [rangeEnd, setRangeEnd] = useState<number>(7);
  const [activeAyah, setActiveAyah] = useState<number>(1);
  const [repeatPerAyah, setRepeatPerAyah] = useState<number>(1);
  const [repeatRange, setRepeatRange] = useState<boolean>(false);
  const ayahRepeatCounterRef = useRef<number>(1);
  const hasLoadedSourceRef = useRef<boolean>(false);

  const preferredFolder = settings?.preferredReciter || localPreferredFolder;

  // Sync external route param
  useEffect(() => {
    if (initialReciterId && getReciterById(initialReciterId)) {
      setActiveReciterId(initialReciterId);
    } else if (initialReciterId === null) {
      setActiveReciterId(null);
    }
  }, [initialReciterId]);

  const activeReciter: ReciterSpec | null = useMemo(
    () => (activeReciterId ? getReciterById(activeReciterId) ?? null : null),
    [activeReciterId],
  );

  // Load verified Quran bundle
  useEffect(() => {
    let active = true;
    loadVerifiedQuran()
      .then((state) => {
        if (!active) return;
        setQuran(state);
        setQuranError(null);
      })
      .catch((err) => {
        if (!active) return;
        setQuranError(err instanceof Error ? err.message : 'تعذر التحقق من نص القرآن.');
      });
    return () => {
      active = false;
    };
  }, []);

  const refreshOfflineState = useCallback(async () => {
    try {
      const [items, est] = await Promise.all([listOfflineSurahs(), getBrowserStorageEstimate()]);
      setOfflineList(items);
      setStorageEst(est);
    } catch {
      // IndexedDB unavailable in restricted contexts
    }
  }, []);

  useEffect(() => {
    void refreshOfflineState();
  }, [refreshOfflineState]);

  const offlineMap = useMemo(() => {
    const map = new Map<string, OfflineSurahMeta>();
    for (const item of offlineList) map.set(item.key, item);
    return map;
  }, [offlineList]);

  const totalOfflineBytes = useMemo(
    () => offlineList.reduce((acc, item) => acc + item.sizeBytes, 0),
    [offlineList],
  );

  // Verify live surah availability for selected reciter
  useEffect(() => {
    if (!activeReciter) {
      setAvailability(null);
      setAvailabilityError(null);
      return;
    }
    let active = true;
    setAvailabilityLoading(true);
    setAvailabilityError(null);
    fetchReciterSurahAvailability(activeReciter)
      .then((res) => {
        if (!active) return;
        setAvailability(res);
      })
      .catch((err) => {
        if (!active) return;
        setAvailability(null);
        setAvailabilityError(
          err instanceof Error
            ? err.message
            : 'تعذر التحقق الحي من قائمة السور المتاحة لهذا القارئ.',
        );
      })
      .finally(() => {
        if (active) setAvailabilityLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeReciter]);

  const currentSurah = useMemo(
    () => quran?.bundle.surahs.find((s) => s.number === surahNumber) ?? null,
    [quran, surahNumber],
  );

  // Verify surah SHA-256 before showing ayahs in ayah-sync mode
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

  const revokeObjectUrl = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  };

  const stopPlayback = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
    }
    revokeObjectUrl();
    hasLoadedSourceRef.current = false;
    setIsPlaying(false);
    setAudioLoading(false);
    setPlayingFromOffline(false);
    setCurrentTime(0);
    setDuration(0);
  }, []);

  useEffect(() => () => {
    downloadAbortRef.current?.abort();
    stopPlayback();
  }, [stopPlayback]);

  // Apply volume, mute, playbackRate
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = muted ? 0 : volume;
      audioRef.current.muted = muted;
    }
  }, [volume, muted]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const isSurahAvailable = useCallback(
    (sNum: number): boolean => {
      if (!activeReciter) return false;
      if (offlineMap.has(offlineSurahKey(activeReciter.id, sNum))) return true;
      if (!availability) return false;
      return availability.availableSurahs.includes(sNum);
    },
    [activeReciter, availability, offlineMap],
  );

  const playFullSurah = useCallback(
    async (sNum: number) => {
      if (!activeReciter || !audioRef.current) return;
      if (!isSurahAvailable(sNum)) {
        setAudioError('هذه السورة غير مؤكدة التوفر لهذا القارئ حاليًا.');
        return;
      }
      setAudioError(null);
      setAudioLoading(true);
      setSurahNumber(sNum);
      setPlaybackMode('surah');
      revokeObjectUrl();

      try {
        const offlineBlob = await getOfflineSurahBlob(activeReciter.id, sNum);
        const audio = audioRef.current;
        if (!audio) return;

        if (offlineBlob) {
          const url = URL.createObjectURL(offlineBlob);
          objectUrlRef.current = url;
          audio.src = url;
          setPlayingFromOffline(true);
        } else {
          audio.src = buildFullSurahUrl(activeReciter, sNum);
          setPlayingFromOffline(false);
        }
        audio.playbackRate = playbackRate;
        audio.volume = muted ? 0 : volume;
        hasLoadedSourceRef.current = true;
        await audio.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
        setAudioError('تعذر تشغيل التلاوة. تحقق من الاتصال بالإنترنت أو جرّب تشغيل سورة منزّلة محليًا.');
      } finally {
        setAudioLoading(false);
      }
    },
    [activeReciter, isSurahAvailable, muted, playbackRate, volume],
  );

  const playAyahNumber = useCallback(
    async (sNum: number, aNum: number) => {
      if (!activeReciter || !audioRef.current) return;
      setAudioError(null);
      setAudioLoading(true);
      setSurahNumber(sNum);
      setActiveAyah(aNum);
      setPlaybackMode('ayah');
      setPlayingFromOffline(false);
      revokeObjectUrl();

      try {
        const audio = audioRef.current;
        audio.src = buildEveryAyahUrl(activeReciter.folder, sNum, aNum);
        audio.playbackRate = playbackRate;
        audio.volume = muted ? 0 : volume;
        hasLoadedSourceRef.current = true;
        await audio.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
        setAudioError('تعذر تشغيل الآية من EveryAyah.com. تحقق من الاتصال بالإنترنت.');
      } finally {
        setAudioLoading(false);
      }
    },
    [activeReciter, muted, playbackRate, volume],
  );

  const handleTogglePlayPause = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !activeReciter) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
      return;
    }
    if (hasLoadedSourceRef.current && audio.src) {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        setAudioError('تعذر استكمال التشغيل.');
      }
    } else if (playbackMode === 'ayah') {
      ayahRepeatCounterRef.current = 1;
      await playAyahNumber(surahNumber, activeAyah);
    } else {
      await playFullSurah(surahNumber);
    }
  }, [activeAyah, activeReciter, isPlaying, playAyahNumber, playFullSurah, playbackMode, surahNumber]);

  const handleStepSurah = useCallback(
    (delta: 1 | -1) => {
      if (!quran || !activeReciter) return;
      let candidate = surahNumber + delta;
      while (candidate >= 1 && candidate <= 114) {
        if (playbackMode === 'ayah' || isSurahAvailable(candidate)) {
          const target = quran.bundle.surahs.find((s) => s.number === candidate);
          setSurahNumber(candidate);
          setRangeStart(1);
          setRangeEnd(Math.min(target?.numberOfAyahs ?? 7, 7));
          setActiveAyah(1);
          ayahRepeatCounterRef.current = 1;
          if (playbackMode === 'ayah') {
            void playAyahNumber(candidate, 1);
          } else {
            void playFullSurah(candidate);
          }
          return;
        }
        candidate += delta;
      }
    },
    [activeReciter, isSurahAvailable, playAyahNumber, playFullSurah, playbackMode, quran, surahNumber],
  );

  const handleAudioEnded = useCallback(() => {
    if (playbackMode === 'surah') {
      if (surahRepeatMode === 'repeat_one') {
        void playFullSurah(surahNumber);
      } else if (surahRepeatMode === 'auto_next' && surahNumber < 114) {
        handleStepSurah(1);
      } else {
        setIsPlaying(false);
      }
      return;
    }

    // Verse-by-verse mode
    if (ayahRepeatCounterRef.current < repeatPerAyah) {
      ayahRepeatCounterRef.current += 1;
      void playAyahNumber(surahNumber, activeAyah);
      return;
    }
    ayahRepeatCounterRef.current = 1;
    if (activeAyah < rangeEnd) {
      void playAyahNumber(surahNumber, activeAyah + 1);
    } else if (repeatRange) {
      void playAyahNumber(surahNumber, rangeStart);
    } else {
      setIsPlaying(false);
    }
  }, [
    activeAyah,
    handleStepSurah,
    playAyahNumber,
    playFullSurah,
    playbackMode,
    rangeEnd,
    rangeStart,
    repeatPerAyah,
    repeatRange,
    surahNumber,
    surahRepeatMode,
  ]);

  // Media Session API for lock-screen / background playback controls where supported
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !activeReciter || !currentSurah) {
      return;
    }
    const ms = navigator.mediaSession;
    try {
      ms.metadata = new MediaMetadata({
        title:
          playbackMode === 'ayah'
            ? `${currentSurah.name} — الآية ${activeAyah}`
            : currentSurah.name,
        artist: activeReciter.nameAr,
        album: `HIFZ by AMIR · ${activeReciter.narrationAr}`,
      });
      ms.setActionHandler('play', () => void handleTogglePlayPause());
      ms.setActionHandler('pause', () => void handleTogglePlayPause());
      ms.setActionHandler('previoustrack', () => handleStepSurah(-1));
      ms.setActionHandler('nexttrack', () => handleStepSurah(1));
      ms.setActionHandler('seekto', (details) => {
        if (audioRef.current && typeof details.seekTime === 'number') {
          audioRef.current.currentTime = details.seekTime;
          setCurrentTime(details.seekTime);
        }
      });
    } catch {
      // Ignore browsers that restrict Media Session actions
    }
  }, [activeAyah, activeReciter, currentSurah, handleStepSurah, handleTogglePlayPause, playbackMode]);

  const handleSetPreferredReciter = async (reciter: ReciterSpec) => {
    setSavingPref(true);
    setPrefMsg(null);
    setLocalPreferredFolder(reciter.folder);
    try {
      localStorage.setItem(PREF_RECITER_STORAGE_KEY, reciter.folder);
    } catch {
      // ignore storage errors
    }

    if (!user) {
      setPrefMsg({
        type: 'ok',
        text: `تم حفظ ${reciter.nameAr} محليًا. سجّل الدخول لمزامنة قارئك المفضل عبر أجهزتك.`,
      });
      setSavingPref(false);
      return;
    }
    if (!user.emailVerified) {
      setPrefMsg({
        type: 'err',
        text: 'تم الحفظ محليًا فقط؛ وثّق بريدك الإلكتروني لمزامنة القارئ المفضل في حسابك.',
      });
      setSavingPref(false);
      return;
    }
    try {
      await saveSettings({ preferredReciter: reciter.folder });
      setPrefMsg({
        type: 'ok',
        text: `تم حفظ ${reciter.nameAr} كقارئ مفضل في حسابك.`,
      });
    } catch {
      setPrefMsg({
        type: 'err',
        text: 'تعذر حفظ القارئ المفضل في قاعدة البيانات حاليًا. تم حفظه محليًا مؤقتًا.',
      });
    } finally {
      setSavingPref(false);
    }
  };

  const handleDownloadSurah = async (sNum: number, sName: string) => {
    if (!activeReciter) return;
    if (!isSurahAvailable(sNum)) {
      setDownloadMsg({ type: 'err', text: 'لا يمكن تنزيل سورة غير مؤكدة التوفر من المصدر.' });
      return;
    }
    downloadAbortRef.current?.abort();
    const controller = new AbortController();
    downloadAbortRef.current = controller;
    const key = offlineSurahKey(activeReciter.id, sNum);

    setDownloadingKey(key);
    setDownloadProgress({ loaded: 0, total: null });
    setDownloadMsg(null);

    try {
      const meta = await downloadAndSaveOfflineSurah({
        reciterId: activeReciter.id,
        reciterNameAr: activeReciter.nameAr,
        surahNumber: sNum,
        surahNameAr: sName,
        sourceUrl: buildFullSurahUrl(activeReciter, sNum),
        signal: controller.signal,
        onProgress: (loaded, total) => setDownloadProgress({ loaded, total }),
      });
      await refreshOfflineState();
      setDownloadMsg({
        type: 'ok',
        text: `تم تنزيل ${sName} (${formatBytesAr(meta.sizeBytes)}) للاستماع بدون إنترنت.`,
      });
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        setDownloadMsg({ type: 'err', text: 'تم إلغاء التنزيل.' });
      } else {
        setDownloadMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'تعذر تنزيل السورة.',
        });
      }
    } finally {
      setDownloadingKey(null);
      downloadAbortRef.current = null;
    }
  };

  const handleDeleteOffline = async (key: string) => {
    await deleteOfflineSurah(key);
    await refreshOfflineState();
  };

  const handleClearAllOffline = async () => {
    await clearAllOfflineSurahs();
    await refreshOfflineState();
    setDownloadMsg({ type: 'ok', text: 'تم حذف جميع السور المنزّلة محليًا وتحرير المساحة.' });
  };

  const openReciterPage = (id: string) => {
    stopPlayback();
    setActiveReciterId(id);
    setSurahSearch('');
    setPrefMsg(null);
    setDownloadMsg(null);
    onSelectReciterRoute?.(id);
  };

  const backToDirectory = () => {
    stopPlayback();
    setActiveReciterId(null);
    setPrefMsg(null);
    setDownloadMsg(null);
    onSelectReciterRoute?.(null);
  };

  const filteredReciters = useMemo(() => {
    const q = normalizeArabicSearch(reciterSearch);
    if (!q) return VERIFIED_RECITERS;
    return VERIFIED_RECITERS.filter((r) =>
      normalizeArabicSearch(`${r.nameAr} ${r.fullNameAr} ${r.countryAr} ${r.narrationAr}`).includes(q),
    );
  }, [reciterSearch]);

  const filteredSurahs = useMemo(() => {
    if (!quran) return [];
    const q = normalizeArabicSearch(surahSearch);
    if (!q) return quran.bundle.surahs;
    return quran.bundle.surahs.filter(
      (s) => String(s.number) === q || normalizeArabicSearch(s.name).includes(q),
    );
  }, [quran, surahSearch]);

  const selectedRangeAyahs = useMemo(() => {
    if (!currentSurah) return [];
    const s = Math.max(1, Math.min(rangeStart, currentSurah.numberOfAyahs));
    const e = Math.max(s, Math.min(rangeEnd, currentSurah.numberOfAyahs));
    return currentSurah.ayahs.filter((a) => a.number >= s && a.number <= e);
  }, [currentSurah, rangeEnd, rangeStart]);

  const reciterOfflineItems = useMemo(
    () => (activeReciter ? offlineList.filter((i) => i.reciterId === activeReciter.id) : []),
    [activeReciter, offlineList],
  );

  // Shared audio element mounted once
  const audioEl = (
    <audio
      ref={audioRef}
      preload="none"
      onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
      onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
      onDurationChange={(e) => setDuration(e.currentTarget.duration || 0)}
      onEnded={handleAudioEnded}
      onPause={() => setIsPlaying(false)}
      onPlay={() => setIsPlaying(true)}
    />
  );

  if (quranError) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <div className="rounded-xl border border-red-300 bg-red-50 p-8 text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
            <div>
              <h1 className="font-editorial text-2xl font-bold">تعذر تحميل بيانات السور</h1>
              <p className="mt-2 text-sm leading-7">{quranError}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ===================== VIEW 1: RECITERS DIRECTORY =====================
  if (!activeReciter) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        {audioEl}

        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E2DA] pb-6 dark:border-[#28332F]">
          <div className="max-w-3xl">
            <p className="text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">
              القراء والتلاوات القرآنية · رواية حفص عن عاصم · تسجيلات حقيقية ومجانية بالكامل
            </p>
            <h1 className="mt-1.5 font-editorial text-3xl font-bold text-[#1E2421] sm:text-4xl dark:text-[#EDF1EE]">
              القراء والتلاوات القرآنية
            </h1>
            <p className="mt-2 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
              اختر قارئك لفتح صفحته المستقلة والاستماع إلى السور كاملة أو مرتبطةً بآيات المصحف المعتمد، مع خيار التنزيل
              المحلي للاستماع بدون إنترنت دون استخدام أي أصوات مولّدة بالذكاء الاصطناعي.
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B746F] dark:text-[#86948C]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={reciterSearch}
              onChange={(e) => setReciterSearch(e.target.value)}
              placeholder="ابحث باسم القارئ أو الدولة"
              className="h-10 w-full rounded-lg border border-[#D4CFC3] bg-white pr-9 pl-3 text-sm dark:border-[#2E3B36] dark:bg-[#18201D]"
            />
          </div>
        </div>

        {/* Offline storage summary bar */}
        <section className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E2DA] bg-white px-5 py-3.5 text-xs dark:border-[#28332F] dark:bg-[#18201D]">
          <div className="flex flex-wrap items-center gap-2 text-[#4C5550] dark:text-[#A3B0A9]">
            <HardDrive className="h-4 w-4 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
            <span className="tabular-nums">
              السور المنزّلة بدون إنترنت: <strong>{offlineList.length}</strong> سورة · المساحة المستخدمة:{' '}
              <strong>{formatBytesAr(totalOfflineBytes)}</strong>
              {storageEst.quota !== null && (
                <span> (الحصة التقديرية للمتصفح: {formatBytesAr(storageEst.quota)})</span>
              )}
            </span>
          </div>

          {offlineList.length > 0 && (
            <button
              type="button"
              onClick={() => void handleClearAllOffline()}
              className="inline-flex items-center gap-1 font-medium text-red-700 cursor-pointer hover:underline dark:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>حذف كل التنزيلات</span>
            </button>
          )}
        </section>

        {/* Reciters Grid */}
        <section className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {filteredReciters.map((reciter) => {
            const isPreferred = preferredFolder === reciter.folder;
            const downloadedCount = offlineList.filter((i) => i.reciterId === reciter.id).length;

            return (
              <article
                key={reciter.id}
                className="flex flex-col justify-between rounded-xl border border-[#E5E2DA] bg-white p-5 transition-colors hover:border-[#1B5E4A]/50 dark:border-[#28332F] dark:bg-[#18201D] dark:hover:border-[#4DA88A]/50"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-medium text-[#9C7A3C] dark:text-[#C5A059]">
                      {reciter.countryAr} · {reciter.narrationAr}
                    </span>
                    <button
                      type="button"
                      disabled={savingPref}
                      onClick={() => void handleSetPreferredReciter(reciter)}
                      aria-label={isPreferred ? 'القارئ المفضل الحالي' : `تعيين ${reciter.nameAr} كقارئ مفضل`}
                      title={isPreferred ? 'القارئ المفضل' : 'تعيين كقارئ مفضل'}
                      className={`p-1 cursor-pointer transition-colors ${
                        isPreferred
                          ? 'text-[#9C7A3C] dark:text-[#C5A059]'
                          : 'text-[#8C9690] hover:text-[#9C7A3C] dark:text-[#6B7A72]'
                      }`}
                    >
                      <Star className={`h-4 w-4 ${isPreferred ? 'fill-current' : ''}`} aria-hidden="true" />
                    </button>
                  </div>

                  <h2 className="mt-2 font-editorial text-xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
                    {reciter.nameAr}
                  </h2>
                  <p className="mt-1.5 text-xs leading-6 text-[#5A635E] dark:text-[#9BA8A1] line-clamp-3">
                    {reciter.bioAr}
                  </p>

                  <p className="mt-3 text-[11px] text-[#6B746F] tabular-nums dark:text-[#86948C]">
                    المصحف المرتل · حتى {reciter.expectedSurahCount} سورة
                    {downloadedCount > 0 ? ` · منزّل ${downloadedCount}` : ''}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => openReciterPage(reciter.id)}
                  className="mt-5 inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#1B5E4A] px-4 text-xs font-medium text-white cursor-pointer transition-colors hover:bg-[#144838] dark:bg-[#2F7D63] dark:hover:bg-[#266852]"
                >
                  <Headphones className="h-4 w-4" aria-hidden="true" />
                  <span>فتح صفحة القارئ</span>
                </button>
              </article>
            );
          })}
        </section>

        {prefMsg && (
          <p
            className={`mt-5 rounded-lg border px-4 py-3 text-xs ${
              prefMsg.type === 'ok'
                ? 'border-[#1B5E4A]/30 bg-[#EEF4F1] text-[#144838] dark:border-[#4DA88A]/40 dark:bg-[#192822] dark:text-[#A3DCC7]'
                : 'border-[#B45309]/30 bg-[#FEF6EE] text-[#854D0E] dark:bg-[#241B12] dark:text-[#FCD34D]'
            }`}
          >
            {prefMsg.text}
          </p>
        )}

        {/* Transparent licensing & usage rights note */}
        <section className="mt-8 rounded-xl border border-[#E5E2DA] bg-white p-6 dark:border-[#28332F] dark:bg-[#18201D]">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
            <div className="space-y-1.5 text-xs leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
              <h3 className="text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
                مصادر التلاوات وحقوق الاستخدام
              </h3>
              <p>
                تُجلب جميع التلاوات الصوتية مباشرة من منصتَي{' '}
                <a href="https://mp3quran.net" target="_blank" rel="noopener noreferrer" className="underline">
                  MP3Quran.net
                </a>{' '}
                (للسور الكاملة) و{' '}
                <a href="https://everyayah.com" target="_blank" rel="noopener noreferrer" className="underline">
                  EveryAyah.com
                </a>{' '}
                (للتلاوة آيةً بآية المرتبطة بنص المصحف المعتمد)، دون أي أصوات مولّدة بالذكاء الاصطناعي.
              </p>
              <p>
                تُوفّر هذه المنصات التسجيلات مجانًا للاستخدام التعليمي وغير التجاري؛ وتظل الحقوق الأصلية والمعنوية محفوظة للقراء
                والجهات المنتجة. كما يُفحص توفر كل سورة مباشرةً من واجهة المصدر قبل إتاحة تشغيلها أو تنزيلها.
              </p>
            </div>
          </div>
        </section>
      </div>
    );
  }

  // ===================== VIEW 2: INDIVIDUAL RECITER PAGE =====================
  const isPreferredReciter = preferredFolder === activeReciter.folder;
  const surahAvailStatus = isSurahAvailable(surahNumber);
  const activeKey = offlineSurahKey(activeReciter.id, surahNumber);
  const isActiveDownloaded = offlineMap.has(activeKey);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      {audioEl}

      {/* Top back bar & Reciter header */}
      <button
        type="button"
        onClick={backToDirectory}
        className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-medium text-[#4C5550] cursor-pointer hover:text-[#1B5E4A] dark:text-[#A3B0A9] dark:hover:text-[#4DA88A]"
      >
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
        <span>العودة إلى قائمة القراء</span>
      </button>

      <header className="mt-3 flex flex-wrap items-start justify-between gap-4 border-b border-[#E5E2DA] pb-6 dark:border-[#28332F]">
        <div className="max-w-3xl">
          <p className="text-xs font-medium text-[#9C7A3C] dark:text-[#C5A059]">
            {activeReciter.countryAr} · {activeReciter.narrationAr} · المصحف المرتل
          </p>
          <h1 className="mt-1.5 font-editorial text-3xl font-bold text-[#1E2421] sm:text-4xl dark:text-[#EDF1EE]">
            {activeReciter.nameAr}
          </h1>
          <p className="mt-1 text-xs text-[#6B746F] dark:text-[#86948C]">{activeReciter.fullNameAr}</p>
          <p className="mt-2.5 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">{activeReciter.bioAr}</p>
          <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
            {availabilityLoading ? (
              <span className="text-[#5A635E] dark:text-[#9BA8A1]">جاري التحقق الحي من السور المتاحة من المصدر...</span>
            ) : availability ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#1B5E4A] tabular-nums dark:text-[#4DA88A]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>
                  تم التحقق: {availability.surahTotal} سورة متاحة ({availability.moshafName})
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#854D0E] dark:text-[#FCD34D]">
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                <span>{availabilityError || 'المصدر غير متاح حاليًا للتحقق — تعمل السور المنزّلة محليًا فقط.'}</span>
              </span>
            )}
            {activeReciter.sources.map((s) => (
              <a
                key={s.name}
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#5A635E] underline hover:text-[#1B5E4A] dark:text-[#9BA8A1] dark:hover:text-[#4DA88A]"
              >
                <span>{s.name}</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={savingPref}
            onClick={() => void handleSetPreferredReciter(activeReciter)}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-4 text-xs font-medium cursor-pointer disabled:opacity-60 ${
              isPreferredReciter
                ? 'border-[#9C7A3C] bg-[#FBF6EC] text-[#7D5E26] dark:border-[#C5A059] dark:bg-[#272116] dark:text-[#E5C98B]'
                : 'border-[#D4CFC3] bg-white text-[#1E2421] hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:bg-[#18201D] dark:text-[#EDF1EE]'
            }`}
          >
            <Star className={`h-4 w-4 ${isPreferredReciter ? 'fill-current' : ''}`} aria-hidden="true" />
            <span>{isPreferredReciter ? 'قارئك المفضل' : 'تعيين كقارئ مفضل'}</span>
          </button>
        </div>
      </header>

      {prefMsg && (
        <p
          className={`mt-4 rounded-lg border px-4 py-2.5 text-xs ${
            prefMsg.type === 'ok'
              ? 'border-[#1B5E4A]/30 bg-[#EEF4F1] text-[#144838] dark:border-[#4DA88A]/40 dark:bg-[#192822] dark:text-[#A3DCC7]'
              : 'border-[#B45309]/30 bg-[#FEF6EE] text-[#854D0E] dark:bg-[#241B12] dark:text-[#FCD34D]'
          }`}
        >
          {prefMsg.text}{' '}
          {!user && (
            <button type="button" onClick={() => onNavigate('auth')} className="underline font-medium cursor-pointer">
              تسجيل الدخول
            </button>
          )}
        </p>
      )}

      {/* Main Player Card */}
      <section className="mt-6 rounded-xl border border-[#E5E2DA] bg-white p-5 sm:p-6 dark:border-[#28332F] dark:bg-[#18201D]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">
              {playbackMode === 'surah' ? 'تشغيل السورة كاملة' : 'تشغيل مرتبط بآيات المصحف المعتمد'}
              {playingFromOffline && ' · يعمل محليًا بدون إنترنت'}
            </p>
            <h2 className="mt-1 font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
              {currentSurah ? `${currentSurah.name} (${currentSurah.number})` : `السورة ${surahNumber}`}
              {playbackMode === 'ayah' && ` — الآية ${activeAyah}`}
            </h2>
          </div>

          {/* Mode Toggle */}
          <div className="flex items-center gap-1 rounded-lg bg-[#F1EFE9] p-1 dark:bg-[#111614]">
            <button
              type="button"
              onClick={() => {
                stopPlayback();
                setPlaybackMode('surah');
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                playbackMode === 'surah'
                  ? 'bg-white text-[#1E2421] dark:bg-[#24302B] dark:text-[#EDF1EE]'
                  : 'text-[#5A635E] dark:text-[#9BA8A1]'
              }`}
            >
              السورة كاملة
            </button>
            <button
              type="button"
              onClick={() => {
                stopPlayback();
                setPlaybackMode('ayah');
                setActiveAyah(rangeStart);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                playbackMode === 'ayah'
                  ? 'bg-white text-[#1E2421] dark:bg-[#24302B] dark:text-[#EDF1EE]'
                  : 'text-[#5A635E] dark:text-[#9BA8A1]'
              }`}
            >
              مرتبط بالآيات
            </button>
          </div>
        </div>

        {/* Seek bar */}
        <div className="mt-5">
          <input
            type="range"
            min={0}
            max={duration || 100}
            step={0.5}
            value={Math.min(currentTime, duration || 100)}
            onChange={(e) => {
              const t = Number(e.target.value);
              if (audioRef.current) audioRef.current.currentTime = t;
              setCurrentTime(t);
            }}
            aria-label="موضع التشغيل"
            className="w-full accent-[#1B5E4A] dark:accent-[#4DA88A] cursor-pointer"
          />
          <div className="mt-1 flex justify-between text-[11px] font-mono tabular-nums text-[#6B746F] dark:text-[#86948C]">
            <span>{formatTimeSec(currentTime)}</span>
            <span>{duration > 0 ? formatTimeSec(duration) : '--:--'}</span>
          </div>
        </div>

        {/* Primary Transport + Volume + Speed */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleStepSurah(-1)}
              disabled={surahNumber <= 1}
              aria-label="السورة السابقة"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#D4CFC3] cursor-pointer disabled:opacity-40 hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:hover:bg-[#222D28]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              disabled={audioLoading}
              onClick={() => void handleTogglePlayPause()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#1B5E4A] px-5 text-sm font-medium text-white cursor-pointer hover:bg-[#144838] disabled:opacity-60 dark:bg-[#2F7D63] dark:hover:bg-[#266852]"
            >
              {isPlaying ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
              <span>{audioLoading ? 'جاري التحميل...' : isPlaying ? 'إيقاف مؤقت' : 'تشغيل / استكمال'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleStepSurah(1)}
              disabled={surahNumber >= 114}
              aria-label="السورة التالية"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#D4CFC3] cursor-pointer disabled:opacity-40 hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:hover:bg-[#222D28]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            {playbackMode === 'surah' && currentSurah && surahAvailStatus && !isActiveDownloaded && (
              <button
                type="button"
                disabled={downloadingKey !== null}
                onClick={() => void handleDownloadSurah(currentSurah.number, currentSurah.name)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4CFC3] px-3.5 text-xs font-medium cursor-pointer hover:bg-[#F3F2ED] disabled:opacity-60 dark:border-[#2E3B36] dark:hover:bg-[#222D28]"
              >
                <Download className="h-4 w-4 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
                <span>تنزيل بدون إنترنت</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Volume */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'إلغاء كتم الصوت' : 'كتم الصوت'}
                className="flex h-8 w-8 items-center justify-center rounded border border-[#D4CFC3] cursor-pointer dark:border-[#2E3B36]"
              >
                {muted || volume === 0 ? (
                  <VolumeX className="h-4 w-4 text-[#5A635E]" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVolume(v);
                  if (v > 0 && muted) setMuted(false);
                }}
                aria-label="مستوى الصوت"
                className="w-24 accent-[#1B5E4A] dark:accent-[#4DA88A] cursor-pointer"
              />
            </div>

            {/* Playback Speed */}
            <label className="inline-flex items-center gap-1.5 text-xs text-[#4C5550] dark:text-[#A3B0A9]">
              <span>السرعة</span>
              <select
                value={playbackRate}
                onChange={(e) => setPlaybackRate(Number(e.target.value))}
                className="h-8 rounded border border-[#D4CFC3] bg-white px-2 text-xs tabular-nums dark:border-[#2E3B36] dark:bg-[#18201D]"
              >
                {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((r) => (
                  <option key={r} value={r}>
                    {r}×
                  </option>
                ))}
              </select>
            </label>

            {/* Repeat options */}
            {playbackMode === 'surah' ? (
              <label className="inline-flex items-center gap-1.5 text-xs text-[#4C5550] dark:text-[#A3B0A9]">
                <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                <select
                  value={surahRepeatMode}
                  onChange={(e) => setSurahRepeatMode(e.target.value as SurahRepeatMode)}
                  className="h-8 rounded border border-[#D4CFC3] bg-white px-2 text-xs dark:border-[#2E3B36] dark:bg-[#18201D]"
                >
                  <option value="off">بدون تكرار</option>
                  <option value="repeat_one">تكرار السورة</option>
                  <option value="auto_next">تشغيل التالية تلقائيًا</option>
                </select>
              </label>
            ) : (
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#4C5550] dark:text-[#A3B0A9]">
                <label className="inline-flex items-center gap-1">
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
                      : 'border-[#D4CFC3] dark:border-[#2E3B36]'
                  }`}
                >
                  <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>تكرار المجموعة</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Cross-links & lock-screen playback note */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EAE7DF] pt-3.5 text-xs dark:border-[#25302C]">
          <div className="flex flex-wrap items-center gap-4">
            {onOpenMemorize && (
              <button
                type="button"
                onClick={() => onOpenMemorize(surahNumber, playbackMode === 'ayah' ? activeAyah : 1)}
                className="inline-flex items-center gap-1 font-medium text-[#1B5E4A] hover:underline cursor-pointer dark:text-[#4DA88A]"
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>افتح في قسم الحفظ</span>
              </button>
            )}
            {onOpenTafsir && (
              <button
                type="button"
                onClick={() => onOpenTafsir(surahNumber, playbackMode === 'ayah' ? activeAyah : 1)}
                className="inline-flex items-center gap-1 font-medium text-[#9C7A3C] hover:underline cursor-pointer dark:text-[#C5A059]"
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>تفسير السورة</span>
              </button>
            )}
          </div>

          <span className="text-[11px] text-[#6B746F] dark:text-[#86948C]">
            يدعم التحكم من شاشة القفل (Media Session API) حسب دعم المتصفح والجهاز.
          </span>
        </div>

        {audioError && (
          <p className="mt-3 rounded-lg border border-[#B45309]/30 bg-[#FEF6EE] px-4 py-2.5 text-xs text-[#854D0E] dark:bg-[#241B12] dark:text-[#FCD34D]">
            {audioError}
          </p>
        )}

        {downloadMsg && (
          <p
            className={`mt-3 rounded-lg border px-4 py-2.5 text-xs ${
              downloadMsg.type === 'ok'
                ? 'border-[#1B5E4A]/30 bg-[#EEF4F1] text-[#144838] dark:border-[#4DA88A]/40 dark:bg-[#192822] dark:text-[#A3DCC7]'
                : 'border-[#B45309]/30 bg-[#FEF6EE] text-[#854D0E] dark:bg-[#241B12] dark:text-[#FCD34D]'
            }`}
          >
            {downloadMsg.text}
          </p>
        )}

        {downloadingKey && (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-[#1B5E4A]/30 bg-[#EEF4F1] px-4 py-2.5 text-xs text-[#144838] dark:border-[#4DA88A]/40 dark:bg-[#192822] dark:text-[#A3DCC7]">
            <span className="tabular-nums">
              جاري التنزيل: {formatBytesAr(downloadProgress.loaded)}
              {downloadProgress.total
                ? ` / ${formatBytesAr(downloadProgress.total)} (${Math.min(
                    100,
                    Math.round((downloadProgress.loaded / downloadProgress.total) * 100),
                  )}%)`
                : ''}
            </span>
            <button
              type="button"
              onClick={() => downloadAbortRef.current?.abort()}
              className="inline-flex items-center gap-1 font-medium text-red-700 cursor-pointer hover:underline dark:text-red-400"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>إلغاء</span>
            </button>
          </div>
        )}
      </section>

      {/* Main Content Split: Surahs List + Verse Sync / Offline Panel */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Surah List */}
        <section className="lg:col-span-5">
          <div className="rounded-xl border border-[#E5E2DA] bg-white p-4 dark:border-[#28332F] dark:bg-[#18201D]">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E5E2DA] dark:border-[#28332F]">
              <h3 className="text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">سور القرآن (1–114)</h3>
              <span className="text-[11px] text-[#6B746F] tabular-nums dark:text-[#86948C]">
                محفوظ محليًا: {reciterOfflineItems.length}
              </span>
            </div>

            <div className="relative mt-3">
              <Search
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B746F]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={surahSearch}
                onChange={(e) => setSurahSearch(e.target.value)}
                placeholder="ابحث باسم السورة أو رقمها"
                className="h-9 w-full rounded-lg border border-[#D4CFC3] bg-transparent pr-9 pl-3 text-xs dark:border-[#2E3B36]"
              />
            </div>

            <div className="mt-3 max-h-[560px] space-y-1.5 overflow-y-auto pl-1">
              {filteredSurahs.map((s) => {
                const active = s.number === surahNumber;
                const avail = isSurahAvailable(s.number);
                const key = offlineSurahKey(activeReciter.id, s.number);
                const offMeta = offlineMap.get(key);
                const isDownloadingThis = downloadingKey === key;

                return (
                  <div
                    key={s.number}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 transition-colors ${
                      active
                        ? 'border-[#1B5E4A] bg-[#EEF4F1] dark:border-[#4DA88A] dark:bg-[#192822]'
                        : 'border-transparent hover:bg-[#F7F6F2] dark:hover:bg-[#1F2925]'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={!avail && playbackMode === 'surah'}
                      onClick={() => {
                        setSurahNumber(s.number);
                        setRangeStart(1);
                        setRangeEnd(Math.min(s.numberOfAyahs, 7));
                        setActiveAyah(1);
                        ayahRepeatCounterRef.current = 1;
                        if (playbackMode === 'ayah') {
                          void playAyahNumber(s.number, 1);
                        } else {
                          void playFullSurah(s.number);
                        }
                      }}
                      className="min-w-0 flex-1 text-right cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <p className="text-sm font-medium text-[#1E2421] dark:text-[#EDF1EE] truncate">
                        <span className="font-mono text-xs text-[#6B746F] ml-1.5 tabular-nums">{s.number}.</span>
                        {s.name}
                      </p>
                      <p className="text-[11px] text-[#6B746F] tabular-nums dark:text-[#86948C]">
                        {s.numberOfAyahs} آية · {s.revelationType}
                        {!avail && playbackMode === 'surah' && !availabilityLoading && ' · غير متوفر من المصدر'}
                        {offMeta && ` · بدون إنترنت (${formatBytesAr(offMeta.sizeBytes)})`}
                      </p>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      {offMeta ? (
                        <button
                          type="button"
                          onClick={() => void handleDeleteOffline(key)}
                          title="حذف النسخة المحلية"
                          aria-label={`حذف ${s.name} من التخزين المحلي`}
                          className="p-1.5 text-[#1B5E4A] hover:text-red-600 cursor-pointer dark:text-[#4DA88A]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      ) : avail ? (
                        <button
                          type="button"
                          disabled={downloadingKey !== null}
                          onClick={() => void handleDownloadSurah(s.number, s.name)}
                          title="تنزيل للاستماع بدون إنترنت"
                          aria-label={`تنزيل ${s.name}`}
                          className="p-1.5 text-[#5A635E] hover:text-[#1B5E4A] cursor-pointer disabled:opacity-40 dark:text-[#9BA8A1]"
                        >
                          <Download className={`h-4 w-4 ${isDownloadingThis ? 'animate-pulse' : ''}`} aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right Panel: Ayah Sync View OR Storage/Rights Overview */}
        <section className="space-y-5 lg:col-span-7">
          {playbackMode === 'ayah' && currentSurah ? (
            <div className="rounded-xl border border-[#E5E2DA] bg-white p-5 sm:p-6 dark:border-[#28332F] dark:bg-[#18201D]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E2DA] pb-4 dark:border-[#28332F]">
                <div>
                  <h3 className="text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
                    آيات {currentSurah.name} المرتبطة بالتلاوة
                  </h3>
                  <p className="mt-0.5 text-[11px] text-[#6B746F] dark:text-[#86948C]">
                    نص Tanzil v{quran?.manifest.version} الموثّق ببصمة SHA-256 — انقر على أي آية للتشغيل الفوري
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <label className="flex items-center gap-1">
                    <span>من</span>
                    <input
                      type="number"
                      min={1}
                      max={currentSurah.numberOfAyahs}
                      value={rangeStart}
                      onChange={(e) => {
                        const v = Math.max(1, Math.min(currentSurah.numberOfAyahs, Number(e.target.value) || 1));
                        setRangeStart(v);
                        if (rangeEnd < v) setRangeEnd(v);
                      }}
                      className="h-8 w-16 rounded border border-[#D4CFC3] bg-transparent px-2 tabular-nums dark:border-[#2E3B36]"
                    />
                  </label>
                  <label className="flex items-center gap-1">
                    <span>إلى</span>
                    <input
                      type="number"
                      min={rangeStart}
                      max={currentSurah.numberOfAyahs}
                      value={rangeEnd}
                      onChange={(e) =>
                        setRangeEnd(Math.max(rangeStart, Math.min(currentSurah.numberOfAyahs, Number(e.target.value) || rangeStart)))
                      }
                      className="h-8 w-16 rounded border border-[#D4CFC3] bg-transparent px-2 tabular-nums dark:border-[#2E3B36]"
                    />
                  </label>
                </div>
              </div>

              {surahVerified === true ? (
                <div className="mt-4 max-h-[520px] space-y-3 overflow-y-auto pl-1">
                  {currentSurah.bismillah && rangeStart === 1 && (
                    <p className="text-center font-editorial text-xl text-[#1E2421] dark:text-[#EDF1EE]">
                      {currentSurah.bismillah}
                    </p>
                  )}
                  {selectedRangeAyahs.map((ayah) => {
                    const playingThis = activeAyah === ayah.number && isPlaying;
                    return (
                      <button
                        key={ayah.number}
                        type="button"
                        onClick={() => {
                          ayahRepeatCounterRef.current = 1;
                          void playAyahNumber(currentSurah.number, ayah.number);
                        }}
                        className={`w-full rounded-lg border px-4 py-3.5 text-right transition-colors cursor-pointer ${
                          playingThis || activeAyah === ayah.number
                            ? 'border-[#1B5E4A] bg-[#F3F8F5] dark:border-[#4DA88A] dark:bg-[#192822]'
                            : 'border-[#EAE7DF] hover:bg-[#FAF9F6] dark:border-[#25302C] dark:hover:bg-[#1E2724]'
                        }`}
                      >
                        <p className="font-editorial text-xl leading-[2.1] text-[#1E2421] sm:text-2xl dark:text-[#EDF1EE]" dir="rtl">
                          {ayah.text}{' '}
                          <span className="font-sans text-sm text-[#9C7A3C] tabular-nums dark:text-[#C5A059]">
                            ﴿{ayah.number}﴾
                          </span>
                        </p>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="py-10 text-center text-xs text-[#5A635E] dark:text-[#9BA8A1]">
                  {surahVerified === false ? 'أُوقف عرض الآيات لفشل التحقق الرقمي.' : 'جاري التحقق من بصمة السورة...'}
                </p>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-[#E5E2DA] bg-white p-6 dark:border-[#28332F] dark:bg-[#18201D]">
              <div className="flex items-center justify-between gap-2 border-b border-[#E5E2DA] pb-3 dark:border-[#28332F]">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
                  <WifiOff className="h-4 w-4 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
                  <span>التنزيلات المحلية للاستماع بدون إنترنت</span>
                </h3>
                <span className="text-xs text-[#6B746F] tabular-nums dark:text-[#86948C]">
                  {formatBytesAr(reciterOfflineItems.reduce((acc, i) => acc + i.sizeBytes, 0))}
                </span>
              </div>

              {reciterOfflineItems.length === 0 ? (
                <p className="mt-4 text-sm leading-7 text-[#5A635E] dark:text-[#9BA8A1]">
                  التنزيل اختياري تمامًا حفاظًا على مساحة جهازك. اضغط أيقونة التنزيل بجانب أي سورة من القائمة لحفظها محليًا في
                  متصفحك والاستماع إليها لاحقًا دون اتصال بالإنترنت.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-[#EAE7DF] dark:divide-[#25302C]">
                  {reciterOfflineItems.map((item) => (
                    <li key={item.key} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <button
                        type="button"
                        onClick={() => void playFullSurah(item.surahNumber)}
                        className="text-right cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]"
                      >
                        <span className="font-medium">
                          {item.surahNumber}. {item.surahNameAr}
                        </span>
                        <span className="mr-2 text-xs text-[#6B746F] tabular-nums">
                          {formatBytesAr(item.sizeBytes)}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteOffline(item.key)}
                        className="p-1.5 text-[#6B746F] hover:text-red-600 cursor-pointer"
                        aria-label={`حذف ${item.surahNameAr}`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <p className="mt-4 text-xs text-[#6B746F] tabular-nums dark:text-[#86948C]">
                إجمالي تخزين جميع القراء على هذا الجهاز: {formatBytesAr(totalOfflineBytes)}
                {storageEst.quota !== null && ` من أصل حصة تقديرية ${formatBytesAr(storageEst.quota)}`}.
              </p>
            </div>
          )}

          {/* Rights attribution card for this reciter */}
          <div className="rounded-xl border border-[#E5E2DA] bg-white p-5 text-xs leading-7 text-[#4C5550] dark:border-[#28332F] dark:bg-[#18201D] dark:text-[#A3B0A9]">
            <p className="font-semibold text-[#1E2421] dark:text-[#EDF1EE]">توثيق المصدر والحقوق</p>
            <p className="mt-1">{activeReciter.rightsNoteAr}</p>
          </div>
        </section>
      </div>
    </div>
  );
}
