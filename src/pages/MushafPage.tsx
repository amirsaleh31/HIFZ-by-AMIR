import {
  Bookmark,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  Download,
  Image as ImageIcon,
  List,
  Loader2,
  Moon,
  Pause,
  Play,
  ShieldAlert,
  SkipBack,
  SkipForward,
  Sun,
  Type,
  Volume2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MushafDownloadModal } from '../components/mushaf/MushafDownloadModal';
import { MushafImageViewer } from '../components/mushaf/MushafImageViewer';
import { MushafNavDrawer } from '../components/mushaf/MushafNavDrawer';
import { MushafTextViewer } from '../components/mushaf/MushafTextViewer';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { useAuth } from '../context/AuthContext';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import {
  VERIFIED_RECITERS,
  getReciterById,
  type ReciterSpec,
} from '../lib/audio-recitation';
import {
  mushafCacheManager,
} from '../lib/mushaf-cache-manager';
import {
  clampMushafPage,
  getCachedMushafMetaSync,
  getJuzNameAr,
  getPageEntry,
  getPageForAyah,
  loadVerifiedMushafMeta,
  resetVerifiedMushafMetaCache,
  type VerifiedMushafMetaState,
} from '../lib/mushaf-meta';
import {
  loadLocalMushafProgress,
  saveLocalMushafProgress,
  type MushafBookmark,
  type MushafProgressState,
  type MushafReadingMode,
  type MushafReadingTheme,
} from '../lib/mushaf-storage';
import {
  deleteMushafBookmarkFromCloud,
  pushMushafBookmarkToCloud,
  syncMushafProgressWithCloud,
} from '../lib/mushaf-sync';
import {
  getVerifiedQuranSync,
  loadVerifiedQuran,
  resetVerifiedQuranCache,
  type VerifiedQuranState,
} from '../lib/quran-loader';
import type { AppRoute } from '../types/navigation';

interface MushafPageProps {
  isDark?: boolean;
  onNavigate: (route: AppRoute) => void;
  initialTarget?: { surah: number; ayah: number } | null;
  onOpenMemorize: (surah: number, ayah: number) => void;
  onOpenTafsir: (surah: number, ayah: number) => void;
  onOpenRecite: (surah: number, ayah: number) => void;
}

const DEFAULT_RECITER_ID = 'alafasy';

