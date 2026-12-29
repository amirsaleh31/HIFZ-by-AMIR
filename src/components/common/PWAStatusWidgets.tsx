import { CheckCircle2, Download, RefreshCw, Share, WifiOff, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  className?: string;
  label?: string;
  variant?: 'primary' | 'outline' | 'gold';
  onOpenInstallPage?: () => void;
}

/**
 * Prominent «تثبيت HIFZ» button.
 * - Uses native Chromium beforeinstallprompt when available.
 * - Shows crisp manual instructions modal on iOS Safari / unsupported browsers.
 * - Hides automatically when already launched in standalone installed mode.
 */
export function PWAInstallButton({
  className = '',
  label = 'تثبيت HIFZ',
  variant = 'primary',
  onOpenInstallPage,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [installedToast, setInstalledToast] = useState(false);

  if (isInstalled) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#147A58] dark:text-[#5CC4A0]">
        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
        <span>مثبّت كتطبيق</span>
      </span>
    );
  }

  const handleClick = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'accepted') setInstalledToast(true);
      return;
    }
    setShowGuide(true);
  };

  const variantClasses =
    variant === 'gold'
      ? 'bg-[#C99A3B] text-[#07111F] hover:bg-[#B4842A] dark:bg-[#D8AD54] dark:text-[#07111F] dark:hover:bg-[#E7C87E]'
      : variant === 'outline'
        ? 'border border-[#C5D0E0] bg-white text-[#102A43] hover:bg-[#EEF2F7] dark:border-[#2C466B] dark:bg-[#0E1C31] dark:text-[#F1F5FA] dark:hover:bg-[#162B4A]'
        : 'bg-[#102A43] text-white hover:bg-[#0A1D30] dark:bg-[#1E7E5B] dark:text-white dark:hover:bg-[#18694C]';

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium whitespace-nowrap cursor-pointer transition-colors ${variantClasses} ${className}`}
      >
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </button>

      {installedToast && (
        <span className="text-xs font-medium text-[#147A58] dark:text-[#5CC4A0]">
          تم تثبيت HIFZ by AMIR بنجاح!
        </span>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#07111F]/65 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="تعليمات تثبيت تطبيق HIFZ by AMIR"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#DCE3EE] bg-white p-6 shadow-2xl dark:border-[#1F3350] dark:bg-[#0E1C31]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                  تثبيت HIFZ by AMIR على جهازك
                </h3>
                <p className="mt-1 text-xs text-[#5A6E85] dark:text-[#8DA3BF]">
                  يعمل التطبيق مباشرة دون متجر تطبيقات ودون أي تكلفة.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="إغلاق"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE3EE] text-[#3E5168] cursor-pointer hover:bg-[#EEF2F7] dark:border-[#1F3350] dark:text-[#B8C7DB] dark:hover:bg-[#162B4A]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 space-y-3 text-sm leading-7 text-[#2A3B50] dark:text-[#CBD7E6]">
              {isIOS ? (
                <div className="rounded-xl border border-[#DCE3EE] bg-[#F5F7FB] p-4 dark:border-[#1F3350] dark:bg-[#07111F]">
                  <p className="font-semibold text-[#102A43] dark:text-[#E0BC6D]">على iPhone / iPad (متصفح Safari):</p>
                  <ol className="mt-2 list-decimal pr-5 space-y-1 text-xs leading-6">
                    <li>
                      اضغط على زر <strong className="inline-flex items-center gap-1">المشاركة <Share className="h-3 w-3 inline" /></strong> في شريط Safari.
                    </li>
                    <li>مرّر للأسفل واختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.</li>
                    <li>اضغط <strong>إضافة (Add)</strong> لتظهر أيقونة HIFZ by AMIR على هاتفك.</li>
                  </ol>
                </div>
              ) : isAndroid ? (
                <div className="rounded-xl border border-[#DCE3EE] bg-[#F5F7FB] p-4 dark:border-[#1F3350] dark:bg-[#07111F]">
                  <p className="font-semibold text-[#102A43] dark:text-[#E0BC6D]">على Android (متصفح Chrome):</p>
                  <ol className="mt-2 list-decimal pr-5 space-y-1 text-xs leading-6">
                    <li>اضغط على قائمة النقاط الثلاث <strong>⋮</strong> أعلى المتصفح.</li>
                    <li>اختر <strong>تثبيت التطبيق</strong> أو <strong>الإضافة إلى الشاشة الرئيسية</strong>.</li>
                    <li>أكد التثبيت لتعمل المنصة في نافذة مستقلة بدون شريط المتصفح.</li>
                  </ol>
                </div>
              ) : (
                <div className="rounded-xl border border-[#DCE3EE] bg-[#F5F7FB] p-4 dark:border-[#1F3350] dark:bg-[#07111F]">
                  <p className="font-semibold text-[#102A43] dark:text-[#E0BC6D]">على الكمبيوتر أو المتصفحات الأخرى:</p>
                  <ol className="mt-2 list-decimal pr-5 space-y-1 text-xs leading-6">
                    <li>على Chrome أو Edge: اضغط على أيقونة التثبيت في شريط العنوان أو القائمة <strong>⋮</strong> ← <strong>تثبيت HIFZ</strong>.</li>
                    <li>على الهاتف (Android): قائمة Chrome ← <strong>تثبيت التطبيق</strong>.</li>
                    <li>على iPhone (Safari): زر المشاركة ← <strong>إضافة إلى الشاشة الرئيسية</strong>.</li>
                  </ol>
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {onOpenInstallPage && (
                <button
                  type="button"
                  onClick={() => {
                    setShowGuide(false);
                    onOpenInstallPage();
                  }}
                  className="flex-1 min-h-[42px] rounded-xl border border-[#C5D0E0] px-4 text-xs font-medium text-[#102A43] cursor-pointer hover:bg-[#EEF2F7] dark:border-[#2C466B] dark:text-[#F1F5FA] dark:hover:bg-[#162B4A]"
                >
                  عرض الدليل الكامل والمشاركة
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex-1 min-h-[42px] rounded-xl bg-[#102A43] px-4 text-xs font-medium text-white cursor-pointer hover:bg-[#0A1D30] dark:bg-[#D8AD54] dark:text-[#07111F]"
              >
                حسنًا، فهمت
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Calm non-intrusive offline connectivity badge positioned cleanly above mobile bottom nav.
 */
export function OfflineBanner({ hasBottomPlayer = false }: { hasBottomPlayer?: boolean }) {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className={`fixed ${
        hasBottomPlayer ? 'bottom-[136px] lg:bottom-24' : 'bottom-[74px] lg:bottom-4'
      } right-4 z-40 flex items-center gap-2 rounded-xl border border-[#D8AD54]/60 bg-[#FDF6E7] px-4 py-2.5 text-xs font-medium text-[#6F4E11] shadow-md transition-[bottom] duration-200 dark:border-[#B4842A]/60 dark:bg-[#231B0E] dark:text-[#F3DC9E]`}
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>وضع عدم الاتصال — المصحف النصي والصفحات والتلاوات المنزّلة متاحة محليًا.</span>
    </div>
  );
}

