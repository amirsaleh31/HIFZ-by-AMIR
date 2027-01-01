import {
  ArrowLeft,
  BookOpen,
  GraduationCap,
  HeartHandshake,
  Layers,
  Mic,
  Play,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { HifzLogo } from '../components/common/HifzLogo';
import { useAuth } from '../context/AuthContext';
import { loadLocalCurriculumProgress } from '../lib/curriculum-engine';
import { getTodayDateKey, loadLocalDhikrProgress } from '../lib/dhikr-journey';
import {
  computeStreakDays,
  getTodayIsoDate,
  loadGuestStore,
} from '../lib/guest-store';
import { loadLocalMushafProgress } from '../lib/mushaf-storage';
import type { AppRoute } from '../types/navigation';

const WELCOME_BANNER_SRC = '/src/assets/images/hifz_navy_welcome_banner_1798534993367.jpg';

interface HomePageProps {
  onNavigate: (route: AppRoute) => void;
  onOpenMushafAt?: (surah: number, ayah: number) => void;
  onOpenMemorizeAt?: (surah: number, ayah: number) => void;
  onOpenSearch?: () => void;
}

export function HomePage({
  onNavigate,
  onOpenMushafAt,
  onOpenMemorizeAt,
}: HomePageProps) {
  const { user, profile } = useAuth();
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const summary = useMemo(() => {
    const uid = user?.uid ?? null;
    const guest = loadGuestStore();
    const mushaf = loadLocalMushafProgress();
    const curriculum = loadLocalCurriculumProgress(uid);
    const dhikr = loadLocalDhikrProgress(uid);

    const todayKey = getTodayIsoDate();
    const dhikrTodayKey = getTodayDateKey();
    const todayAyahs = guest.dailyActivity[todayKey] || 0;
    const dailyGoal = Math.max(1, profile?.dailyAyahGoal ?? guest.plan.dailyAyahGoal ?? 5);
    const dailyPct = Math.min(100, Math.round((todayAyahs / dailyGoal) * 100));

    const nowIso = new Date().toISOString();
    const dueRevisions = guest.revisions.filter(
      (r) => r.dueDateIso <= nowIso || r.needsHardReview,
    ).length;
    const streakDays = computeStreakDays(guest.dailyActivity);

    const dhikrTodayCount =
      dhikr.dateKey === dhikrTodayKey
        ? dhikr.completedIds.length
        : dhikr.historyByDate?.[dhikrTodayKey] ?? 0;

    const lastSession = guest.sessions[0] ?? null;
    const hasMushafProgress = mushaf.pagesRead.length > 0 || mushaf.lastPage > 1;
    const completedLessons = curriculum.completedLessonIds.length;

    let continueTitle = 'المصحف الشريف — ابدأ القراءة';
    let continueSubtitle = 'تصفح المصحف الشريف كاملًا (604 صفحة) برواية حفص عن عاصم.';
    let continueAction: () => void = () => onNavigate('mushaf');

    if (lastSession && lastSession.surahNumber > 0) {
      continueTitle = `متابعة حفظ سورة رقم ${lastSession.surahNumber}`;
      continueSubtitle = `وصلت إلى الآية ${lastSession.startAyah || 1} — أكمل وردك بهدوء.`;
      continueAction = () => {
        if (onOpenMemorizeAt) {
          onOpenMemorizeAt(lastSession.surahNumber, lastSession.startAyah || 1);
        } else {
          onNavigate('memorize');
        }
      };
    } else if (hasMushafProgress) {
      continueTitle = `متابعة قراءة المصحف — الصفحة ${mushaf.lastPage}`;
      continueSubtitle = 'عد مباشرةً إلى آخر صفحة توقفت عندها.';
      continueAction = () => {
        if (onOpenMushafAt) {
          onOpenMushafAt(mushaf.lastSurah, mushaf.lastAyah);
        } else {
          onNavigate('mushaf');
        }
      };
    } else if (completedLessons > 0) {
      continueTitle = 'متابعة رحلتك التعليمية';
      continueSubtitle = `أتممت ${completedLessons} درسًا حتى الآن. تابع المسار التالي.`;
      continueAction = () => onNavigate('courses');
    } else if (dhikrTodayCount > 0) {
      continueTitle = 'متابعة أذكار اليوم';
      continueSubtitle = `أتممت ${dhikrTodayCount} ذكرًا اليوم. واصل وردك الهادئ.`;
      continueAction = () => onNavigate('dhikr');
    }

    return {
      todayAyahs,
      dailyGoal,
      dailyPct,
      dueRevisions,
      streakDays,
      dhikrTodayCount,
      continueTitle,
      continueSubtitle,
      continueAction,
    };
  }, [user?.uid, profile?.dailyAyahGoal, onNavigate, onOpenMushafAt, onOpenMemorizeAt]);

  const userDisplayName = user
    ? profile?.displayName || user.displayName || user.email?.split('@')[0] || null
    : null;

  const shortcuts: Array<{
    id: string;
    route: AppRoute;
    titleAr: string;
    descAr: string;
    icon: typeof BookOpen;
    iconClass: string;
  }> = [
    {
      id: 'shortcut-quran',
      route: 'quran-hub',
      titleAr: 'القرآن',
      descAr: 'المصحف، الحفظ، المراجعة، والقراء',
      icon: BookOpen,
      iconClass: 'bg-[#EEF3F9] text-[#102A43] dark:bg-[#142640] dark:text-[#C9DAEE]',
    },
    {
      id: 'shortcut-recite',
      route: 'recite',
      titleAr: 'التسميع الذكي',
      descAr: 'سمّع بصوتك وتابع الكلمات فورًا',
      icon: Mic,
      iconClass: 'bg-[#E9F5F0] text-[#12694D] dark:bg-[#112F29] dark:text-[#5CC4A0]',
    },
    {
      id: 'shortcut-learning',
      route: 'learning-hub',
      titleAr: 'التعلم',
      descAr: 'المسارات، التجويد، التفسير، والشهادات',
      icon: GraduationCap,
      iconClass: 'bg-[#EEF3F9] text-[#102A43] dark:bg-[#142640] dark:text-[#E0BC6D]',
    },
    {
      id: 'shortcut-worship',
      route: 'worship-hub',
      titleAr: 'العبادة',
      descAr: 'الأذكار، التسبيح، التحديات، والمكافآت',
      icon: HeartHandshake,
      iconClass: 'bg-[#F8F1E1] text-[#9A6E1B] dark:bg-[#2B2416] dark:text-[#E0BC6D]',
    },
  ];

  return (
    <div className="bg-[#F5F7FB] text-[#0D1B2E] dark:bg-[#07111F] dark:text-[#F1F5FA]">
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:space-y-8 sm:px-6 sm:py-8 lg:px-8">
        {/* 1. Welcome Message */}
        <section
          aria-label="رسالة الترحيب"
          className="relative overflow-hidden rounded-2xl border border-[#1E3554] bg-[#0B1C33] text-white"
        >
          {!heroImgFailed && (
            <img
              src={WELCOME_BANNER_SRC}
              alt="قوس معماري إسلامي هادئ باللون الكحلي العميق مع مشربية ذهبية"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="absolute inset-0 h-full w-full object-cover object-left"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-l from-[#07111F]/95 via-[#0B1C33]/88 to-[#0B1C33]/45"
          />

          <div className="relative z-10 space-y-4 p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <HifzLogo variant="compact" tone="mono-white" showArabic />
              <span className="text-xs text-[#D5E1F0]">
                مجانية بالكامل · بدون إعلانات
              </span>
            </div>

            <div className="max-w-xl space-y-2">
              <h1 className="font-editorial text-2xl font-bold leading-snug text-balance text-white sm:text-4xl">
                {userDisplayName
                  ? `أهلًا بعودتك، ${userDisplayName}`
                  : 'مرحبًا بك في HIFZ by AMIR'}
              </h1>
              <p className="text-sm leading-7 text-[#DCE6F3] sm:text-base">
                منصة هادئة وبسيطة لقراءة القرآن وحفظه والتعلم اليومي لجميع الأعمار.
              </p>
            </div>
          </div>
        </section>

        {/* 2. Continue Last Activity */}
        <section
          aria-label="متابعة آخر نشاط"
          className="flex flex-col gap-4 rounded-2xl border border-[#DCE3EE] bg-white p-6 sm:flex-row sm:items-center sm:justify-between dark:border-[#1F3350] dark:bg-[#0E1C31]"
        >
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#9A6E1B] dark:text-[#E0BC6D]">
              آخر نشاط لك
            </p>
            <h2 className="font-editorial text-xl font-bold text-[#0D1B2E] sm:text-2xl dark:text-[#F1F5FA]">
              {summary.continueTitle}
            </h2>
            <p className="text-sm text-[#3E5168] dark:text-[#B8C7DB]">
              {summary.continueSubtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={summary.continueAction}
            className="inline-flex min-h-[50px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#102A43] px-6 text-sm font-bold text-white cursor-pointer transition-colors hover:bg-[#0A1D30] dark:bg-[#D8AD54] dark:text-[#07111F] dark:hover:bg-[#E7C87E]"
          >
            <Play className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
            <span>أكمل من حيث توقفت</span>
          </button>
        </section>

        {/* 3. Daily Progress Percentage */}
        <section
          aria-label="نسبة التقدم اليومي"
          className="rounded-2xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                التقدم اليومي
              </h2>
              <p className="mt-0.5 text-sm text-[#5A6E85] tabular-nums dark:text-[#8DA3BF]">
                أتممت {summary.todayAyahs} من {summary.dailyGoal} آيات اليوم
              </p>
            </div>
            <p className="font-editorial text-3xl font-bold text-[#12694D] tabular-nums dark:text-[#5CC4A0]">
              {summary.dailyPct}%
            </p>
          </div>

          <div
            className="mt-4 h-3 w-full overflow-hidden rounded-full bg-[#E6ECF4] dark:bg-[#192C47]"
            role="progressbar"
            aria-valuenow={summary.dailyPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="نسبة إنجاز ورد اليوم"
          >
            <div
              className="h-full rounded-full bg-[#147A58] transition-[width] duration-200 dark:bg-[#5CC4A0]"
              style={{ width: `${summary.dailyPct}%` }}
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EDF1F7] pt-3.5 text-sm text-[#3E5168] tabular-nums dark:border-[#1A2D49] dark:text-[#B8C7DB]">
            <span>الاستمرارية: {summary.streakDays} يوم</span>
            <span>المراجعات المستحقة: {summary.dueRevisions}</span>
            <span>أذكار اليوم: {summary.dhikrTodayCount}</span>
          </div>
        </section>

        {/* 3b. Prominent Royal Black & Gold Shortcut to Smart Dhikr Journey */}
        <section aria-label="رحلة الذكر">
          <button
            type="button"
            onClick={() => onNavigate('dhikr')}
            className="group flex w-full flex-col gap-3 rounded-2xl border border-[#D4AF37]/45 bg-gradient-to-l from-[#12100B] via-[#1C170E] to-[#0D0D10] p-5 text-right text-[#F7EFD8] cursor-pointer transition-colors hover:border-[#F0D58B] sm:flex-row sm:items-center sm:justify-between sm:p-6"
          >
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#D4AF37]">
                رحلة الذكر — DHIKR JOURNEY
              </p>
              <h2 className="font-editorial text-xl font-bold text-white sm:text-2xl">
                التسبيح الذكي وخزانة الهدايا
              </h2>
              <p className="text-xs leading-6 text-[#D2C9B4] sm:text-sm">
                عداد مركزي هادئ، دوائر ذهبية للأذكار، أهداف شخصية، وصناديق هدايا غير مكررة.
              </p>
            </div>
            <span className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 text-sm font-bold text-[#14110A] transition-colors group-hover:bg-[#E8CA6E]">
              <span>ابدأ رحلة الذكر</span>
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            </span>
          </button>
        </section>

        {/* 4. Clear Shortcuts to Top Services */}
        <section aria-label="أهم الخدمات" className="space-y-3.5">
          <h2 className="font-editorial text-xl font-bold text-[#0D1B2E] sm:text-2xl dark:text-[#F1F5FA]">
            اختصارات سريعة
          </h2>

          <div className="grid gap-3.5 sm:grid-cols-2">
            {shortcuts.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.route)}
                  className="group flex min-h-[88px] items-center gap-4 rounded-2xl border border-[#DCE3EE] bg-white p-5 text-right cursor-pointer transition-colors duration-150 hover:border-[#B4842A]/70 hover:bg-[#FCFDFE] dark:border-[#1F3350] dark:bg-[#0E1C31] dark:hover:border-[#D8AD54]/60 dark:hover:bg-[#12243E]"
                >
                  <span
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${item.iconClass}`}
                  >
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-editorial text-xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                      {item.titleAr}
                    </span>
                    <span className="mt-0.5 block text-sm text-[#5A6E85] dark:text-[#8DA3BF]">
                      {item.descAr}
                    </span>
                  </span>
                  <ArrowLeft
                    className="h-4 w-4 shrink-0 text-[#7A8EA6] transition-transform group-hover:-translate-x-0.5 group-hover:text-[#102A43] dark:group-hover:text-[#E0BC6D]"
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        </section>

        {/* 5. Clear «View All Features» Button */}
        <section aria-label="كل المميزات" className="pt-1">
          <button
            type="button"
            onClick={() => onNavigate('more')}
            className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl border border-[#C5D0E0] bg-white px-6 text-base font-bold text-[#102A43] cursor-pointer transition-colors hover:border-[#B4842A] hover:bg-[#F0F4FA] dark:border-[#2C466B] dark:bg-[#0E1C31] dark:text-[#E0BC6D] dark:hover:border-[#E0BC6D] dark:hover:bg-[#142640]"
          >
            <Layers className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>عرض كل المميزات</span>
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </section>
      </div>
    </div>
  );
}
