import {
  ArrowLeft,
  BookOpen,
  Download,
  Headphones,
  Heart,
  Mic,
  ScrollText,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { HifzLogo } from '../components/common/HifzLogo';
import type { AppRoute } from '../types/navigation';

interface AboutPageProps {
  onNavigate: (route: AppRoute) => void;
}

const SECTIONS: Array<{ route: AppRoute; title: string; description: string; icon: typeof BookOpen }> = [
  {
    route: 'memorize',
    title: 'نظام الحفظ اليومي',
    description: 'حفظ متدرج بالنص القرآني المعتمد برواية حفص عن عاصم مع الإخفاء التدريجي وخطط يومية وأسبوعية.',
    icon: BookOpen,
  },
  {
    route: 'review',
    title: 'المراجعة المتباعدة',
    description: 'جدولة ذكية للمحفوظ تعيد الآيات التي تواجه فيها صعوبة وتزيد الفترات كلما ثبت حفظك.',
    icon: ShieldCheck,
  },
  {
    route: 'recite',
    title: 'التسميع الذكي المباشر',
    description: 'استماع مستمر ومتابعة كلمة بكلمة مع منع التخطي والتلميحات المتدرجة وحفظ الكلمات الصعبة.',
    icon: Mic,
  },
  {
    route: 'reciters',
    title: 'القراء والتلاوات القرآنية',
    description: 'تلاوات حقيقية لثمانية قراء معتمدين مع صفحات مستقلة لكل قارئ وتنزيل اختياري للاستماع بدون إنترنت.',
    icon: Headphones,
  },
  {
    route: 'hadith',
    title: 'الأحاديث النبوية الشريفة',
    description: 'الأربعون النووية والقدسية والكتب الستة بنصوصها الأصلية ودرجات الحكم الواردة من المصدر فقط.',
    icon: ScrollText,
  },
  {
    route: 'tafsir',
    title: 'تفسير القرآن الكريم',
    description: 'ربط جميع سور القرآن بالميسر وابن كثير والسعدي والجلالين لمعاني الكلمات مع المفضلة.',
    icon: BookOpen,
  },
  {
    route: 'seerah',
    title: 'السيرة النبوية الشريفة ﷺ',
    description: 'واحد وعشرون بابًا زمنيًا موثقًا مع تمييز المرويات والاختبارات والمفضلة.',
    icon: Heart,
  },
  {
    route: 'tajweed',
    title: 'تعلم التجويد وقسم الأطفال',
    description: 'ثماني وحدات تجويد موثقة وبيئة هادئة مخصصة للأطفال بإشراف ولي الأمر.',
    icon: Sparkles,
  },
];

export function AboutPage({ onNavigate }: AboutPageProps) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      {/* Brand hero */}
      <section className="flex flex-col items-center rounded-2xl border border-[#DCE3EE] bg-white px-6 py-12 text-center sm:px-10 dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <HifzLogo variant="stacked" showArabic />
        <p className="mt-4 text-xs font-medium text-[#9A6E1B] dark:text-[#E0BC6D]">
          من نحن · هوية ومعلومات المشروع
        </p>
        <h1 className="mt-2 pt-1 font-editorial text-3xl font-bold leading-[1.5] text-[#0D1B2E] sm:text-4xl dark:text-[#F1F5FA]">
          منصة <span dir="ltr">HIFZ by AMIR</span>
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-8 text-[#3E5168] sm:text-base dark:text-[#B8C7DB]">
          مشروع تعليمي مجاني بالكامل يهدف إلى مساعدة المسلمين من الكبار والأطفال على حفظ القرآن الكريم ومراجعته وتسميعه
          وتعلّم التجويد والتفسير والسيرة والأحاديث النبوية في بيئة هادئة تحترم سلامة النص الموثّق وخصوصية المتعلم.
        </p>
      </section>

      {/* Mission & Founder */}
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-[#DCE3EE] bg-white p-6 sm:p-8 dark:border-[#1F3350] dark:bg-[#0E1C31]">
          <h2 className="font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">فكرة المشروع ورسالته</h2>
          <p className="mt-3 text-sm leading-8 text-[#3E5168] dark:text-[#B8C7DB]">
            بدأت فكرة <strong>HIFZ by AMIR</strong> لتوفير مساحة قرآنية بسيطة وخالية من الإعلانات والاشتراكات، تجمع بين
            الأمانة العلمية في نقل النصوص الشرعية وبين أدوات تنظيم الحفظ والمراجعة الحديثة. نلتزم بعدم استخدام الذكاء
            الاصطناعي لتوليد أو تعديل القرآن أو الأحاديث أو التفاسير.
          </p>
          <p className="mt-3 text-sm leading-8 text-[#3E5168] dark:text-[#B8C7DB]">
            تُبنى المنصة على حساب واحد يجمع تقدمك على الموقع الإلكتروني وتطبيق Android المستقل عند ربطه، مع بقاء التكلفة
            صفرًا لجميع المستخدمين.
          </p>
        </section>

        <section className="rounded-xl border border-[#DCE3EE] bg-white p-6 sm:p-8 dark:border-[#1F3350] dark:bg-[#0E1C31]">
          <h2 className="font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">المؤسس ومعلومات التطبيق</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between border-b border-[#DCE3EE] pb-2.5 dark:border-[#1F3350]">
              <dt className="text-[#52667D] dark:text-[#94A9C4]">اسم المشروع</dt>
              <dd className="font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]" dir="ltr">HIFZ by AMIR</dd>
            </div>
            <div className="flex items-center justify-between border-b border-[#DCE3EE] pb-2.5 dark:border-[#1F3350]">
              <dt className="text-[#52667D] dark:text-[#94A9C4]">الاسم العربي</dt>
              <dd className="font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">حِفْظ بواسطة أمير</dd>
            </div>
            <div className="flex items-center justify-between border-b border-[#DCE3EE] pb-2.5 dark:border-[#1F3350]">
              <dt className="text-[#52667D] dark:text-[#94A9C4]">المؤسس</dt>
              <dd className="font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">أمير صالح (AMIR)</dd>
            </div>
            <div className="flex items-center justify-between border-b border-[#DCE3EE] pb-2.5 dark:border-[#1F3350]">
              <dt className="text-[#52667D] dark:text-[#94A9C4]">الرواية المعتمدة</dt>
              <dd className="font-medium text-[#0D1B2E] dark:text-[#F1F5FA]">حفص عن عاصم (Tanzil v1.1)</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[#52667D] dark:text-[#94A9C4]">التكلفة</dt>
              <dd className="font-medium text-[#12694D] dark:text-[#5CC4A0]">مجاني بالكامل · بدون إعلانات</dd>
            </div>
          </dl>
          <p className="mt-4 text-xs leading-6 text-[#5A6E85] dark:text-[#8398B5]">
            هذا المشروع مبادرة تعليمية مستقلة، ولا يدّعي صفة شركة أو علامة تجارية مسجلة.
          </p>
        </section>
      </div>

      {/* Sections Directory */}
      <section className="mt-10">
        <h2 className="font-editorial text-2xl font-bold text-[#0D1B2E] sm:text-3xl dark:text-[#F1F5FA]">
          أقسام المنصة وخدماتها
        </h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SECTIONS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => onNavigate(item.route)}
                className="flex flex-col items-start justify-between rounded-xl border border-[#DCE3EE] bg-white p-5 text-right cursor-pointer transition-colors hover:border-[#12694D] dark:border-[#1F3350] dark:bg-[#0E1C31] dark:hover:border-[#5CC4A0]"
              >
                <div>
                  <Icon className="h-5 w-5 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
                  <h3 className="mt-3 text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-6 text-[#52667D] dark:text-[#94A9C4]">{item.description}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#12694D] dark:text-[#5CC4A0]">
                  <span>افتح القسم</span>
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Logo Showcase (Light & Dark + Android Icon download) */}
      <section className="mt-10 rounded-xl border border-[#DCE3EE] bg-white p-6 sm:p-8 dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <h2 className="font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
          الشعار والهوية البصرية (النسخة الفاتحة والداكنة)
        </h2>
        <p className="mt-2 text-xs leading-6 text-[#52667D] dark:text-[#94A9C4]">
          صُمم الشعار ليكون بسيطًا وواضحًا ومناسبًا للموقع الإلكتروني وأيقونة تطبيق Android.
        </p>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-[#DCE3EE] bg-[#F5F7FB] p-8">
            <HifzLogo variant="full" tone="light" showArabic />
            <a
              href="/hifz-icon.svg"
              download="hifz-by-amir-icon-light.svg"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#12694D] px-3.5 text-xs font-medium text-[#12694D] hover:bg-[#EAF1F8]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تحميل أيقونة التطبيق (فاتح SVG)</span>
            </a>
          </div>
          <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-[#1F3350] bg-[#07111F] p-8">
            <HifzLogo variant="full" tone="dark" showArabic />
            <a
              href="/hifz-icon-dark.svg"
              download="hifz-by-amir-icon-dark.svg"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#5CC4A0] px-3.5 text-xs font-medium text-[#5CC4A0] hover:bg-[#1B2A24]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تحميل أيقونة التطبيق (داكن SVG)</span>
            </a>
          </div>
        </div>
      </section>

      {/* Support & Transparency */}
      <section className="mt-8 rounded-xl border border-[#DCE3EE] bg-[#FAF7F2] p-6 sm:p-8 dark:border-[#3D3628] dark:bg-[#1E1C17]">
        <h2 className="text-base font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">التواصل والدعم</h2>
        <p className="mt-2 text-sm leading-7 text-[#3E5168] dark:text-[#B3C2D6]">
          لتفاصيل التوثيق والخصوصية أو التحقق من المصادر المعتمدة في <strong>HIFZ by AMIR</strong>، يمكنك مراجعة{' '}
          <button
            type="button"
            onClick={() => onNavigate('sources')}
            className="font-medium text-[#12694D] underline underline-offset-4 cursor-pointer dark:text-[#5CC4A0]"
          >
            صفحة المصادر والتحقق
          </button>{' '}
          أو{' '}
          <button
            type="button"
            onClick={() => onNavigate('privacy')}
            className="font-medium text-[#12694D] underline underline-offset-4 cursor-pointer dark:text-[#5CC4A0]"
          >
            سياسة الخصوصية
          </button>
          .
        </p>
      </section>
    </div>
  );
}
