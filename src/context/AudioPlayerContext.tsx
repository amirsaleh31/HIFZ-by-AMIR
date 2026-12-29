import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  buildEveryAyahUrl,
  buildFullSurahUrl,
  type ReciterSpec,
} from '../lib/audio-recitation';
import { claimActiveAudio, registerAudioStopHandler } from '../lib/audio-coordinator';
import { getOfflineSurahBlob } from '../lib/offline-recitations';
import {
  isStalePlayRequest,
  loadPreferredReciter,
  resolveValidReciter,
  savePreferredReciter,
  subscribePreferredReciter,
} from '../lib/preferred-reciter';
import { loadVerifiedQuran } from '../lib/quran-loader';
import { useAuth } from './AuthContext';

export type PlaybackMode = 'surah' | 'ayah';
export type SurahRepeatMode = 'off' | 'repeat_one' | 'auto_next';

export interface SurahSummary {
  number: number;
  name: string;
  numberOfAyahs: number;
}

interface PlayAyahOptions {
  rangeStart?: number;
  rangeEnd?: number;
  surahName?: string;
  isAutoRepeat?: boolean;
}

interface PlayFullSurahOptions {
  surahName?: string;
  availableSurahs?: number[];
}

export interface AudioPlayerContextValue {
  preferredReciter: ReciterSpec;
  activeReciter: ReciterSpec | null;
  changePreferredReciter: (
    folderOrId: string,
  ) => Promise<{ savedCloud: boolean; cloudError: boolean; reciter: ReciterSpec }>;
  surahNumber: number;
  surahName: string;
  playbackMode: PlaybackMode;
  activeAyah: number;
  rangeStart: number;
  rangeEnd: number;
  repeatPerAyah: number;
  repeatRange: boolean;
  surahRepeatMode: SurahRepeatMode;
  isPlaying: boolean;
  audioLoading: boolean;
  audioError: string | null;
  playingFromOffline: boolean;
  hasActiveTrack: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  playbackRate: number;
  playFullSurah: (
    reciter: ReciterSpec,
    surahNum: number,
    options?: PlayFullSurahOptions,
  ) => Promise<void>;
  playAyah: (
    reciter: ReciterSpec,
    surahNum: number,
    ayahNum: number,
    options?: PlayAyahOptions,
  ) => Promise<void>;
  togglePlayPause: (fallbackReciter?: ReciterSpec, fallbackSurahNum?: number) => Promise<void>;
  stepSurah: (delta: 1 | -1) => void;
  stepAyah: (delta: 1 | -1) => void;
  seekTo: (time: number) => void;
  setVolume: (v: number) => void;
  setMuted: (m: boolean | ((prev: boolean) => boolean)) => void;
  setPlaybackRate: (r: number) => void;
  setSurahRepeatMode: (m: SurahRepeatMode) => void;
  setRepeatPerAyah: (n: number) => void;
  setRepeatRange: (v: boolean | ((prev: boolean) => boolean)) => void;
  setRangeStart: (n: number) => void;
  setRangeEnd: (n: number) => void;
  setPlaybackMode: (mode: PlaybackMode) => void;
  clearAudioError: () => void;
  registerReciterAvailability: (reciterId: string, availableSurahs: number[]) => void;
  stopAndClose: () => void;
  stopPlaybackKeepingReciter: () => void;
}

const AudioPlayerContext = createContext<AudioPlayerContextValue | null>(null);

