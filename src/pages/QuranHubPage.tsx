import { ArrowLeft, BookOpen, Headphones, Mic, RotateCcw } from 'lucide-react';
import { useMemo } from 'react';
import { NavIcon } from '../components/common/NavIcon';
import { useAuth } from '../context/AuthContext';
import { loadGuestStore } from '../lib/guest-store';
import { loadLocalMushafProgress } from '../lib/mushaf-storage';
import type { NavIconKey } from '../lib/navigation-config';
import { loadPreferredReciter } from '../lib/preferred-reciter';
import type { AppRoute } from '../types/navigation';

interface QuranHubPageProps {
  onNavigate: (route: AppRoute) => void;
  onOpenMushafAt?: (surah: number, ayah: number) => void;
  onOpenMemorizeAt?: (surah: number, ayah: number) => void;
}

interface HubItem {
  id: string;
  route: AppRoute;
  titleAr: string;
  descAr: string;
  metaAr?: string;
  icon: NavIconKey;
  accent: 'navy' | 'emerald' | 'gold';
}

const ACCENT_ICON_CLASS: Record<HubItem['accent'], string> = {
  navy: 'bg-[#EEF3F9] text-[#102A43] dark:bg-[#142640] dark:text-[#C9DAEE]',
  emerald: 'bg-[#E9F5F0] text-[#12694D] dark:bg-[#112F29] dark:text-[#5CC4A0]',
  gold: 'bg-[#F8F1E1] text-[#9A6E1B] dark:bg-[#2B2416] dark:text-[#E0BC6D]',
};