/**
 * Registers the Workbox service worker and shows a friendly update button when a new release arrives.
 */
export function PWAUpdateNotice({ hasBottomPlayer = false }: { hasBottomPlayer?: boolean }) {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [updateFn, setUpdateFn] = useState<(() => Promise<void>) | null>(null);

  useEffect(() => {
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        setNeedRefresh(true);
        setUpdateFn(() => () => updateSW(true));
      },
      onOfflineReady() {
        // Ready silently for offline use
      },
    });
  }, []);

  if (!needRefresh || !updateFn) return null;

  return (
    <div
      role="alert"
      className={`fixed ${
        hasBottomPlayer ? 'bottom-[136px] lg:bottom-24' : 'bottom-[74px] lg:bottom-4'
      } left-4 z-40 flex items-center gap-3 rounded-xl border border-[#DCE3EE] bg-white px-4 py-3 text-xs shadow-lg transition-[bottom] duration-200 dark:border-[#1F3350] dark:bg-[#0E1C31]`}
    >
      <span className="text-[#0D1B2E] dark:text-[#F1F5FA]">تحديث جديد متاح لتطبيق HIFZ by AMIR.</span>
      <button
        type="button"
        onClick={() => void updateFn()}
        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#147A58] px-3 font-medium text-white cursor-pointer hover:bg-[#0E6246] dark:bg-[#1D946C]"
      >
        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        <span>تحديث الآن</span>
      </button>
    </div>
  );
}
