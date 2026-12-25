import {
  BookOpen,
  EyeOff,
  Headphones,
  Mic,
  ShieldCheck,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';

interface ReciteTutorialModalProps {
  open: boolean;
  onClose: (dontShowAgain?: boolean) => void;
}

const TUTORIAL_STEPS = [
  {
    icon: Mic,
    title: '١. الميكروفون وجودة الصوت',
    body: 'اختر السورة ونطاق الآيات ثم اضغط «بدء التسميع المباشر». راقب مؤشر جودة الصوت؛ إذا ظهرت الجودة «منخفضة» فلن يُحسب خطأ ظلمًا حتى تعيد نطق الكلمة بوضوح.',
  },
  {
    icon: Volume2,
    title: '٢. أنماط التصحيح الصوتي الثلاثة',
    body: 'يمكنك اختيار: التصحيح الفوري من أول خطأ، أو بعد عدد محدد من المحاولات (١–٥)، أو الوضع اليدوي فقط لتستدعي صوت الشيخ متى شئت.',
  },
  {
    icon: Sparkles,
    title: '٣. التلقين الذكي عند السكوت',
    body: 'عند التردد يمكنك اختيار: تلميح بصري، تلقين كلمة واحدة، كلمتين، إكمال حتى نهاية الآية، أو تشغيل الآية كاملة. التلقين يُسجّل بشكل منفصل عن الأخطاء المؤكدة.',
  },
  {
    icon: Headphones,
    title: '٤. القراء الثمانية والتقسيم المقطعي',
    body: 'يدعم التسميع جميع القراء الثمانية (والعفاسي افتراضيًا). القراء ذوو التوقيت المعتمد يتيحون تقطيعًا على مستوى الكلمة، والآخرون ينتقلون تلقائيًا لتلاوة الآية كاملة.',
  },
  {
    icon: EyeOff,
    title: '٥. وضع الامتحان (عيون مغلقة)',
    body: 'فعّل «وضع الامتحان» ثم اخفِ النص بالكامل (أو فعّل خيار «امتحان بعيون مغلقة») لاختبار حفظك اعتمادًا على السمع والذاكرة فقط دون أي تلميحات مرئية.',
  },
  {
    icon: ShieldCheck,
    title: '٦. تقرير الأخطاء والشفافية العلمية',
    body: 'في نهاية الجلسة تُحفَظ الكلمات الصعبة وكلمات التلقين ومدة الجلسة في تقريرك ولوحة المتابعة. التعرف الصوتي يعتمد مجانًا على Web Speech API في المتصفح (يتطلب إنترنت)، ولا يُعدّ بديلًا عن المعلم المجاز.',
  },
];

export function ReciteTutorialModal({ open, onClose }: ReciteTutorialModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="دليل استخدام التسميع الذكي"
      onClick={() => onClose(false)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4 backdrop-blur-[2px]"
    >
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#DFD9CB] bg-white shadow-2xl dark:border-[#2C3A34] dark:bg-[#141A18]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#EAE7DF] px-5 py-4 dark:border-[#25302C]">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 shrink-0 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
            <div>
              <h2 className="font-editorial text-2xl font-bold leading-[1.4] text-[#1E2421] dark:text-[#EDF1EE]">
                دليل التسميع الذكي السريع
              </h2>
              <p className="text-xs text-[#5A635E] dark:text-[#9BA8A1]">
                كل ما تحتاجه لتسميع متقن ومجاني تمامًا فوق النص العثماني المعتمد.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onClose(false)}
            aria-label="إغلاق الدليل"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E5E2DA] text-[#4C5550] cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:text-[#C5CFC9]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <div className="grid gap-3.5 sm:grid-cols-2">
            {TUTORIAL_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.title}
                  className="rounded-xl border border-[#EAE7DF] bg-[#FAF9F6] p-4 dark:border-[#28332F] dark:bg-[#18201D]"
                >
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4 shrink-0 text-[#9C7A3C] dark:text-[#C5A059]" aria-hidden="true" />
                    <h3 className="text-xs font-bold text-[#1E2421] dark:text-[#EDF1EE]">{step.title}</h3>
                  </div>
                  <p className="mt-2 text-xs leading-6 text-[#4C5550] dark:text-[#A3B0A9]">{step.body}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAE7DF] bg-[#FAF9F6] px-5 py-3 dark:border-[#25302C] dark:bg-[#111614]">
          <button
            type="button"
            onClick={() => onClose(true)}
            className="inline-flex min-h-[38px] items-center rounded-lg border border-[#D4CFC3] px-4 text-xs font-medium text-[#4C5550] cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:text-[#A3B0A9]"
          >
            فهمت، لا تُظهر مجددًا
          </button>
          <button
            type="button"
            onClick={() => onClose(false)}
            className="inline-flex min-h-[38px] items-center rounded-lg bg-[#1B5E4A] px-5 text-xs font-medium text-white cursor-pointer hover:bg-[#144838] dark:bg-[#2F7D63]"
          >
            ابدأ التسميع الآن
          </button>
        </div>
      </div>
    </div>
  );
}