export function QuranHubPage({
  onNavigate,
  onOpenMushafAt,
  onOpenMemorizeAt,
}: QuranHubPageProps) {
  const { user } = useAuth();

  const summary = useMemo(() => {
    const uid = user?.uid ?? null;
    const mushaf = loadLocalMushafProgress();
    const guest = loadGuestStore();
    const reciter = loadPreferredReciter(uid);
    const nowIso = new Date().toISOString();
    const dueRevisions = guest.revisions.filter(
      (r) => r.dueDateIso <= nowIso || r.needsHardReview,
    ).length;
    const memorizedAyahs = guest.sessions.reduce((sum, s) => sum + (s.memorizedCount || 0), 0);
    const lastSession = guest.sessions[0] ?? null;
    const hasProgress = mushaf.pagesRead.length > 0 || mushaf.lastPage > 1 || Boolean(lastSession);

    return {
      mushaf,
      reciter,
      dueRevisions,
      memorizedAyahs,
      lastSession,
      hasProgress,
      dailyGoal: guest.plan.dailyAyahGoal || 5,
    };
  }, [user?.uid]);

  const items: HubItem[] = [
    {
      id: 'mushaf',
      route: 'mushaf',
      titleAr: 'المصحف الشريف',
      descAr: 'قراءة المصحف النصي الموثق والمصوّر كاملًا مع حفظ آخر صفحة وصلت إليها.',
      metaAr: `آخر صفحة: ${summary.mushaf.lastPage} من 604`,
      icon: 'book-open',
      accent: 'navy',
    },
    {
      id: 'memorize',
      route: 'memorize',
      titleAr: 'الحفظ',
      descAr: 'تقسيم الآيات وإخفاؤها تدريجيًا مع التكرار والربط بالتفسير والاستماع.',
      metaAr: `${summary.memorizedAyahs} آية مسجلة بالحفظ`,
      icon: 'bookmark-check',
      accent: 'emerald',
    },
    {
      id: 'recite',
      route: 'recite',
      titleAr: 'التسميع الذكي',
      descAr: 'سمّع بصوتك مع تتبع الكلمات والتلقين الهادئ وتسجيل محلي خاص على جهازك.',
      metaAr: 'تحليل محلي خاص',
      icon: 'mic',
      accent: 'emerald',
    },
    {
      id: 'review',
      route: 'review',
      titleAr: 'المراجعة',
      descAr: 'تثبيت المحفوظ وفق جدول المراجعة المتباعدة وتنبيه الآيات التي تحتاج عناية.',
      metaAr:
        summary.dueRevisions > 0
          ? `${summary.dueRevisions} مراجعة مستحقة اليوم`
          : 'لا توجد مراجعات متأخرة',
      icon: 'rotate-ccw',
      accent: 'gold',
    },
    {
      id: 'planner',
      route: 'planner',
      titleAr: 'خطة الحفظ',
      descAr: 'اضبط وتيرتك اليومية والأسبوعية والشهرية بمرونة تناسب وقتك.',
      metaAr: `الهدف الحالي: ${summary.dailyGoal} آيات يوميًا`,
      icon: 'calendar',
      accent: 'navy',
    },
    {
      id: 'reciters',
      route: 'reciters',
      titleAr: 'اختيار القراء وإعدادات الصوت',
      descAr: 'اختر قارئك الافتراضي من القراء الثمانية المعتمدين برواية حفص عن عاصم.',
      metaAr: `القارئ الحالي: ${summary.reciter.nameAr}`,
      icon: 'headphones',
      accent: 'gold',
    },
  ];

  return (
    <div className="bg-[#F5F7FB] text-[#0D1B2E] dark:bg-[#07111F] dark:text-[#F1F5FA]">
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Clean Page Header */}
        <header className="space-y-2">
          <h1 className="font-editorial text-3xl font-bold text-[#0D1B2E] sm:text-4xl dark:text-[#F1F5FA]">
            القرآن الكريم
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-[#3E5168] dark:text-[#B8C7DB]">
            كل ما تحتاجه للقراءة والحفظ والتسميع والمراجعة والاستماع في مكان واحد هادئ وواضح.
          </p>
        </header>

        {/* Primary Continue Banner */}
        <section
          aria-label="متابعة القراءة"
          className="flex flex-col gap-4 rounded-2xl border border-[#1E3554] bg-[#0B1C33] p-6 text-white sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#E0BC6D]">
              رواية حفص عن عاصم · نص Tanzil الموثق
            </p>
            <h2 className="font-editorial text-2xl font-bold text-white">
              {summary.hasProgress
                ? `متابعة من الصفحة ${summary.mushaf.lastPage}`
                : 'ابدأ رحلتك مع المصحف الشريف'}
            </h2>
            <p className="text-sm text-[#DCE6F3] tabular-nums">
              القارئ الافتراضي: {summary.reciter.nameAr}
              {' · '}
              المراجعات المستحقة: {summary.dueRevisions}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (onOpenMushafAt && summary.hasProgress) {
                  onOpenMushafAt(summary.mushaf.lastSurah, summary.mushaf.lastAyah);
                } else {
                  onNavigate('mushaf');
                }
              }}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#D8AD54] px-5 text-sm font-bold text-[#07111F] cursor-pointer transition-colors hover:bg-[#E7C87E]"
            >
              <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{summary.hasProgress ? 'افتح المصحف' : 'ابدأ القراءة'}</span>
            </button>
            {summary.lastSession && onOpenMemorizeAt && (
              <button
                type="button"
                onClick={() =>
                  onOpenMemorizeAt(
                    summary.lastSession.surahNumber,
                    summary.lastSession.startAyah || 1,
                  )
                }
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white cursor-pointer transition-colors hover:bg-white/20"
              >
                <Mic className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>أكمل الحفظ</span>
              </button>
            )}
          </div>
        </section>

        {/* Main Quran Cards Grid */}
        <section aria-label="أقسام القرآن الكريم" className="grid gap-4 sm:grid-cols-2">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.route)}
              className="group flex min-h-[124px] flex-col justify-between rounded-2xl border border-[#DCE3EE] bg-white p-5 text-right cursor-pointer transition-colors duration-150 hover:border-[#B4842A]/70 hover:bg-[#FCFDFE] dark:border-[#1F3350] dark:bg-[#0E1C31] dark:hover:border-[#D8AD54]/60 dark:hover:bg-[#12243E]"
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
                  <span>دخول</span>
                  <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
                </span>
              </div>
            </button>
          ))}
        </section>

        {/* Quiet Quick Audio & Settings Row */}
        <section
          aria-label="اختصارات الصوت والتسميع"
          className="grid gap-3 sm:grid-cols-2"
        >
          <button
            type="button"
            onClick={() => onNavigate('listen')}
            className="flex min-h-[60px] items-center justify-between gap-3 rounded-2xl border border-[#DCE3EE] bg-white px-5 py-3 text-right cursor-pointer transition-colors hover:border-[#B4842A]/60 dark:border-[#1F3350] dark:bg-[#0E1C31]"
          >
            <span className="flex items-center gap-3">
              <Headphones className="h-5 w-5 text-[#9A6E1B] dark:text-[#E0BC6D]" aria-hidden="true" />
              <span>
                <span className="block text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
                  الاستماع للتلاوة المتواصلة
                </span>
                <span className="block text-xs text-[#5A6E85] dark:text-[#8DA3BF]">
                  تشغيل السور مع التكرار والتحكم بسرعة التلاوة
                </span>
              </span>
            </span>
            <ArrowLeft className="h-4 w-4 shrink-0 text-[#5A6E85]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="flex min-h-[60px] items-center justify-between gap-3 rounded-2xl border border-[#DCE3EE] bg-white px-5 py-3 text-right cursor-pointer transition-colors hover:border-[#B4842A]/60 dark:border-[#1F3350] dark:bg-[#0E1C31]"
          >
            <span className="flex items-center gap-3">
              <RotateCcw className="h-5 w-5 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
              <span>
                <span className="block text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
                  إعدادات الصوت والتسميع
                </span>
                <span className="block text-xs text-[#5A6E85] dark:text-[#8DA3BF]">
                  ضبط الميكروفون، التلقين الصامت، والقارئ الافتراضي
                </span>
              </span>
            </span>
            <ArrowLeft className="h-4 w-4 shrink-0 text-[#5A6E85]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="flex min-h-[60px] items-center justify-between gap-3 rounded-2xl border border-[#DCE3EE] bg-white px-5 py-3 text-right cursor-pointer transition-colors hover:border-[#B4842A]/60 sm:col-span-2 dark:border-[#1F3350] dark:bg-[#0E1C31]"
          >
            <span className="flex items-center gap-3">
              <NavIcon name="bar-chart" className="h-5 w-5 text-[#102A43] dark:text-[#E0BC6D]" />
              <span>
                <span className="block text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
                  ذكاء الحفظ، خريطة الـ 114 سورة، خطة الإنقاذ، واختبارات التثبيت
                </span>
                <span className="block text-xs text-[#5A6E85] dark:text-[#8DA3BF]">
                  بصمة الحفظ الشخصية، العودة الهادئة بعد الانقطاع، وتمارين بداية/منتصف/ربط الآيات والمتشابهات
                </span>
              </span>
            </span>
            <ArrowLeft className="h-4 w-4 shrink-0 text-[#5A6E85]" aria-hidden="true" />
          </button>
        </section>
      </div>
    </div>
  );
}
