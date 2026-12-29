import { ArrowLeft, Award, GraduationCap } from 'lucide-react';
import { useMemo } from 'react';
import { NavIcon } from '../components/common/NavIcon';
import { useAuth } from '../context/AuthContext';
import { loadLocalCertificates } from '../lib/certificates';
import { loadLocalCurriculumProgress } from '../lib/curriculum-engine';
import { evaluateStageReadiness } from '../lib/education-taxonomy';
import type { NavIconKey } from '../lib/navigation-config';
import type { AppRoute } from '../types/navigation';

interface LearningHubPageProps {
  onNavigate: (route: AppRoute) => void;
}

interface HubItem {
  id: string;
  route: AppRoute;
  titleAr: string;
  descAr: string;
  metaAr: string;
  icon: NavIconKey;
  accent: 'navy' | 'emerald' | 'gold';
}

const ACCENT_ICON_CLASS: Record<HubItem['accent'], string> = {
  navy: 'bg-[#EEF3F9] text-[#102A43] dark:bg-[#142640] dark:text-[#C9DAEE]',
  emerald: 'bg-[#E9F5F0] text-[#12694D] dark:bg-[#112F29] dark:text-[#5CC4A0]',
  gold: 'bg-[#F8F1E1] text-[#9A6E1B] dark:bg-[#2B2416] dark:text-[#E0BC6D]',
};

