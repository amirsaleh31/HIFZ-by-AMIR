import { Check, CheckCircle2, Copy, Globe, Share2, Smartphone, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { HifzLogo } from '../components/common/HifzLogo';
import { PWAInstallButton } from '../components/common/PWAStatusWidgets';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function InstallPage() {
  const { isInstalled } = usePWAInstall();
  const [copied, setCopied] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);

  const appUrl =
    typeof window !== 'undefined'
      ? window.location.origin + '/'
      : 'https://hifz-by-amir.pages.dev/';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      setShareNote('تم نسخ رابط التطبيق بنجاح. يمكنك مشاركته الآن.');
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setShareNote('تعذر النسخ التلقائي — يمكنك تحديد الرابط ونسخه يدويًا.');
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator === 'undefined' || !navigator.share) {
      await handleCopy();
      return;
    }
    try {
      await navigator.share({
        title: 'HIFZ by AMIR – حِفْظ بواسطة أمير',
        text: 'منصة مجانية لحفظ القرآن الكريم ومراجعته وتسميعه وتعلم التجويد برواية حفص عن عاصم — قابلة للتثبيت مباشرة على الهاتف.',
        url: appUrl,
      });
    } catch {
      // user canceled share
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      {/* Hero */}
      <section className="flex flex-col items-center rounded-2xl border border-[#DCE3EE] bg-white px-6 py-12 text-center sm:px-10 dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <HifzLogo variant="stacked" showArabic />
        <p className="mt-4 text-xs font-medium text-[#9A6E1B] dark:text-[#E0BC6D]">
          تطبيق قابل للتثبيت مباشرة من المتصفح · بدون متجر · مجاني بالكامل
        </p>
        <h1 className="mt-2 pt-1 font-editorial text-3xl font-bold leading-[1.5] text-[#0D1B2E] sm:text-4xl dark:text-[#F1F5FA]">
          تثبيت ومشاركة تطبيق HIFZ by AMIR
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-8 text-[#3E5168] dark:text-[#B8C7DB]">
          ثبّت التطبيق مباشرة من المتصفح على هاتف Android أو iPhone أو جهاز الكمبيوتر ليعمل في نافذة مستقلة بدون
          واجهة المتصفح وبأداء سريع ودعم للعمل دون إنترنت.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <PWAInstallButton label="تثبيت HIFZ" className="min-h-[46px] px-7" />
          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-lg border border-[#C5D0E0] bg-white px-5 text-sm font-medium text-[#0D1B2E] cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:bg-[#0E1C31] dark:text-[#F1F5FA]"
          >
            <Share2 className="h-4 w-4 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
            <span>مشاركة التطبيق</span>
          </button>
        </div>

        {isInstalled && (
          <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#12694D] dark:text-[#5CC4A0]">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>أنت تستخدم التطبيق المثبّت حاليًا في الوضع المستقل.</span>
          </p>
        )}
      </section>

      {/* Share URL Box */}
      <section className="mt-8 rounded-xl border border-[#DCE3EE] bg-white p-6 sm:p-8 dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <h2 className="font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">رابط التطبيق للمشاركة</h2>
        <p className="mt-1.5 text-xs text-[#52667D] dark:text-[#94A9C4]">
          انسخ الرابط الحالي وأرسله لأصدقائك أو عائلتك ليفتحوه ويثبّتوا HIFZ by AMIR مجانًا.
        </p>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            readOnly
            dir="ltr"
            value={appUrl}
            onFocus={(e) => e.currentTarget.select()}
            className="h-11 flex-1 rounded-lg border border-[#C5D0E0] bg-[#F5F7FB] px-4 font-mono text-xs text-[#0D1B2E] dark:border-[#2B4469] dark:bg-[#07111F] dark:text-[#F1F5FA]"
          />
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#12694D] px-5 text-sm font-medium text-white cursor-pointer hover:bg-[#0D523C] dark:bg-[#1B7D5D]"
          >
            {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            <span>{copied ? 'تم النسخ' : 'نسخ الرابط'}</span>
          </button>
        </div>
        {shareNote && <p className="mt-2.5 text-xs text-[#12694D] dark:text-[#5CC4A0]">{shareNote}</p>}
      </section>

      {/* Step-by-Step Guides */}
      <section className="mt-8 grid gap-5 md:grid-cols-3">
        <article className="rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
          <Smartphone className="h-5 w-5 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
          <h3 className="mt-3 text-base font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">Android (Chrome / Edge)</h3>
          <ol className="mt-3 list-decimal pr-5 space-y-2 text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">
            <li>افتح رابط التطبيق في متصفح <strong>Google Chrome</strong>.</li>
            <li>اضغط زر <strong>«تثبيت HIFZ»</strong> أعلاه إن ظهر، أو اضغط قائمة <strong>⋮</strong> في الأعلى.</li>
            <li>اختر <strong>تثبيت التطبيق (Install app)</strong>.</li>
            <li>ستظهر أيقونة <strong>HIFZ by AMIR</strong> على الشاشة الرئيسية وتفتح في نافذة مستقلة.</li>
          </ol>
        </article>

        <article className="rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
          <Smartphone className="h-5 w-5 text-[#9A6E1B] dark:text-[#E0BC6D]" aria-hidden="true" />
          <h3 className="mt-3 text-base font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">iPhone / iPad (Safari)</h3>
          <ol className="mt-3 list-decimal pr-5 space-y-2 text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">
            <li>افتح رابط التطبيق داخل متصفح <strong>Safari</strong>.</li>
            <li>اضغط أيقونة <strong>المشاركة (Share)</strong> أسفل الشاشة.</li>
            <li>اختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.</li>
            <li>اضغط <strong>إضافة (Add)</strong> لتجد الأيقونة بجانب تطبيقاتك.</li>
          </ol>
        </article>

        <article className="rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
          <Globe className="h-5 w-5 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
          <h3 className="mt-3 text-base font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">الكمبيوتر (Windows / Mac)</h3>
          <ol className="mt-3 list-decimal pr-5 space-y-2 text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">
            <li>افتح رابط التطبيق في <strong>Chrome</strong> أو <strong>Edge</strong>.</li>
            <li>اضغط أيقونة التثبيت داخل شريط العنوان أو زر <strong>«تثبيت HIFZ»</strong>.</li>
            <li>أكد التثبيت ليُفتح التطبيق في نافذة مستقلة على سطح المكتب.</li>
          </ol>
        </article>
      </section>

      {/* Offline Capabilities */}
      <section className="mt-8 rounded-xl border border-[#DCE3EE] bg-white p-6 sm:p-8 dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <div className="flex items-center gap-2">
          <WifiOff className="h-5 w-5 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
          <h2 className="font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
            ماذا يعمل دون إنترنت؟
          </h2>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 text-xs leading-7">
          <div className="rounded-lg bg-[#EAF1F8] p-4 text-[#0D523C] dark:bg-[#132540] dark:text-[#A3DCC7]">
            <p className="font-semibold">يعمل دون إنترنت بعد الفتح الأول:</p>
            <ul className="mt-2 list-disc pr-4 space-y-1">
              <li>واجهة التطبيق الكاملة وجميع الصفحات الأساسية.</li>
              <li>نص القرآن الكريم كاملًا برواية حفص عن عاصم (موثّق ومتحقَّق من سلامته).</li>
              <li>السور التي نزّلتها يدويًا من قسم القراء للاستماع دون إنترنت.</li>
              <li>صفحات التفسير والأحاديث التي فتحتها سابقًا (مخزنة مؤقتًا).</li>
              <li>دروس التجويد والسيرة وفحص جودة الميكروفون محليًا.</li>
            </ul>
          </div>
          <div className="rounded-lg bg-[#FAF7F2] p-4 text-[#3E5168] dark:bg-[#1E1C17] dark:text-[#B3C2D6]">
            <p className="font-semibold">يحتاج اتصال إنترنت:</p>
            <ul className="mt-2 list-disc pr-4 space-y-1">
              <li>تسجيل الدخول ومزامنة تقدمك بين أجهزتك.</li>
              <li>بث تلاوة القراء للسور غير المنزّلة محليًا.</li>
              <li>جلب تفاسير أو أحاديث جديدة لم تُفتح من قبل.</li>
              <li>ميزة الاستماع والتعرف الصوتي المباشر أثناء التسميع.</li>
              <li>المساعد التعليمي المباشر.</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
