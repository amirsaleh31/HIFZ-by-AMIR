import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Maximize2,
  RotateCcw,
  ShieldCheck,
  Type,
  WifiOff,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { MushafPagesManifest } from '../../lib/mushaf-meta';
import {
  fetchAndVerifyMushafPage,
  getCachedMushafPage,
  type MushafReadingTheme,
} from '../../lib/mushaf-storage';
import { formatBytesAr } from '../../lib/offline-recitations';

interface MushafImageViewerProps {
  pageNumber: number;
  manifest: MushafPagesManifest;
  readingTheme: MushafReadingTheme;
  isDarkGlobal: boolean;
  isOfflineBrowser: boolean;
  onChangePage: (nextPage: number) => void;
  onOpenDownloadManager: () => void;
  onPageVerifiedCached: (pageNumber: number) => void;
  onSwitchToTextMode?: () => void;
}

export function MushafImageViewer({
  pageNumber,
  manifest,
  readingTheme,
  isDarkGlobal,
  isOfflineBrowser,
  onChangePage,
  onOpenDownloadManager,
  onPageVerifiedCached,
  onSwitchToTextMode,
}: MushafImageViewerProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sourceKind, setSourceKind] = useState<'offline_verified' | 'online_verified' | null>(null);
  const [pageBytes, setPageBytes] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(1);
  const [savingSingle, setSavingSingle] = useState<boolean>(false);
  const [singleSaveNotice, setSingleSaveNotice] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  const objectUrlRef = useRef<string | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  const effectiveNight =
    readingTheme === 'night' || (readingTheme === 'auto' && isDarkGlobal);
  const effectiveSepia = readingTheme === 'sepia';

  const revokeCurrent = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoading(true);
    setErrorMsg(null);
    setSingleSaveNotice(null);
    setSourceKind(null);

    const loadPage = async () => {
      // 1. Always check cryptographically verified IndexedDB cache first (instant & offline-ready)
      const cached = await getCachedMushafPage(pageNumber);
      if (!active) return;
      if (cached) {
        revokeCurrent();
        const url = URL.createObjectURL(cached.blob);
        objectUrlRef.current = url;
        setObjectUrl(url);
        setPageBytes(cached.sizeBytes);
        setSourceKind('offline_verified');
        setLoading(false);
        return;
      }

      // 2. If offline with no cached copy, fail honestly without substituting unverified images
      if (isOfflineBrowser || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
        revokeCurrent();
        setObjectUrl(null);
        setErrorMsg(
          `الصفحة رقم ${pageNumber} غير منزّلة بعد على جهازك. اتصل بالإنترنت لعرضها أو نزّل صفحات المصحف من مدير التحميل للاستخدام بدون إنترنت.`,
        );
        setLoading(false);
        return;
      }

      // 3. Fetch online once, verify integrity, and auto-save to IndexedDB (graceful fallback if quota/IDB fails)
      const rec = await fetchAndVerifyMushafPage(pageNumber, manifest, {
        signal: controller.signal,
        saveToIdb: true,
        allowIdbFailure: true,
      });
      if (!active) return;
      const savedOffline = Boolean(rec.savedToIdb);
      revokeCurrent();
      const url = URL.createObjectURL(rec.blob);
      objectUrlRef.current = url;
      setObjectUrl(url);
      setPageBytes(rec.sizeBytes);
      setSourceKind(savedOffline ? 'offline_verified' : 'online_verified');
      setLoading(false);
      if (savedOffline) {
        onPageVerifiedCached(pageNumber);
      }
    };

    loadPage().catch((err) => {
      if (!active) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
      revokeCurrent();
      setObjectUrl(null);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : `تعذر تحميل الصفحة المصوّرة رقم ${pageNumber} حاليًا من المصدر المعتمد.`,
      );
      setLoading(false);
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [pageNumber, manifest, isOfflineBrowser, reloadNonce, revokeCurrent, onPageVerifiedCached]);

  useEffect(() => () => revokeCurrent(), [revokeCurrent]);

  const handleSaveCurrentPageOffline = async () => {
    setSavingSingle(true);
    setSingleSaveNotice(null);
    try {
      await fetchAndVerifyMushafPage(pageNumber, manifest, { saveToIdb: true });
      setSourceKind('offline_verified');
      setSingleSaveNotice('تم حفظ الصفحة والتحقق من بصمتها للعمل بدون إنترنت.');
      onPageVerifiedCached(pageNumber);
    } catch (err) {
      setSingleSaveNotice(err instanceof Error ? err.message : 'تعذر حفظ الصفحة محليًا.');
    } finally {
      setSavingSingle(false);
    }
  };

  // RTL swipe navigation: swipe right -> next page, swipe left -> previous page (like turning Arabic Mushaf pages)
  const handleTouchStart = (e: React.TouchEvent) => {
    if (zoom > 1.05 || e.touches.length !== 1) {
      touchStartXRef.current = null;
      return;
    }
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (zoom > 1.05 || touchStartXRef.current === null || touchStartYRef.current === null) return;
    if (e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - touchStartXRef.current;
    const dy = e.changedTouches[0].clientY - touchStartYRef.current;
    touchStartXRef.current = null;
    touchStartYRef.current = null;
    if (Math.abs(dx) < 55 || Math.abs(dy) > Math.abs(dx) * 0.8) return;
    if (dx > 0 && pageNumber < 604) {
      onChangePage(pageNumber + 1);
    } else if (dx < 0 && pageNumber > 1) {
      onChangePage(pageNumber - 1);
    }
  };

  const pageSpec = manifest.pages[String(pageNumber)];
  const frameBg = effectiveNight
    ? 'bg-[#121715] border-[#293631]'
    : effectiveSepia
      ? 'bg-[#F4ECD8] border-[#DFD2B5]'
      : 'bg-[#FFFDF7] border-[#DDD6C7]';

  // Careful image filter so night mode keeps Arabic script crisp and comfortable
  const imgFilter = effectiveNight
    ? 'invert(0.91) hue-rotate(180deg) brightness(0.96) contrast(1.04)'
    : effectiveSepia
      ? 'sepia(0.28) brightness(0.97) contrast(1.02)'
      : 'none';

  return (
    <div className="space-y-3">
      {/* Compact viewer controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E2DA] bg-white px-3 py-2 text-xs dark:border-[#28332F] dark:bg-[#18201D]">
        <div className="flex flex-wrap items-center gap-2">
          {sourceKind === 'offline_verified' ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-[#EEF4F1] px-2.5 py-1 font-medium text-[#1B5E4A] dark:bg-[#1D2D27] dark:text-[#7ED3B6]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>محفوظة وموثقة دون إنترنت ({formatBytesAr(pageBytes)})</span>
            </span>
          ) : sourceKind === 'online_verified' ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-[#FAF4E8] px-2.5 py-1 font-medium text-[#7D5E24] dark:bg-[#2A2316] dark:text-[#E5C98A]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>معروضة مباشرة وموثقة ({formatBytesAr(pageBytes || pageSpec?.bytes || 0)})</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[#5A635E] dark:text-[#9BA8A1]">
              <span>حجم الصفحة: {formatBytesAr(pageSpec?.bytes || 0)}</span>
            </span>
          )}

          {sourceKind === 'online_verified' && (
            <button
              type="button"
              disabled={savingSingle}
              onClick={() => void handleSaveCurrentPageOffline()}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#1B5E4A]/35 px-2.5 font-medium text-[#1B5E4A] cursor-pointer hover:bg-[#EEF4F1] disabled:opacity-60 dark:border-[#4DA88A]/45 dark:text-[#7ED3B6] dark:hover:bg-[#1F2E28]"
            >
              {savingSingle ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>حفظ الصفحة</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
            disabled={zoom <= 1}
            aria-label="تصغير الصفحة"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E2DA] text-[#333B37] cursor-pointer hover:bg-[#F3F2ED] disabled:opacity-40 dark:border-[#2E3B36] dark:text-[#CBD4CE] dark:hover:bg-[#222D28]"
          >
            <ZoomOut className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="min-w-[44px] text-center font-mono text-[11px] tabular-nums text-[#4C5550] dark:text-[#A3B0A9]">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.75, Number((z + 0.25).toFixed(2))))}
            disabled={zoom >= 2.75}
            aria-label="تكبير الصفحة"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E2DA] text-[#333B37] cursor-pointer hover:bg-[#F3F2ED] disabled:opacity-40 dark:border-[#2E3B36] dark:text-[#CBD4CE] dark:hover:bg-[#222D28]"
          >
            <ZoomIn className="h-4 w-4" aria-hidden="true" />
          </button>
          {zoom !== 1 && (
            <button
              type="button"
              onClick={() => setZoom(1)}
              aria-label="إعادة الضبط لملاءمة العرض"
              title="ملاءمة العرض"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E2DA] text-[#333B37] cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:text-[#CBD4CE] dark:hover:bg-[#222D28]"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {singleSaveNotice && (
        <p role="status" className="rounded-lg bg-[#EEF4F1] px-3 py-2 text-xs text-[#1B5E4A] dark:bg-[#192822] dark:text-[#7ED3B6]">
          {singleSaveNotice}
        </p>
      )}

      {/* Main Page Frame */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className={`relative mx-auto overflow-auto rounded-2xl border p-2 sm:p-4 shadow-sm ${frameBg}`}
        style={{ minHeight: '62vh' }}
      >
        {loading ? (
          <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 text-center">
            <Loader2 className="h-7 w-7 animate-spin text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
            <p className="text-sm text-[#4C5550] dark:text-[#A3B0A9]">
              جاري تحميل الصفحة {pageNumber} والتحقق من سلامتها...
            </p>
          </div>
        ) : errorMsg ? (
          <div className="flex min-h-[55vh] flex-col items-center justify-center px-4 text-center">
            {isOfflineBrowser ? (
              <WifiOff className="h-9 w-9 text-[#9C7A3C] dark:text-[#C5A059]" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-9 w-9 text-[#9C7A3C] dark:text-[#C5A059]" aria-hidden="true" />
            )}
            <h3 className="mt-3 font-editorial text-xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
              الصفحة المصوّرة غير متاحة حاليًا
            </h3>
            <p className="mt-2 max-w-md text-sm leading-7 text-[#5A635E] dark:text-[#9BA8A1]">
              {errorMsg}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#1B5E4A] px-4 text-xs font-medium text-white cursor-pointer hover:bg-[#144838] dark:bg-[#2F7D63]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>إعادة المحاولة</span>
              </button>
              <button
                type="button"
                onClick={onOpenDownloadManager}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#1B5E4A] px-4 text-xs font-medium text-[#1B5E4A] cursor-pointer hover:bg-[#EEF4F1] dark:border-[#4DA88A] dark:text-[#7ED3B6] dark:hover:bg-[#192822]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>مدير تحميل الصفحات</span>
              </button>
              {onSwitchToTextMode && (
                <button
                  type="button"
                  onClick={onSwitchToTextMode}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#9C7A3C] bg-[#FAF7F2] px-4 text-xs font-semibold text-[#705320] cursor-pointer hover:bg-[#F3ECE0] dark:border-[#C5A059] dark:bg-[#241E15] dark:text-[#E7CE98]"
                >
                  <Type className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>التبديل إلى النص القرآني الموثّق (يعمل دون إنترنت)</span>
                </button>
              )}
            </div>
            <p className="mt-4 text-[11px] text-[#6B746F] dark:text-[#86948C]">
              حفاظًا على الأمانة القرآنية، لا تُستبدل الصفحات المفقودة بأي صور بديلة أو مولّدة بالذكاء الاصطناعي.
            </p>
          </div>
        ) : objectUrl ? (
          <div className="flex justify-center">
            <img
              src={objectUrl}
              alt={`صفحة المصحف الشريف رقم ${pageNumber} — مصحف المدينة النبوية`}
              draggable={false}
              className="block max-w-none select-none rounded-lg transition-transform duration-150"
              style={{
                width: zoom === 1 ? 'min(100%, 720px)' : `${Math.round(720 * zoom)}px`,
                height: 'auto',
                filter: imgFilter,
              }}
            />
          </div>
        ) : null}
      </div>

      {/* Bottom quick RTL page turn bar */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <button
          type="button"
          onClick={() => onChangePage(Math.max(1, pageNumber - 1))}
          disabled={pageNumber <= 1}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4CFC3] bg-white px-4 font-medium text-[#1E2421] cursor-pointer hover:bg-[#F3F2ED] disabled:opacity-40 dark:border-[#2E3B36] dark:bg-[#18201D] dark:text-[#EDF1EE] dark:hover:bg-[#222D28]"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
          <span>الصفحة السابقة</span>
        </button>

        <span className="text-[11px] text-[#6B746F] dark:text-[#8A9890]">
          اسحب يمينًا للتالي أو يسارًا للسابق
        </span>

        <button
          type="button"
          onClick={() => onChangePage(Math.min(604, pageNumber + 1))}
          disabled={pageNumber >= 604}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4CFC3] bg-white px-4 font-medium text-[#1E2421] cursor-pointer hover:bg-[#F3F2ED] disabled:opacity-40 dark:border-[#2E3B36] dark:bg-[#18201D] dark:text-[#EDF1EE] dark:hover:bg-[#222D28]"
        >
          <span>الصفحة التالية</span>
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
