import { ArrowLeft, HeartHandshake } from 'lucide-react';
import { useMemo } from 'react';
import { NavIcon } from '../components/common/NavIcon';
import { useAuth } from '../context/AuthContext';
import { getTodayDateKey, loadLocalDhikrProgress } from '../lib/dhikr-journey';
import { computeStreakDays, loadGuestStore } from '../lib/guest-store';
import type { NavIconKey } from '../lib/navigation-config';
import {
  GIFT_BOX_POINTS_THRESHOLD,
  getAvailableGiftBoxesCount,
  getPointsToNextGiftBox,
  loadLocalRewardProfile,
} from '../lib/rewards-system';
import type { AppRoute } from '../types/navigation';

interface WorshipHubPageProps {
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

export function WorshipHubPage({ onNavigate }: WorshipHubPageProps) {
  const { user } = useAuth();

  const stats = useMemo(() => {
    const uid = user?.uid ?? null;
    const dhikr = loadLocalDhikrProgress(uid);
    const todayKey = getTodayDateKey();
    const dhikrTodayCount =
      dhikr.dateKey === todayKey
        ? dhikr.completedIds.length
        : dhikr.historyByDate?.[todayKey] ?? 0;

    const totalDhikrTaps = Object.values(dhikr.countsById).reduce(
      (sum, val) => sum + (typeof val === 'number' ? val : 0),
      0,
    );

    const guest = loadGuestStore();
    const streakDays = computeStreakDays(guest.dailyActivity);

    const rewards = loadLocalRewardProfile(uid);
    const availableBoxes = getAvailableGiftBoxesCount(rewards);
    const pointsToNext = getPointsToNextGiftBox(rewards);
    const boxPct = Math.min(
      100,
      Math.round(((GIFT_BOX_POINTS_THRESHOLD - pointsToNext) / GIFT_BOX_POINTS_THRESHOLD) * 100),
    );

    return {
      dhikrTodayCount,
      totalDhikrTaps,
      streakDays,
      points: rewards.motivationalPoints,
      treasuresCount: rewards.treasures.length,
      availableBoxes,
      pointsToNext,
      boxPct,
    };
  }, [user?.uid]);

  const items: HubItem[] = [
    {
      id: 'dhikr',
      route: 'dhikr',
      titleAr: 'الأذكار اليومية',
      descAr: 'أذكار الصباح والمساء وما بعد الصلاة والأدعية المأثورة بترتيب واضح وهادئ.',
      metaAr: `أتممت اليوم: ${stats.dhikrTodayCount} ذكر`,
      icon: 'heart-handshake',
      accent: 'emerald',
    },
    {
      id: 'tasbih',
      route: 'dhikr',
      titleAr: 'التسبيح والعداد اليومي',
      descAr: 'عدّاد تسبيح مريح بأهداف شخصية مرنة وتذكير لطيف دون ضغط.',
      metaAr: `إجمالي التكرارات المسجلة: ${stats.totalDhikrTaps}`,
      icon: 'sparkles',
      accent: 'emerald',
    },
    {
      id: 'challenges',
      route: 'challenges',
      titleAr: 'التحديات التشجيعية',
      descAr: 'تحديات أسبوعية وشهرية هادئة لبناء عادة الذكر والقراءة والحفظ.',
      metaAr: `الاستمرارية: ${stats.streakDays} يوم`,
      icon: 'trophy',
      accent: 'gold',
    },
    {
      id: 'worship-tracking',
      route: 'dashboard',
      titleAr: 'متابعة العبادات والتقدم',
      descAr: 'ملخص يومي واضح لنشاطك في القرآن والأذكار والمراجعة على جهازك.',
      metaAr: `${stats.streakDays} أيام متتالية`,
      icon: 'bar-chart',
      accent: 'navy',
    },
    {
      id: 'rewards',
      route: 'challenges',
      titleAr: 'المكافآت وصناديق الهدايا و«كنوزي»',
      descAr: 'مكافآت تحفيزية مجانية كل 100 نقطة دون حظ أو مراهنة.',
      metaAr:
        stats.availableBoxes > 0
          ? `${stats.availableBoxes} صندوق جاهز · ${stats.treasuresCount} كنز`
          : `${stats.points} نقطة · متبقٍ ${stats.pointsToNext} للصندوق القادم`,
      icon: 'gift',
      accent: 'gold',
    },
  ];

  return (
    <div className="bg-[#F5F7FB] text-[#0D1B2E] dark:bg-[#07111F] dark:text-[#F1F5FA]">
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <header className="space-y-2">
          <h1 className="font-editorial text-3xl font-bold text-[#0D1B2E] sm:text-4xl dark:text-[#F1F5FA]">
            العبادة والذكر
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-[#3E5168] dark:text-[#B8C7DB]">
            مساحة هادئة للمحافظة على أذكارك وتسبيحك وتحدياتك اليومية بانتظام وطمأنينة.
          </p>
        </header>

        {/* Daily Dhikr Hero Action */}
        <section
          aria-label="ورد الذكر اليومي"
          className="flex flex-col gap-4 rounded-2xl border border-[#12694D]/30 bg-[#0D3B2E] p-6 text-white sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#A8E3CD]">رحلة الذكر اليومية</p>
            <h2 className="font-editorial text-2xl font-bold text-white">
              أتممت {stats.dhikrTodayCount} ذكرًا اليوم
            </h2>
            <p className="text-sm text-[#D9F1E8] tabular-nums">
              أيام الاستمرارية: {stats.streakDays}
              {' · '}
              النقاط التحفيزية: {stats.points}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('dhikr')}
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#D8AD54] px-6 text-sm font-bold text-[#07111F] cursor-pointer transition-colors hover:bg-[#E7C87E]"
          >
            <HeartHandshake className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>ابدأ الأذكار والتسبيح</span>
          </button>
        </section>

        {/* Next Gift Box Progress (Calm & Transparent) */}
        <section
          aria-label="مؤشر صندوق الهدايا"
          className="rounded-2xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
              صندوق الهدايا التحفيزي القادم
            </h2>
            <span className="text-xs font-medium text-[#5A6E85] tabular-nums dark:text-[#8DA3BF]">
              {stats.availableBoxes > 0
                ? `لديك ${stats.availableBoxes} صندوق متاح للاختيار`
                : `متبقٍ ${stats.pointsToNext} نقطة من ${GIFT_BOX_POINTS_THRESHOLD}`}
            </span>
          </div>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#E6ECF4] dark:bg-[#192C47]">
            <div
              className="h-full rounded-full bg-[#B4842A] transition-[width] duration-200 dark:bg-[#E0BC6D]"
              style={{ width: `${stats.availableBoxes > 0 ? 100 : stats.boxPct}%` }}
            />
          </div>
          <p className="mt-2.5 text-xs text-[#5A6E85] dark:text-[#8DA3BF]">
            تذكير مهم: النقاط والهدايا وسيلة تشجيعية مجانية لتنظيم المذاكرة، ولا تمثل قياسًا للأجر أو الثواب الشرعي.
          </p>
        </section>

        {/* Worship Cards */}
        <section aria-label="أقسام العبادة" className="grid gap-4 sm:grid-cols-2">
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
                  <span>فتح</span>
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
