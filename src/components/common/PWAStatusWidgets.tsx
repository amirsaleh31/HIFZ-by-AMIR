import { CheckCircle2, Download, RefreshCw, Share, WifiOff, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  className?: string;
  label?: string;
  variant?: 'primary' | 'outline';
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
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B5E4A] dark:text-[#4DA88A]">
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
    variant === 'outline'
      ? 'border border-[#1B5E4A] bg-white text-[#1B5E4A] hover:bg-[#EEF4F1] dark:border-[#4DA88A] dark:bg-[#18201D] dark:text-[#7ED3B6] dark:hover:bg-[#1F2E28]'
      : 'bg-[#1B5E4A] text-white hover:bg-[#144838] dark:bg-[#2F7D63] dark:text-white dark:hover:bg-[#266852]';

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg px-5 text-sm font-medium cursor-pointer transition-colors ${variantClasses} ${className}`}
      >
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </button>

      {installedToast && (
        <span className="text-xs font-medium text-[#1B5E4A] dark:text-[#4DA88A]">
          تم تثبيت HIFZ by AMIR بنجاح!
        </span>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="تعليمات تثبيت تطبيق HIFZ by AMIR"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E5E2DA] bg-white p-6 shadow-xl dark:border-[#28332F] dark:bg-[#18201D]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
                  تثبيت HIFZ by AMIR على جهازك
                </h3>
                <p className="mt-1 text-xs text-[#5A635E] dark:text-[#9BA8A1]">
                  يعمل التطبيق مباشرة دون Google Play Store ودون أي تكلفة.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="إغلاق"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E2DA] text-[#4C5550] cursor-pointer dark:border-[#28332F] dark:text-[#C5CFC9]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 space-y-3 text-sm leading-7 text-[#333B37] dark:text-[#CBD4CE]">
              {isIOS ? (
                <div className="rounded-xl bg-[#F7F6F2] p-4 dark:bg-[#111614]">
                  <p className="font-semibold text-[#1B5E4A] dark:text-[#4DA88A]">على iPhone / iPad (متصفح Safari):</p>
                  <ol className="mt-2 list-decimal pr-5 space-y-1 text-xs leading-6">
                    <li>
                      اضغط على زر <strong className="inline-flex items-center gap-1">المشاركة <Share className="h-3 w-3 inline" /></strong> في شريط Safari.
                    </li>
                    <li>مرّر للأسفل واختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.</li>
                    <li>اضغط <strong>إضافة (Add)</strong> لتظهر أيقونة HIFZ by AMIR على هاتفك.</li>
                  </ol>
                </div>
              ) : isAndroid ? (
                <div className="rounded-xl bg-[#F7F6F2] p-4 dark:bg-[#111614]">
                  <p className="font-semibold text-[#1B5E4A] dark:text-[#4DA88A]">على Android (متصفح Chrome):</p>
                  <ol className="mt-2 list-decimal pr-5 space-y-1 text-xs leading-6">
                    <li>اضغط على قائمة النقاط الثلاث <strong>⋮</strong> أعلى المتصفح.</li>
                    <li>اختر <strong>تثبيت التطبيق</strong> أو <strong>الإضافة إلى الشاشة الرئيسية</strong>.</li>
                    <li>أكد التثبيت لتعمل المنصة في نافذة مستقلة بدون شريط المتصفح.</li>
                  </ol>
                </div>
              ) : (
                <div className="rounded-xl bg-[#F7F6F2] p-4 dark:bg-[#111614]">
                  <p className="font-semibold text-[#1B5E4A] dark:text-[#4DA88A]">على الكمبيوتر أو المتصفحات الأخرى:</p>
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
                  className="flex-1 min-h-[40px] rounded-lg border border-[#1B5E4A] px-4 text-xs font-medium text-[#1B5E4A] cursor-pointer dark:border-[#4DA88A] dark:text-[#4DA88A]"
                >
                  عرض الدليل الكامل والمشاركة
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex-1 min-h-[40px] rounded-lg bg-[#1B5E4A] px-4 text-xs font-medium text-white cursor-pointer dark:bg-[#2F7D63]"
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
 * Calm non-intrusive offline connectivity badge.
 */
export function OfflineBanner({ hasBottomPlayer = false }: { hasBottomPlayer?: boolean }) {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className={`fixed ${hasBottomPlayer ? 'bottom-24' : 'bottom-4'} right-4 z-40 flex items-center gap-2 rounded-xl border border-amber-300 bg-[#FAF4E8] px-4 py-2.5 text-xs font-medium text-[#7D5E24] shadow-md transition-[bottom] duration-200 dark:border-amber-800/60 dark:bg-[#282217] dark:text-[#E5C98A]`}
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>وضع عدم الاتصال — المصحف والصفحات والتلاوات المنزّلة متاحة محليًا.</span>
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
      className={`fixed ${hasBottomPlayer ? 'bottom-24' : 'bottom-4'} left-4 z-40 flex items-center gap-3 rounded-xl border border-[#1B5E4A]/30 bg-white px-4 py-3 text-xs shadow-lg transition-[bottom] duration-200 dark:border-[#4DA88A]/40 dark:bg-[#18201D]`}
    >
      <span className="text-[#1E2421] dark:text-[#EDF1EE]">تحديث جديد متاح لتطبيق HIFZ by AMIR.</span>
      <button
        type="button"
        onClick={() => void updateFn()}
        className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg bg-[#1B5E4A] px-3 font-medium text-white cursor-pointer dark:bg-[#2F7D63]"
      >
        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        <span>تحديث الآن</span>
      </button>
    </div>
  );
}