export function AudioPlayerProvider({ children }: { children: ReactNode }) {
  const { user, settings, saveSettings } = useAuth();
  const userId = user?.uid ?? null;

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const hasLoadedSourceRef = useRef<boolean>(false);
  const ayahRepeatCounterRef = useRef<number>(1);
  const playRequestIdRef = useRef<number>(0);
  const availabilityByReciterRef = useRef<Map<string, number[]>>(new Map());
  const surahListRef = useRef<SurahSummary[]>([]);

  const [preferredReciter, setPreferredReciter] = useState<ReciterSpec>(() =>
    loadPreferredReciter(userId),
  );
  const [activeReciter, setActiveReciter] = useState<ReciterSpec | null>(() =>
    loadPreferredReciter(userId),
  );
  const [surahNumber, setSurahNumber] = useState<number>(1);
  const [surahName, setSurahName] = useState<string>('سُورَةُ ٱلْفَاتِحَةِ');
  const [playbackMode, setPlaybackMode] = useState<PlaybackMode>('surah');
  const [activeAyah, setActiveAyah] = useState<number>(1);
  const [rangeStart, setRangeStart] = useState<number>(1);
  const [rangeEnd, setRangeEnd] = useState<number>(7);
  const [repeatPerAyah, setRepeatPerAyah] = useState<number>(1);
  const [repeatRange, setRepeatRange] = useState<boolean>(false);
  const [surahRepeatMode, setSurahRepeatMode] = useState<SurahRepeatMode>('auto_next');
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [audioLoading, setAudioLoading] = useState<boolean>(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [playingFromOffline, setPlayingFromOffline] = useState<boolean>(false);
  const [hasActiveTrack, setHasActiveTrack] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [volume, setVolume] = useState<number>(1);
  const [muted, setMuted] = useState<boolean>(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);

  const hasActiveTrackRef = useRef<boolean>(false);
  useEffect(() => {
    hasActiveTrackRef.current = hasActiveTrack;
  }, [hasActiveTrack]);

  // Synchronize preferred reciter on user switch, reload, cloud update, or changes from any page/tab.
  // Never swaps `activeReciter` out from under an actively loaded track (protects currentTime & avoids mislabeling audio).
  useEffect(() => {
    const syncNow = () => {
      const resolved = loadPreferredReciter(userId);
      setPreferredReciter(resolved);
      if (!hasActiveTrackRef.current) {
        setActiveReciter(resolved);
      }
    };
    syncNow();
    return subscribePreferredReciter(userId, (_record, reciter) => {
      setPreferredReciter(reciter);
      if (!hasActiveTrackRef.current) {
        setActiveReciter(reciter);
      }
    });
  }, [userId, settings?.preferredReciter]);

  const changePreferredReciter = useCallback(
    async (folderOrId: string) => {
      const reciter = resolveValidReciter(folderOrId);
      savePreferredReciter(userId, reciter.folder, { source: 'local' });
      setPreferredReciter(reciter);
      if (!hasActiveTrackRef.current) {
        setActiveReciter(reciter);
      }
      if (!user || !user.emailVerified) {
        return { savedCloud: false, cloudError: false, reciter };
      }
      try {
        await saveSettings({ preferredReciter: reciter.folder });
        return { savedCloud: true, cloudError: false, reciter };
      } catch {
        return { savedCloud: false, cloudError: true, reciter };
      }
    },
    [saveSettings, user, userId],
  );

  // Load verified surah names once so MediaSession & mini-player always show accurate Arabic names
  useEffect(() => {
    let active = true;
    loadVerifiedQuran()
      .then((state) => {
        if (!active) return;
        const list: SurahSummary[] = state.bundle.surahs.map((s) => ({
          number: s.number,
          name: s.name,
          numberOfAyahs: s.numberOfAyahs,
        }));
        surahListRef.current = list;
        const first = list.find((s) => s.number === 1);
        if (first) setSurahName((prev) => (prev === 'سُورَةُ ٱلْفَاتِحَةِ' ? first.name : prev));
      })
      .catch(() => {
        // Fallback labels remain usable if offline without cached bundle
      });
    return () => {
      active = false;
    };
  }, []);

  const resolveSurahName = useCallback((sNum: number, provided?: string): string => {
    if (provided) return provided;
    return surahListRef.current.find((s) => s.number === sNum)?.name ?? `السورة ${sNum}`;
  }, []);

  const revokeObjectUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  // Keep audio element volume/mute/rate synced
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

  // Clean up object URL only if provider itself unmounts & register audio coordination pause handler
  useEffect(() => {
    const unregister = registerAudioStopHandler('global', () => {
      playRequestIdRef.current += 1;
      if (audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
      }
      setAudioLoading(false);
      setIsPlaying(false);
    });
    return () => {
      unregister();
      revokeObjectUrl();
    };
  }, [revokeObjectUrl]);

  const registerReciterAvailability = useCallback((reciterId: string, availableSurahs: number[]) => {
    availabilityByReciterRef.current.set(reciterId, availableSurahs);
  }, []);

  const stopPlaybackKeepingReciter = useCallback(() => {
    playRequestIdRef.current += 1;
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
  }, [revokeObjectUrl]);

  const stopAndClose = useCallback(() => {
    stopPlaybackKeepingReciter();
    setHasActiveTrack(false);
    setAudioError(null);
    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.playbackState = 'none';
        navigator.mediaSession.metadata = null;
      } catch {
        // ignore unsupported browser behavior
      }
    }
  }, [stopPlaybackKeepingReciter]);

  const volumeRef = useRef(volume);
  const mutedRef = useRef(muted);
  const playbackRateRef = useRef(playbackRate);
  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);
  useEffect(() => {
    playbackRateRef.current = playbackRate;
  }, [playbackRate]);

  const playFullSurah = useCallback(
    async (reciter: ReciterSpec, sNum: number, options?: PlayFullSurahOptions) => {
      if (!audioRef.current) return;
      const requestId = ++playRequestIdRef.current;

      if (options?.availableSurahs) {
        availabilityByReciterRef.current.set(reciter.id, options.availableSurahs);
      }
      const knownList = availabilityByReciterRef.current.get(reciter.id);
      const offlineBlob = await getOfflineSurahBlob(reciter.id, sNum).catch(() => null);
      if (isStalePlayRequest(requestId, playRequestIdRef.current)) return;

      if (!offlineBlob && knownList && knownList.length > 0 && !knownList.includes(sNum)) {
        setAudioError('هذه السورة غير مؤكدة التوفر لهذا القارئ حاليًا.');
        return;
      }

      setAudioError(null);
      setAudioLoading(true);
      setActiveReciter(reciter);
      setSurahNumber(sNum);
      setSurahName(resolveSurahName(sNum, options?.surahName));
      setPlaybackMode('surah');
      setHasActiveTrack(true);
      setCurrentTime(0);
      setDuration(0);

      try {
        const audio = audioRef.current;
        if (!audio || isStalePlayRequest(requestId, playRequestIdRef.current)) return;

        audio.pause();
        revokeObjectUrl();

        if (offlineBlob) {
          const url = URL.createObjectURL(offlineBlob);
          objectUrlRef.current = url;
          audio.src = url;
          setPlayingFromOffline(true);
        } else {
          audio.src = buildFullSurahUrl(reciter, sNum);
          setPlayingFromOffline(false);
        }
        audio.playbackRate = playbackRateRef.current;
        audio.volume = mutedRef.current ? 0 : volumeRef.current;
        audio.muted = mutedRef.current;
        hasLoadedSourceRef.current = true;
        claimActiveAudio('global');
        await audio.play();
        if (isStalePlayRequest(requestId, playRequestIdRef.current)) {
          audio.pause();
          return;
        }
        setIsPlaying(true);
      } catch {
        if (isStalePlayRequest(requestId, playRequestIdRef.current)) return;
        setIsPlaying(false);
        setAudioError('تعذر تشغيل التلاوة. تحقق من الاتصال بالإنترنت أو جرّب تشغيل سورة منزّلة محليًا.');
      } finally {
        if (!isStalePlayRequest(requestId, playRequestIdRef.current)) {
          setAudioLoading(false);
        }
      }
    },
    [resolveSurahName, revokeObjectUrl],
  );

  const playAyah = useCallback(
    async (reciter: ReciterSpec, sNum: number, aNum: number, options?: PlayAyahOptions) => {
      if (!audioRef.current) return;
      const requestId = ++playRequestIdRef.current;

      if (!options?.isAutoRepeat) {
        ayahRepeatCounterRef.current = 1;
      }
      setAudioError(null);
      setAudioLoading(true);
      setActiveReciter(reciter);
      setSurahNumber(sNum);
      setSurahName(resolveSurahName(sNum, options?.surahName));
      setActiveAyah(aNum);
      if (typeof options?.rangeStart === 'number') setRangeStart(options.rangeStart);
      if (typeof options?.rangeEnd === 'number') setRangeEnd(options.rangeEnd);
      setPlaybackMode('ayah');
      setPlayingFromOffline(false);
      setHasActiveTrack(true);
      setCurrentTime(0);
      setDuration(0);

      try {
        const audio = audioRef.current;
        if (!audio || isStalePlayRequest(requestId, playRequestIdRef.current)) return;

        audio.pause();
        revokeObjectUrl();
        audio.src = buildEveryAyahUrl(reciter.folder, sNum, aNum);
        audio.playbackRate = playbackRateRef.current;
        audio.volume = mutedRef.current ? 0 : volumeRef.current;
        audio.muted = mutedRef.current;
        hasLoadedSourceRef.current = true;
        claimActiveAudio('global');
        await audio.play();
        if (isStalePlayRequest(requestId, playRequestIdRef.current)) {
          audio.pause();
          return;
        }
        setIsPlaying(true);
      } catch {
        if (isStalePlayRequest(requestId, playRequestIdRef.current)) return;
        setIsPlaying(false);
        setAudioError('تعذر تشغيل الآية من EveryAyah.com. تحقق من الاتصال بالإنترنت.');
      } finally {
        if (!isStalePlayRequest(requestId, playRequestIdRef.current)) {
          setAudioLoading(false);
        }
      }
    },
    [resolveSurahName, revokeObjectUrl],
  );

  const seekTo = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(time)) return;
    const clamped = Math.max(0, audio.duration && Number.isFinite(audio.duration) ? Math.min(time, audio.duration) : time);
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  // Refs holding latest state for stable MediaSession and onEnded handlers
  const stateRef = useRef({
    activeReciter,
    surahNumber,
    playbackMode,
    activeAyah,
    rangeStart,
    rangeEnd,
    repeatPerAyah,
    repeatRange,
    surahRepeatMode,
    isPlaying,
  });
  useEffect(() => {
    stateRef.current = {
      activeReciter,
      surahNumber,
      playbackMode,
      activeAyah,
      rangeStart,
      rangeEnd,
      repeatPerAyah,
      repeatRange,
      surahRepeatMode,
      isPlaying,
    };
  }, [
    activeAyah,
    activeReciter,
    isPlaying,
    playbackMode,
    rangeEnd,
    rangeStart,
    repeatPerAyah,
    repeatRange,
    surahNumber,
    surahRepeatMode,
  ]);

  const togglePlayPause = useCallback(
    async (fallbackReciter?: ReciterSpec, fallbackSurahNum?: number) => {
      const audio = audioRef.current;
      const st = stateRef.current;
      const reciter = st.activeReciter ?? fallbackReciter;
      if (!audio || !reciter) return;

      if (st.isPlaying && !audio.paused) {
        audio.pause();
        setIsPlaying(false);
        return;
      }

      if (hasLoadedSourceRef.current && audio.src && (!fallbackReciter || fallbackReciter.id === st.activeReciter?.id)) {
        const requestId = ++playRequestIdRef.current;
        try {
          claimActiveAudio('global');
          await audio.play();
          if (isStalePlayRequest(requestId, playRequestIdRef.current)) {
            audio.pause();
            return;
          }
          setAudioError(null);
          setIsPlaying(true);
        } catch {
          if (isStalePlayRequest(requestId, playRequestIdRef.current)) return;
          setIsPlaying(false);
          setAudioError('تعذر استكمال التشغيل.');
        }
        return;
      }

      const targetSurah = fallbackSurahNum ?? st.surahNumber;
      if (st.playbackMode === 'ayah') {
        ayahRepeatCounterRef.current = 1;
        await playAyah(reciter, targetSurah, st.activeAyah);
      } else {
        await playFullSurah(reciter, targetSurah);
      }
    },
    [playAyah, playFullSurah],
  );

  const stepSurah = useCallback(
    (delta: 1 | -1) => {
      const st = stateRef.current;
      if (!st.activeReciter) return;
      const avail = availabilityByReciterRef.current.get(st.activeReciter.id);
      let candidate = st.surahNumber + delta;
      while (candidate >= 1 && candidate <= 114) {
        const isKnownOk =
          st.playbackMode === 'ayah' ||
          !avail ||
          avail.length === 0 ||
          avail.includes(candidate);

        if (isKnownOk) {
          const meta = surahListRef.current.find((s) => s.number === candidate);
          const nextEnd = Math.min(meta?.numberOfAyahs ?? 7, 7);
          setSurahNumber(candidate);
          setSurahName(resolveSurahName(candidate, meta?.name));
          setRangeStart(1);
          setRangeEnd(nextEnd);
          setActiveAyah(1);
          ayahRepeatCounterRef.current = 1;
          if (st.playbackMode === 'ayah') {
            void playAyah(st.activeReciter, candidate, 1, {
              rangeStart: 1,
              rangeEnd: nextEnd,
              surahName: meta?.name,
            });
          } else {
            void playFullSurah(st.activeReciter, candidate, { surahName: meta?.name });
          }
          return;
        }
        candidate += delta;
      }
    },
    [playAyah, playFullSurah, resolveSurahName],
  );

  const stepAyah = useCallback(
    (delta: 1 | -1) => {
      const st = stateRef.current;
      if (!st.activeReciter) return;
      const meta = surahListRef.current.find((s) => s.number === st.surahNumber);
      const maxAyah = meta?.numberOfAyahs ?? Math.max(st.rangeEnd, st.activeAyah);
      const nextAyah = Math.max(1, Math.min(maxAyah, st.activeAyah + delta));
      if (nextAyah === st.activeAyah) return;
      const nextStart = nextAyah < st.rangeStart ? nextAyah : st.rangeStart;
      const nextEnd = nextAyah > st.rangeEnd ? nextAyah : st.rangeEnd;
      ayahRepeatCounterRef.current = 1;
      void playAyah(st.activeReciter, st.surahNumber, nextAyah, {
        rangeStart: nextStart,
        rangeEnd: nextEnd,
        surahName: meta?.name,
      });
    },
    [playAyah],
  );

  const handleAudioEnded = useCallback(() => {
    const st = stateRef.current;
    if (!st.activeReciter) {
      setIsPlaying(false);
      return;
    }

    if (st.playbackMode === 'surah') {
      if (st.surahRepeatMode === 'repeat_one') {
        void playFullSurah(st.activeReciter, st.surahNumber);
      } else if (st.surahRepeatMode === 'auto_next' && st.surahNumber < 114) {
        stepSurah(1);
      } else {
        setIsPlaying(false);
      }
      return;
    }

    // Verse-by-verse mode
    if (ayahRepeatCounterRef.current < st.repeatPerAyah) {
      ayahRepeatCounterRef.current += 1;
      void playAyah(st.activeReciter, st.surahNumber, st.activeAyah, { isAutoRepeat: true });
      return;
    }
    ayahRepeatCounterRef.current = 1;
    if (st.activeAyah < st.rangeEnd) {
      void playAyah(st.activeReciter, st.surahNumber, st.activeAyah + 1);
    } else if (st.repeatRange) {
      void playAyah(st.activeReciter, st.surahNumber, st.rangeStart);
    } else {
      setIsPlaying(false);
    }
  }, [playAyah, playFullSurah, stepSurah]);

  // Global Media Session API for background / lock-screen controls
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !activeReciter || !hasActiveTrack) {
      return;
    }
    const ms = navigator.mediaSession;
    try {
      ms.metadata = new MediaMetadata({
        title:
          playbackMode === 'ayah'
            ? `${surahName} — الآية ${activeAyah}`
            : surahName,
        artist: activeReciter.nameAr,
        album: `HIFZ by AMIR · ${activeReciter.narrationAr}`,
        artwork: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        ],
      });
      ms.playbackState = isPlaying ? 'playing' : 'paused';
      ms.setActionHandler('play', () => {
        void togglePlayPause();
      });
      ms.setActionHandler('pause', () => {
        if (audioRef.current && !audioRef.current.paused) {
          audioRef.current.pause();
          setIsPlaying(false);
        }
      });
      ms.setActionHandler('previoustrack', () => stepSurah(-1));
      ms.setActionHandler('nexttrack', () => stepSurah(1));
      ms.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') {
          seekTo(details.seekTime);
        }
      });
      ms.setActionHandler('seekbackward', (details) => {
        const offset = details.seekOffset ?? 10;
        seekTo((audioRef.current?.currentTime ?? 0) - offset);
      });
      ms.setActionHandler('seekforward', (details) => {
        const offset = details.seekOffset ?? 10;
        seekTo((audioRef.current?.currentTime ?? 0) + offset);
      });
      ms.setActionHandler('stop', () => stopAndClose());
    } catch {
      // Ignore browsers that restrict specific Media Session actions
    }
  }, [
    activeAyah,
    activeReciter,
    hasActiveTrack,
    isPlaying,
    playbackMode,
    seekTo,
    stepSurah,
    stopAndClose,
    surahName,
    togglePlayPause,
  ]);

  // Keep Media Session position state synced smoothly
  useEffect(() => {
    if (
      typeof navigator === 'undefined' ||
      !('mediaSession' in navigator) ||
      !hasActiveTrack ||
      !Number.isFinite(duration) ||
      duration <= 0
    ) {
      return;
    }
    try {
      navigator.mediaSession.setPositionState?.({
        duration,
        playbackRate: playbackRate || 1,
        position: Math.min(Math.max(0, currentTime), duration),
      });
    } catch {
      // Ignore unsupported setPositionState errors
    }
  }, [currentTime, duration, hasActiveTrack, playbackRate]);

  const clearAudioError = useCallback(() => setAudioError(null), []);

  const value = useMemo<AudioPlayerContextValue>(
    () => ({
      preferredReciter,
      activeReciter,
      changePreferredReciter,
      surahNumber,
      surahName,
      playbackMode,
      activeAyah,
      rangeStart,
      rangeEnd,
      repeatPerAyah,
      repeatRange,
      surahRepeatMode,
      isPlaying,
      audioLoading,
      audioError,
      playingFromOffline,
      hasActiveTrack,
      currentTime,
      duration,
      volume,
      muted,
      playbackRate,
      playFullSurah,
      playAyah,
      togglePlayPause,
      stepSurah,
      stepAyah,
      seekTo,
      setVolume,
      setMuted,
      setPlaybackRate,
      setSurahRepeatMode,
      setRepeatPerAyah,
      setRepeatRange,
      setRangeStart,
      setRangeEnd,
      setPlaybackMode,
      clearAudioError,
      registerReciterAvailability,
      stopAndClose,
      stopPlaybackKeepingReciter,
    }),
    [
      activeAyah,
      activeReciter,
      audioError,
      audioLoading,
      changePreferredReciter,
      clearAudioError,
      currentTime,
      duration,
      hasActiveTrack,
      isPlaying,
      muted,
      playAyah,
      playFullSurah,
      playbackMode,
      playbackRate,
      playingFromOffline,
      preferredReciter,
      rangeEnd,
      rangeStart,
      registerReciterAvailability,
      repeatPerAyah,
      repeatRange,
      seekTo,
      stepSurah,
      stepAyah,
      stopAndClose,
      stopPlaybackKeepingReciter,
      surahName,
      surahNumber,
      surahRepeatMode,
      togglePlayPause,
      volume,
    ],
  );

  return (
    <AudioPlayerContext.Provider value={value}>
      {/* Single persistent audio element mounted outside page routes for uninterrupted background playback */}
      <audio
        ref={audioRef}
        preload="none"
        playsInline
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onDurationChange={(e) => setDuration(e.currentTarget.duration || 0)}
        onEnded={handleAudioEnded}
        onPause={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
        onError={() => {
          if (!hasLoadedSourceRef.current) return;
          setIsPlaying(false);
          setAudioLoading(false);
          setAudioError('انقطع تشغيل التلاوة أو تعذر تحميل الملف الصوتي. تحقق من الاتصال أو جرّب قارئًا آخر.');
        }}
        className="hidden"
      />
      {children}
    </AudioPlayerContext.Provider>
  );
}

export function useAudioPlayer(): AudioPlayerContextValue {
  const ctx = useContext(AudioPlayerContext);
  if (!ctx) {
    throw new Error('useAudioPlayer must be used inside AudioPlayerProvider');
  }
  return ctx;
}