export function MushafPage({
  isDark,
  onNavigate,
  initialTarget,
  onOpenMemorize,
  onOpenTafsir,
  onOpenRecite,
}: MushafPageProps) {
  const { user } = useAuth();
  const isOnline = useOnlineStatus();
  const audio = useAudioPlayer();

  const [quranState, setQuranState] = useState<VerifiedQuranState | null>(() => getVerifiedQuranSync());
  const [metaState, setMetaState] = useState<VerifiedMushafMetaState | null>(() => getCachedMushafMetaSync());
  const [integrityError, setIntegrityError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState<number>(0);

  const [progress, setProgress] = useState<MushafProgressState>(() => loadLocalMushafProgress());
  const [pageNumber, setPageNumber] = useState<number>(() => loadLocalMushafProgress().lastPage);
  const [selectedAyah, setSelectedAyah] = useState<{ surah: number; ayah: number } | null>(null);
  const [showResumeBanner, setShowResumeBanner] = useState<boolean>(
    () => !initialTarget && loadLocalMushafProgress().lastPage > 1,
  );

  const [navOpen, setNavOpen] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [cachedCount, setCachedCount] = useState<number>(
    () => mushafCacheManager.getSnapshot().cachedCount,
  );
  const [bookmarkToast, setBookmarkToast] = useState<string | null>(null);
  const [syncBadge, setSyncBadge] = useState<'local' | 'synced' | 'offline' | 'error'>('local');

  // Resolve reciter from the unified single source of truth (Alafasy default)
  const [selectedReciterId, setSelectedReciterId] = useState<string>(audio.preferredReciter.id);

  useEffect(() => {
    setSelectedReciterId(audio.preferredReciter.id);
  }, [audio.preferredReciter.id]);

  const activeReciter: ReciterSpec = useMemo(
    () =>
      getReciterById(selectedReciterId) ??
      getReciterById(DEFAULT_RECITER_ID) ??
      VERIFIED_RECITERS[0],
    [selectedReciterId],
  );

  const isDarkGlobal =
    typeof isDark === 'boolean'
      ? isDark
      : typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

  // Load & cryptographically verify BOTH Tanzil v1.1 AND 604-page Mushaf metadata (fail-closed)
  useEffect(() => {
    let active = true;
    Promise.all([loadVerifiedQuran(), loadVerifiedMushafMeta()])
      .then(([qState, mState]) => {
        if (!active) return;
        if (mState.meta.linkedQuranBundleSha256 !== qState.verifiedBundleSha256) {
          setIntegrityError(
            'فهرس صفحات المصحف غير متطابق مع بصمة ملف النص القرآني الموثق. أُوقف العرض لحماية سلامة النص.',
          );
          return;
        }
        setQuranState(qState);
        setMetaState(mState);
        setIntegrityError(null);

        let startPage = loadLocalMushafProgress().lastPage;
        if (initialTarget) {
          startPage = getPageForAyah(mState.meta, initialTarget.surah, initialTarget.ayah);
          setPageNumber(startPage);
          setSelectedAyah({ surah: initialTarget.surah, ayah: initialTarget.ayah });
          setShowResumeBanner(false);
        }
        try {
          window.localStorage.setItem('hifz-mushaf-visited-v1', '1');
        } catch {
          // ignore storage errors
        }
        void mushafCacheManager.attach(mState.pagesManifest, startPage);
      })
      .catch((err) => {
        if (!active) return;
        setIntegrityError(
          err instanceof Error
            ? err.message
            : 'تعذر التحقق من سلامة بيانات المصحف الشريف. أُوقف العرض حفاظًا على الدقة.',
        );
      });
    return () => {
      active = false;
    };
  }, [initialTarget, retryNonce]);

  const refreshCachedCount = useCallback(async () => {
    const count = await mushafCacheManager.syncCachedSetFromIdb();
    setCachedCount(count);
  }, []);

  useEffect(() => {
    const unsub = mushafCacheManager.subscribe((snap) => {
      setCachedCount(snap.cachedCount);
    });
    void refreshCachedCount();
    return unsub;
  }, [refreshCachedCount]);

  // Prioritize immediate neighborhood prefetch on every page change
  useEffect(() => {
    if (!metaState) return;
    mushafCacheManager.prioritizeAround(pageNumber);
  }, [metaState, pageNumber]);

  // Conflict-safe sync with Firebase only when authenticated & emailVerified
  const hasSyncedOnceRef = useRef(false);
  useEffect(() => {
    if (!user || !user.emailVerified) {
      hasSyncedOnceRef.current = false;
      setSyncBadge('local');
      return;
    }
    if (hasSyncedOnceRef.current) return;
    hasSyncedOnceRef.current = true;
    void syncMushafProgressWithCloud(user, progress).then((res) => {
      if (res.status === 'synced') {
        setSyncBadge('synced');
        setProgress(res.progress);
        if (!initialTarget && res.progress.lastPage !== pageNumber && res.progress.clientUpdatedAtMs > progress.clientUpdatedAtMs) {
          setPageNumber(res.progress.lastPage);
        }
      } else if (res.status === 'offline') {
        setSyncBadge('offline');
      } else if (res.status === 'error') {
        setSyncBadge('error');
      } else {
        setSyncBadge('local');
      }
    });
  }, [user, progress, initialTarget, pageNumber]);

  const persistProgress = useCallback(
    (updater: (prev: MushafProgressState) => MushafProgressState, syncNow = false) => {
      setProgress((prev) => {
        const next = updater(prev);
        const stamped: MushafProgressState = {
          ...next,
          clientUpdatedAtMs: Math.max(Date.now(), prev.clientUpdatedAtMs + 1),
        };
        saveLocalMushafProgress(stamped);
        if (syncNow && user?.emailVerified) {
          void syncMushafProgressWithCloud(user, stamped).then((res) => {
            if (res.status === 'synced') setSyncBadge('synced');
            else if (res.status === 'offline') setSyncBadge('offline');
            else if (res.status === 'error') setSyncBadge('error');
          });
        }
        return stamped;
      });
    },
    [user],
  );

  // Debounced cloud sync on page turn so enterprise write quota stays minimal
  const syncTimerRef = useRef<number | null>(null);
  const goToPage = useCallback(
    (nextPage: number, targetAyah?: { surah: number; ayah: number }) => {
      const safePage = clampMushafPage(nextPage);
      setPageNumber(safePage);
      setShowResumeBanner(false);
      if (targetAyah) {
        setSelectedAyah(targetAyah);
      } else if (metaState) {
        const entry = getPageEntry(metaState.meta, safePage);
        setSelectedAyah({ surah: entry.startSurah, ayah: entry.startAyah });
      }
      const entry = metaState ? getPageEntry(metaState.meta, safePage) : null;
      const lastSurah = targetAyah?.surah ?? entry?.startSurah ?? 1;
      const lastAyah = targetAyah?.ayah ?? entry?.startAyah ?? 1;
      persistProgress((prev) => ({
        ...prev,
        lastPage: safePage,
        lastSurah,
        lastAyah,
        pagesRead: prev.pagesRead.includes(safePage)
          ? prev.pagesRead
          : [...prev.pagesRead, safePage].sort((a, b) => a - b),
      }));

      if (user?.emailVerified) {
        if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = window.setTimeout(() => {
          const latest = loadLocalMushafProgress();
          void syncMushafProgressWithCloud(user, latest).then((res) => {
            if (res.status === 'synced') setSyncBadge('synced');
            else if (res.status === 'offline') setSyncBadge('offline');
          });
        }, 1800);
      }
    },
    [metaState, persistProgress, user],
  );

  useEffect(
    () => () => {
      if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
    },
    [],
  );

  // Keyboard arrow navigation (RTL: ArrowLeft -> next page, ArrowRight -> prev page)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (navOpen || downloadOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft' && pageNumber < 604) goToPage(pageNumber + 1);
      else if (e.key === 'ArrowRight' && pageNumber > 1) goToPage(pageNumber - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navOpen, downloadOpen, pageNumber, goToPage]);

  const setMode = (mode: MushafReadingMode) => {
    persistProgress((prev) => ({ ...prev, mode }), true);
  };

  const setReadingTheme = (readingTheme: MushafReadingTheme) => {
    persistProgress((prev) => ({ ...prev, readingTheme }));
  };

  const showToast = (msg: string) => {
    setBookmarkToast(msg);
    window.setTimeout(() => setBookmarkToast((cur) => (cur === msg ? null : cur)), 2600);
  };

  const handleBookmark = (surahNum?: number, ayahNum?: number) => {
    if (!metaState || !quranState) return;
    const entry = getPageEntry(metaState.meta, pageNumber);
    const s = surahNum ?? selectedAyah?.surah ?? entry.startSurah;
    const a = ayahNum ?? selectedAyah?.ayah ?? entry.startAyah;
    const sName = quranState.bundle.surahs[s - 1]?.name ?? `سورة ${s}`;

    const existing = progress.bookmarks.find(
      (b) => b.pageNumber === pageNumber && b.surahNumber === s && b.ayahNumber === a,
    );
    if (existing) {
      showToast(`العلامة محفوظة مسبقًا عند ${sName} · آية ${a}`);
      return;
    }

    const newBm: MushafBookmark = {
      id: `bm_${pageNumber}_${s}_${a}_${Date.now()}`,
      pageNumber,
      surahNumber: s,
      ayahNumber: a,
      label: `${sName} — آية ${a}`,
      createdAtIso: new Date().toISOString(),
      clientUpdatedAtMs: Date.now(),
    };
    persistProgress((prev) => ({
      ...prev,
      bookmarks: [newBm, ...prev.bookmarks].slice(0, 120),
    }));
    if (user?.emailVerified) {
      void pushMushafBookmarkToCloud(user, newBm);
    }
    showToast(`تم حفظ علامة مرجعية عند صفحة ${pageNumber}`);
  };

  const handleDeleteBookmark = (id: string) => {
    persistProgress((prev) => ({
      ...prev,
      bookmarks: prev.bookmarks.filter((b) => b.id !== id),
    }));
    if (user?.emailVerified) {
      void deleteMushafBookmarkFromCloud(user, id);
    }
  };

  // Reuse single global AudioPlayerContext (never duplicate audio engine)
  const currentEntry = metaState ? getPageEntry(metaState.meta, pageNumber) : null;
  const currentSurahMeta =
    quranState && currentEntry
      ? quranState.bundle.surahs[currentEntry.startSurah - 1]
      : null;

  const currentFocusAyah = selectedAyah ?? (currentEntry ? { surah: currentEntry.startSurah, ayah: currentEntry.startAyah } : { surah: 1, ayah: 1 });
  const focusSurahObj = quranState?.bundle.surahs[currentFocusAyah.surah - 1];

  const handlePlayAyah = (surah: number, ayah: number, surahName?: string) => {
    if (
      audio.isPlaying &&
      audio.playbackMode === 'ayah' &&
      audio.surahNumber === surah &&
      audio.activeAyah === ayah
    ) {
      void audio.togglePlayPause(activeReciter, surah);
      return;
    }
    const maxAyah = quranState?.bundle.surahs[surah - 1]?.numberOfAyahs ?? 286;
    setSelectedAyah({ surah, ayah });
    void audio.playAyah(activeReciter, surah, ayah, {
      rangeStart: 1,
      rangeEnd: maxAyah,
      surahName,
    });
  };

  const handleStepAyah = (delta: 1 | -1) => {
    if (!quranState || !metaState) return;
    let s = currentFocusAyah.surah;
    let a = currentFocusAyah.ayah + delta;
    const curSurah = quranState.bundle.surahs[s - 1];
    if (delta === 1 && curSurah && a > curSurah.numberOfAyahs) {
      if (s < 114) {
        s += 1;
        a = 1;
      } else {
        a = curSurah.numberOfAyahs;
      }
    } else if (delta === -1 && a < 1) {
      if (s > 1) {
        s -= 1;
        a = quranState.bundle.surahs[s - 1]?.numberOfAyahs ?? 1;
      } else {
        a = 1;
      }
    }
    const targetPage = getPageForAyah(metaState.meta, s, a);
    if (targetPage !== pageNumber) goToPage(targetPage, { surah: s, ayah: a });
    else setSelectedAyah({ surah: s, ayah: a });
    handlePlayAyah(s, a, quranState.bundle.surahs[s - 1]?.name);
  };

  const progressPercent = Math.round((progress.pagesRead.length / 604) * 100);
  const isPageBookmarked = progress.bookmarks.some((b) => b.pageNumber === pageNumber);

  if (integrityError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14">
        <div
          role="alert"
          className="rounded-2xl border border-red-300 bg-red-50 p-6 sm:p-8 text-center dark:border-red-900/60 dark:bg-red-950/30"
        >
          <ShieldAlert className="mx-auto h-10 w-10 text-red-700 dark:text-red-400" aria-hidden="true" />
          <h1 className="mt-3 font-editorial text-2xl font-bold text-red-900 dark:text-red-200">
            تم إيقاف عرض المصحف لحماية سلامة النص
          </h1>
          <p className="mt-2 text-sm leading-7 text-red-800 dark:text-red-300">{integrityError}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                resetVerifiedQuranCache();
                resetVerifiedMushafMetaCache();
                setIntegrityError(null);
                setRetryNonce((n) => n + 1);
              }}
              className="inline-flex min-h-[42px] items-center rounded-lg bg-[#12694D] px-5 text-sm font-medium text-white cursor-pointer hover:bg-[#0D523C] dark:bg-[#1B7D5D]"
            >
              إعادة المحاولة
            </button>
            <button
              type="button"
              onClick={() => onNavigate('sources')}
              className="inline-flex min-h-[42px] items-center rounded-lg border border-[#12694D] bg-white px-5 text-sm font-medium text-[#12694D] cursor-pointer dark:border-[#5CC4A0] dark:bg-[#0E1C31] dark:text-[#7FD6B8]"
            >
              عرض المصادر والتحقق
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!quranState || !metaState || !currentEntry) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4">
        <Loader2 className="h-8 w-8 animate-spin text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
        <p className="text-sm text-[#3E5168] dark:text-[#B8C7DB]">
          جاري تحميل المصحف الشريف والتحقق من سلامة النص (SHA-256)...
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-3 py-6 sm:px-6 sm:py-8 lg:px-8 space-y-4">
      {/* Header Title & Quick Meta */}
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-[#DCE3EE] pb-4 dark:border-[#1F3350]">
        <div>
          <p className="text-xs font-medium text-[#9A6E1B] dark:text-[#E0BC6D]">
            مصحف المدينة النبوية · رواية حفص عن عاصم · مجاني بالكامل
          </p>
          <h1 className="mt-1 pt-1 font-editorial text-3xl font-bold leading-[1.45] text-[#0D1B2E] sm:text-4xl dark:text-[#F1F5FA]">
            المصحف الشريف
          </h1>
          <p className="mt-1 text-xs text-[#52667D] dark:text-[#94A9C4]">
            {currentSurahMeta?.name ?? ''} · {getJuzNameAr(currentEntry.juz)} · الحزب{' '}
            {currentEntry.hizb} · صفحة {pageNumber} من 604
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Sync indicator */}
          <span
            className="inline-flex items-center gap-1 rounded-lg border border-[#DCE3EE] bg-white px-2.5 py-1.5 text-[11px] text-[#52667D] dark:border-[#1F3350] dark:bg-[#0E1C31] dark:text-[#94A9C4]"
            title="حالة حفظ موضع القراءة"
          >
            {syncBadge === 'synced' ? (
              <>
                <Cloud className="h-3.5 w-3.5 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
                <span>متزامن</span>
              </>
            ) : syncBadge === 'offline' ? (
              <>
                <CloudOff className="h-3.5 w-3.5 text-[#9A6E1B]" aria-hidden="true" />
                <span>دون اتصال (محلي)</span>
              </>
            ) : (
              <>
                <Bookmark className="h-3.5 w-3.5 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
                <span>محفوظ محليًا</span>
              </>
            )}
          </span>

          <button
            type="button"
            onClick={() => setDownloadOpen(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#12694D]/35 bg-[#EAF1F8] px-3 font-medium text-[#12694D] cursor-pointer hover:bg-[#DFEBE5] dark:border-[#5CC4A0]/45 dark:bg-[#132540] dark:text-[#7FD6B8]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>التحميل ({cachedCount}/604)</span>
          </button>

          <button
            type="button"
            onClick={() => setNavOpen(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#12694D] px-3.5 font-medium text-white cursor-pointer hover:bg-[#0D523C] dark:bg-[#1B7D5D]"
          >
            <List className="h-4 w-4" aria-hidden="true" />
            <span>الفهرس والعلامات</span>
          </button>
        </div>
      </header>

      {/* Optional Resume Reading Banner */}
      {showResumeBanner && progress.lastPage > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D8CBB0] bg-[#FAF6ED] px-4 py-3 text-xs dark:border-[#4A3F2B] dark:bg-[#231E15]">
          <span className="text-[#5E4A24] dark:text-[#F0D89C]">
            آخر موضع قراءة محفوظ: صفحة <strong>{progress.lastPage}</strong> (
            {quranState.bundle.surahs[progress.lastSurah - 1]?.name ?? ''} · آية {progress.lastAyah})
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => goToPage(progress.lastPage, { surah: progress.lastSurah, ayah: progress.lastAyah })}
              className="rounded-lg bg-[#12694D] px-3 py-1.5 font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
            >
              استكمال القراءة
            </button>
            <button
              type="button"
              onClick={() => setShowResumeBanner(false)}
              className="rounded-lg border border-[#C5D0E0] px-2.5 py-1.5 text-[#52667D] cursor-pointer dark:border-[#3D3628] dark:text-[#B3C2D6]"
            >
              إخفاء
            </button>
          </div>
        </div>
      )}

      {/* Mode Switcher + Reading Theme + Page Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#DCE3EE] bg-white p-2.5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
        {/* Dual Mode Switcher */}
        <div
          role="tablist"
          aria-label="وضع عرض المصحف الشريف"
          className="inline-flex rounded-lg border border-[#DCE3EE] bg-[#F5F7FB] p-0.5 dark:border-[#1F3350] dark:bg-[#07111F]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={progress.mode === 'image'}
            onClick={() => setMode('image')}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold cursor-pointer transition-colors ${
              progress.mode === 'image'
                ? 'bg-[#12694D] text-white dark:bg-[#1B7D5D]'
                : 'text-[#3E5168] hover:text-[#0D1B2E] dark:text-[#B8C7DB]'
            }`}
          >
            <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>المصحف المصوّر</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={progress.mode === 'text'}
            onClick={() => setMode('text')}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold cursor-pointer transition-colors ${
              progress.mode === 'text'
                ? 'bg-[#12694D] text-white dark:bg-[#1B7D5D]'
                : 'text-[#3E5168] hover:text-[#0D1B2E] dark:text-[#B8C7DB]'
            }`}
          >
            <Type className="h-3.5 w-3.5" aria-hidden="true" />
            <span>المصحف النصّي</span>
          </button>
        </div>

        {/* Reading Theme & Bookmark */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-lg border border-[#DCE3EE] p-0.5 text-[11px] dark:border-[#1F3350]">
            {(
              [
                { id: 'day', label: 'نهاري', icon: Sun },
                { id: 'sepia', label: 'ورقي', icon: BookOpen },
                { id: 'night', label: 'ليلي', icon: Moon },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = progress.readingTheme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setReadingTheme(opt.id)}
                  className={`inline-flex h-7 items-center gap-1 rounded-md px-2 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#EAF1F8] font-semibold text-[#12694D] dark:bg-[#1F2E28] dark:text-[#7FD6B8]'
                      : 'text-[#52667D] dark:text-[#94A9C4]'
                  }`}
                >
                  <Icon className="h-3 w-3" aria-hidden="true" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => handleBookmark()}
            aria-label={isPageBookmarked ? 'الصفحة بها علامة مرجعية' : 'حفظ علامة مرجعية'}
            className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium cursor-pointer transition-colors ${
              isPageBookmarked
                ? 'border-[#9A6E1B] bg-[#FAF4E8] text-[#7D5E24] dark:bg-[#2A2316] dark:text-[#F0D89C]'
                : 'border-[#DCE3EE] text-[#3E5168] hover:bg-[#EBF0F7] dark:border-[#1F3350] dark:text-[#D2DCE9]'
            }`}
          >
            <Bookmark className={`h-3.5 w-3.5 ${isPageBookmarked ? 'fill-current' : ''}`} aria-hidden="true" />
            <span>حفظ علامة</span>
          </button>
        </div>
      </div>

      {/* Slim Reading Progress Bar */}
      <div className="flex items-center gap-3 text-[11px] text-[#52667D] dark:text-[#94A9C4]">
        <button
          type="button"
          onClick={() => goToPage(pageNumber - 1)}
          disabled={pageNumber <= 1}
          aria-label="الصفحة السابقة"
          className="inline-flex h-7 items-center gap-0.5 rounded-md border border-[#DCE3EE] bg-white px-2 cursor-pointer disabled:opacity-40 dark:border-[#1F3350] dark:bg-[#0E1C31]"
        >
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span>السابق</span>
        </button>

        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] leading-5">
            <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
              <span className="whitespace-nowrap">
                التقدم المسجّل: <strong className="tabular-nums">{progress.pagesRead.length}</strong> / 604 صفحة
              </span>
              <span className="whitespace-nowrap font-mono font-semibold text-[#12694D] tabular-nums dark:text-[#7FD6B8]">
                ({progressPercent}%)
              </span>
            </span>
            <span className="whitespace-nowrap font-mono font-medium tabular-nums shrink-0">
              ص {pageNumber} / 604
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#DCE3EE] dark:bg-[#182942]">
            <div
              className="h-full bg-[#12694D] transition-[width] duration-200 dark:bg-[#5CC4A0]"
              style={{ width: `${Math.max(0.5, progressPercent)}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => goToPage(pageNumber + 1)}
          disabled={pageNumber >= 604}
          aria-label="الصفحة التالية"
          className="inline-flex h-7 items-center gap-0.5 rounded-md border border-[#DCE3EE] bg-white px-2 cursor-pointer disabled:opacity-40 dark:border-[#1F3350] dark:bg-[#0E1C31]"
        >
          <span>التالي</span>
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {bookmarkToast && (
        <p role="status" className="rounded-lg bg-[#EAF1F8] px-3 py-2 text-xs font-medium text-[#12694D] dark:bg-[#132540] dark:text-[#7FD6B8]">
          {bookmarkToast}
        </p>
      )}

      {/* Integrated Audio Bar (uses single shared AudioPlayerContext — 8 reciters, Alafasy default) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#DCE3EE] bg-white px-3.5 py-2.5 text-xs dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <Volume2 className="h-4 w-4 shrink-0 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
          <label htmlFor="mushaf-reciter-select" className="sr-only">
            اختيار القارئ
          </label>
          <select
            id="mushaf-reciter-select"
            value={selectedReciterId}
            onChange={(e) => {
              const nextId = e.target.value;
              setSelectedReciterId(nextId);
              void audio.changePreferredReciter(nextId);
            }}
            className="h-8 rounded-lg border border-[#C5D0E0] bg-[#F0F4FA] px-2 text-xs font-medium text-[#0D1B2E] dark:border-[#2B4469] dark:bg-[#07111F] dark:text-[#F1F5FA]"
          >
            {VERIFIED_RECITERS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nameAr}
              </option>
            ))}
          </select>
          <span className="truncate text-[11px] text-[#52667D] dark:text-[#94A9C4]">
            {focusSurahObj?.name ?? ''} · آية {currentFocusAyah.ayah}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleStepAyah(-1)}
            aria-label="الآية السابقة"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE3EE] cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:hover:bg-[#172B49]"
          >
            <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() =>
              handlePlayAyah(
                currentFocusAyah.surah,
                currentFocusAyah.ayah,
                focusSurahObj?.name,
              )
            }
            aria-label={audio.isPlaying ? 'إيقاف التلاوة' : 'تشغيل الآية'}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#12694D] px-3 font-medium text-white cursor-pointer hover:bg-[#0D523C] dark:bg-[#1B7D5D]"
          >
            {audio.isPlaying &&
            audio.playbackMode === 'ayah' &&
            audio.surahNumber === currentFocusAyah.surah &&
            audio.activeAyah === currentFocusAyah.ayah ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span>إيقاف</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>تشغيل الآية</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleStepAyah(1)}
            aria-label="الآية التالية"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE3EE] cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:hover:bg-[#172B49]"
          >
            <SkipBack className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {audio.audioError && (
        <p role="alert" className="rounded-lg border border-amber-300 bg-[#FEF6EE] px-3 py-2 text-xs text-[#854D0E] dark:border-amber-900/50 dark:bg-[#241B12] dark:text-[#FCD34D]">
          {audio.audioError}
        </p>
      )}

      {/* Active Reader Surface */}
      {progress.mode === 'image' ? (
        <MushafImageViewer
          pageNumber={pageNumber}
          manifest={metaState.pagesManifest}
          readingTheme={progress.readingTheme}
          isDarkGlobal={isDarkGlobal}
          isOfflineBrowser={!isOnline}
          onChangePage={(p) => goToPage(p)}
          onOpenDownloadManager={() => setDownloadOpen(true)}
          onPageVerifiedCached={(p) => mushafCacheManager.notifyPageCached(p)}
          onSwitchToTextMode={() => persistProgress((prev) => ({ ...prev, mode: 'text' }), true)}
        />
      ) : (
        <MushafTextViewer
          bundle={quranState.bundle}
          meta={metaState.meta}
          pageNumber={pageNumber}
          selectedAyah={selectedAyah}
          playingAyah={
            audio.playbackMode === 'ayah'
              ? { surah: audio.surahNumber, ayah: audio.activeAyah }
              : null
          }
          isAudioPlaying={audio.isPlaying}
          fontScale={progress.fontScale}
          lineHeight={progress.lineHeight}
          readingTheme={progress.readingTheme}
          isDarkGlobal={isDarkGlobal}
          onChangeFontScale={(fontScale) => persistProgress((prev) => ({ ...prev, fontScale }))}
          onChangeLineHeight={(lineHeight) => persistProgress((prev) => ({ ...prev, lineHeight }))}
          onSelectAyah={(surah, ayah) => setSelectedAyah({ surah, ayah })}
          onPlayAyah={(s, a, name) => handlePlayAyah(s, a, name)}
          onBookmarkAyah={(s, a) => handleBookmark(s, a)}
          onOpenMemorize={onOpenMemorize}
          onOpenRecite={onOpenRecite}
          onOpenTafsir={onOpenTafsir}
        />
      )}

      {/* Modals & Drawers */}
      <MushafNavDrawer
        open={navOpen}
        meta={metaState.meta}
        surahs={quranState.bundle.surahs}
        currentPage={pageNumber}
        bookmarks={progress.bookmarks}
        onClose={() => setNavOpen(false)}
        onJumpToPage={(p, target) => goToPage(p, target)}
        onDeleteBookmark={handleDeleteBookmark}
      />

      <MushafDownloadModal
        open={downloadOpen}
        meta={metaState.meta}
        manifest={metaState.pagesManifest}
        currentPage={pageNumber}
        currentJuz={currentEntry.juz}
        onClose={() => setDownloadOpen(false)}
        onCacheChanged={() => void refreshCachedCount()}
      />
    </div>
  );
}