export function LearningHubPage({ onNavigate }: LearningHubPageProps) {
  const { user } = useAuth();

  const stats = useMemo(() => {
    const uid = user?.uid ?? null;
    const progress = loadLocalCurriculumProgress(uid);
    const certificates = loadLocalCertificates(uid);
    const completedLessons = progress.completedLessonIds.length;
    const attemptsCount = progress.attempts.length;
    const avgQuizPct =
      attemptsCount > 0
        ? Math.round(
            progress.attempts.reduce((sum, a) => sum + a.percent, 0) / attemptsCount,
          )
        : 0;
    const readiness = evaluateStageReadiness({
      currentStageId: 'foundation',
      completedLessonsCount: completedLessons,
      avgQuizPercent: avgQuizPct,
      completedCoursesCount: 0,
    });
    return {
      completedLessons,
      attemptsCount,
      avgQuizPct,
      certificatesCount: certificates.length,
      stageTitle: readiness.currentStage.titleAr,
      nextStageTitle: readiness.nextStage?.titleAr ?? null,
    };
  }, [user?.uid]);

  const items: HubItem[] = [
    {
      id: 'courses',
      route: 'courses',
      titleAr: 'المسارات والمناهج والأقسام العلمية',
      descAr: 'المسارات التعليمية الـ5 والأقسام العلمية الـ12 مع الدروس والاختبارات المنظمة.',
      metaAr: `${stats.completedLessons} درس مكتمل · ${stats.attemptsCount} اختبار`,
      icon: 'graduation-cap',
      accent: 'navy',
    },
    {
      id: 'tajweed',
      route: 'tajweed',
      titleAr: 'دروس التجويد والاختبارات',
      descAr: 'ثماني وحدات تطبيقية في أحكام التجويد برواية حفص عن عاصم مع أسئلة فهم ذاتية.',
      metaAr: '8 وحدات أساسية',
      icon: 'shield-check',
      accent: 'emerald',
    },
    {
      id: 'tafsir',
      route: 'tafsir',
      titleAr: 'التفسير الموثوق',
      descAr: 'الميسر وابن كثير والسعدي والجلالين مرتبطة مباشرةً بالآيات.',
      metaAr: '4 تفاسير معتمدة',
      icon: 'scroll-text',
      accent: 'navy',
    },
    {
      id: 'hadith',
      route: 'hadith',
      titleAr: 'الأحاديث النبوية الشريفة',
      descAr: 'تصفح الأربعين النووية والقدسية والكتب الستة مع نسبة كل حديث لمصدره.',
      metaAr: '8 دواوين موثقة',
      icon: 'layers',
      accent: 'navy',
    },
    {
      id: 'seerah',
      route: 'seerah',
      titleAr: 'دروس السيرة النبوية',
      descAr: 'رحلة زمنية موثقة من 21 بابًا مع اختبارات قصيرة وحفظ المفضلة.',
      metaAr: '21 بابًا زمنيًا',
      icon: 'compass',
      accent: 'gold',
    },
    {
      id: 'ask-religion',
      route: 'ask-religion',
      titleAr: 'اسأل عن دينك',
      descAr: 'الوصول إلى إجابات مبسطة وموثقة من القرآن والسنة ومصادر أهل العلم.',
      metaAr: 'مصادر موثقة',
      icon: 'message-question',
      accent: 'emerald',
    },
    {
      id: 'certificates',
      route: 'verify-certificate',
      titleAr: 'الشهادات والتحقق',
      descAr: 'اعرض شهادات إتمام المقررات التعليمية المحلية وتحقق من رموزها أو اطبعها.',
      metaAr:
        stats.certificatesCount > 0
          ? `${stats.certificatesCount} شهادة محفوظة محليًا`
          : 'تُصدر بعد إتمام المقرر',
      icon: 'award',
      accent: 'gold',
    },
  ];

  return (
    <div className="bg-[#F5F7FB] text-[#0D1B2E] dark:bg-[#07111F] dark:text-[#F1F5FA]">
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <header className="space-y-2">
          <h1 className="font-editorial text-3xl font-bold text-[#0D1B2E] sm:text-4xl dark:text-[#F1F5FA]">
            التعلم والعلوم الشرعية
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-[#3E5168] dark:text-[#B8C7DB]">
            تعلّم بالتدرج عبر مسارات واضحة، دروس مبسطة، اختبارات تقييم ذاتية، وشهادات إتمام محلية.
          </p>
        </header>

        {/* Quiet Real Progress Summary Strip */}
        <section
          aria-label="ملخص التعلم"
          className="grid gap-3 rounded-2xl border border-[#DCE3EE] bg-white p-5 sm:grid-cols-4 dark:border-[#1F3350] dark:bg-[#0E1C31]"
        >
          <div>
            <p className="text-xs text-[#5A6E85] dark:text-[#8DA3BF]">المرحلة الحالية</p>
            <p className="mt-1 font-editorial text-xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
              {stats.stageTitle}
            </p>
            {stats.nextStageTitle && (
              <p className="mt-0.5 text-xs text-[#12694D] dark:text-[#5CC4A0]">
                نحو {stats.nextStageTitle}
              </p>
            )}
          </div>
          <div>
            <p className="text-xs text-[#5A6E85] dark:text-[#8DA3BF]">الدروس المكتملة</p>
            <p className="mt-1 font-editorial text-2xl font-bold text-[#0D1B2E] tabular-nums dark:text-[#F1F5FA]">
              {stats.completedLessons}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5A6E85] dark:text-[#8DA3BF]">متوسط الاختبارات</p>
            <p className="mt-1 font-editorial text-2xl font-bold text-[#0D1B2E] tabular-nums dark:text-[#F1F5FA]">
              {stats.attemptsCount > 0 ? `${stats.avgQuizPct}%` : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5A6E85] dark:text-[#8DA3BF]">الشهادات المحلية</p>
            <p className="mt-1 font-editorial text-2xl font-bold text-[#0D1B2E] tabular-nums dark:text-[#F1F5FA]">
              {stats.certificatesCount}
            </p>
          </div>
        </section>

        {/* Primary Action Callout */}
        <section className="flex flex-col gap-4 rounded-2xl border border-[#DCE3EE] bg-[#EEF3F9] p-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#1F3350] dark:bg-[#0F2038]">
          <div className="space-y-1">
            <h2 className="font-editorial text-xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
              ابدأ من المسارات والمناهج الموحدة
            </h2>
            <p className="text-sm text-[#3E5168] dark:text-[#B8C7DB]">
              تصفح الدروس المتاحة حاليًا، واجتز اختبارات الفهم، وتابع جاهزيتك للمرحلة التالية.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('courses')}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#102A43] px-5 text-sm font-semibold text-white cursor-pointer transition-colors hover:bg-[#0A1D30] dark:bg-[#D8AD54] dark:text-[#07111F] dark:hover:bg-[#E7C87E]"
            >
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
              <span>افتح المسارات</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('verify-certificate')}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[#C5D0E0] bg-white px-4 text-sm font-semibold text-[#102A43] cursor-pointer hover:bg-[#F5F7FB] dark:border-[#2C466B] dark:bg-[#0E1C31] dark:text-[#F1F5FA]"
            >
              <Award className="h-4 w-4" aria-hidden="true" />
              <span>الشهادات</span>
            </button>
          </div>
        </section>

        {/* Cards Grid */}
        <section aria-label="أقسام التعلم" className="grid gap-4 sm:grid-cols-2">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.route)}
              className="group flex min-h-[124px] flex-col justify-between rounded-2xl border border-[#DCE3EE] bg-white p-5 text-right cursor-pointer transition-colors duration-150 hover:border-[#B4842A]/70 dark:border-[#1F3350] dark:bg-[#0E1C31] dark:hover:border-[#D8AD54]/60"
            >
              <div className="flex items-start gap-4">
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${ACCENT_ICON_CLASS[item.accent]}`}
                >
                  <NavIcon name={item.icon} className="h-6 w-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-editorial text-xl font-bold text-[#0D1B2E] group-hover:text-[#102A43] dark:text-[#F1F5FA] dark:group-hover:text-[#E0BC6D]">
                    {item.titleAr}
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-[#3E5168] dark:text-[#B8C7DB]">
                    {item.descAr}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#EDF1F7] pt-3 text-xs font-medium dark:border-[#1A2D49]">
                <span className="text-[#5A6E85] tabular-nums dark:text-[#8DA3BF]">
                  {item.metaAr}
                </span>
                <span className="inline-flex items-center gap-1 text-[#102A43] dark:text-[#E0BC6D]">
                  <span>فتح القسم</span>
                  <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
                </span>
              </div>
            </button>
          ))}
        </section>
      </div>
    </div>
  );
}
