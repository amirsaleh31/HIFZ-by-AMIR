import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pause,
  Play,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { useAudioPlayer } from '../../context/AudioPlayerContext';
import type { AppRoute } from '../../types/navigation';

interface MiniAudioPlayerProps {
  currentRoute: AppRoute;
  currentReciterId: string | null;
  onOpenReciter: (reciterId: string) => void;
}

function formatMiniTime(sec: number): string {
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

export function shouldShowMiniPlayer(
  hasActiveTrack: boolean,
  activeReciterId: string | null,
  currentRoute: AppRoute,
  currentReciterId: string | null,
): boolean {
  if (!hasActiveTrack || !activeReciterId) return false;
  // Hide when viewing the full player for the exact same reciter to avoid duplicate bars
  if (currentRoute === 'reciters' && currentReciterId === activeReciterId) return false;
  return true;
}

export function MiniAudioPlayer({
  currentRoute,
  currentReciterId,
  onOpenReciter,
}: MiniAudioPlayerProps) {
  const {
    activeReciter,
    surahNumber,
    surahName,
    playbackMode,
    activeAyah,
    isPlaying,
    audioLoading,
    playingFromOffline,
    hasActiveTrack,
    currentTime,
    duration,
    muted,
    volume,
    togglePlayPause,
    stepSurah,
    stepAyah,
    seekTo,
    setMuted,
    stopAndClose,
  } = useAudioPlayer();

  if (!shouldShowMiniPlayer(hasActiveTrack, activeReciter?.id ?? null, currentRoute, currentReciterId) || !activeReciter) {
    return null;
  }

  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <aside
      dir="rtl"
      aria-label="مشغل القرآن المستمر"
      className="fixed right-0 bottom-0 left-0 z-40 border-t border-[#E5E2DA] bg-white/95 shadow-[0_-6px_24px_rgba(20,36,30,0.08)] backdrop-blur-md pb-[env(safe-area-inset-bottom)] dark:border-[#28332F] dark:bg-[#151D1A]/95 dark:shadow-[0_-8px_28px_rgba(0,0,0,0.45)]"
    >
      {/* Top edge slim interactive progress bar */}
      <div className="relative h-1 w-full bg-[#EAE7DF] dark:bg-[#232E2A]">
        <div
          className="h-full bg-[#1B5E4A] transition-[width] duration-150 dark:bg-[#4DA88A]"
          style={{ width: `${progressPct}%` }}
        />
        <input
          type="range"
          min={0}
          max={duration || 100}
          step={0.5}
          value={Math.min(currentTime, duration || 100)}
          onChange={(e) => seekTo(Number(e.target.value))}
          aria-label="التقديم والتأخير في التلاوة"
          className="absolute -top-1.5 right-0 left-0 h-4 w-full cursor-pointer opacity-0"
        />
      </div>

      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-2.5 sm:px-6">
        {/* Track info — clicking opens that reciter's full page */}
        <button
          type="button"
          onClick={() => onOpenReciter(activeReciter.id)}
          className="flex min-w-0 flex-1 items-center gap-3 text-right cursor-pointer group"
          title="فتح صفحة القارئ"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EEF4F1] text-sm font-bold text-[#1B5E4A] tabular-nums dark:bg-[#1D2D27] dark:text-[#4DA88A]">
            {surahNumber}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5 truncate text-sm font-semibold text-[#1E2421] group-hover:text-[#1B5E4A] dark:text-[#EDF1EE] dark:group-hover:text-[#4DA88A]">
              <span className="truncate">
                {surahName}
                {playbackMode === 'ayah' ? ` — الآية ${activeAyah}` : ''}
              </span>
              {playingFromOffline && (
                <WifiOff
                  className="h-3.5 w-3.5 shrink-0 text-[#9C7A3C] dark:text-[#C5A059]"
                  aria-label="تعمل بدون إنترنت"
                />
              )}
            </span>
            <span className="block truncate text-[11px] text-[#5A635E] dark:text-[#9BA8A1]">
              {activeReciter.nameAr}
              {playingFromOffline ? ' · بدون إنترنت' : ''}
            </span>
          </span>
        </button>

        {/* Elapsed / duration (tablet & desktop) */}
        <div className="hidden items-center gap-1 font-mono text-[11px] tabular-nums text-[#6B746F] sm:flex dark:text-[#86948C]">
          <span>{formatMiniTime(currentTime)}</span>
          <span>/</span>
          <span>{duration > 0 ? formatMiniTime(duration) : '--:--'}</span>
        </div>

        {/* Transport buttons */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => (playbackMode === 'ayah' ? stepAyah(-1) : stepSurah(-1))}
            disabled={playbackMode === 'ayah' ? activeAyah <= 1 : surahNumber <= 1}
            aria-label={playbackMode === 'ayah' ? 'الآية السابقة' : 'السورة السابقة'}
            title={playbackMode === 'ayah' ? 'الآية السابقة' : 'السورة السابقة'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E2DA] text-[#333B37] cursor-pointer hover:bg-[#F3F2ED] disabled:opacity-40 dark:border-[#2E3B36] dark:text-[#CBD4CE] dark:hover:bg-[#222D28]"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={audioLoading}
            onClick={() => void togglePlayPause()}
            aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل التلاوة'}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1B5E4A] text-white cursor-pointer transition-colors hover:bg-[#144838] disabled:opacity-70 dark:bg-[#2F7D63] dark:hover:bg-[#266852]"
          >
            {audioLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : isPlaying ? (
              <Pause className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4 -mr-0.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => (playbackMode === 'ayah' ? stepAyah(1) : stepSurah(1))}
            disabled={playbackMode === 'ayah' ? false : surahNumber >= 114}
            aria-label={playbackMode === 'ayah' ? 'الآية التالية' : 'السورة التالية'}
            title={playbackMode === 'ayah' ? 'الآية التالية' : 'السورة التالية'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E2DA] text-[#333B37] cursor-pointer hover:bg-[#F3F2ED] disabled:opacity-40 dark:border-[#2E3B36] dark:text-[#CBD4CE] dark:hover:bg-[#222D28]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'إلغاء كتم الصوت' : 'كتم الصوت'}
            className="hidden h-8 w-8 items-center justify-center rounded-lg text-[#5A635E] cursor-pointer hover:bg-[#F3F2ED] sm:flex dark:text-[#9BA8A1] dark:hover:bg-[#222D28]"
          >
            {muted || volume === 0 ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={stopAndClose}
            aria-label="إيقاف وإغلاق المشغل"
            title="إيقاف وإغلاق المشغل"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6B746F] cursor-pointer hover:bg-red-50 hover:text-red-700 dark:text-[#86948C] dark:hover:bg-red-950/40 dark:hover:text-red-300"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}
