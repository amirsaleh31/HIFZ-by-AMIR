import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Droplets,
  Gamepad2,
  Heart,
  Home,
  Mic,
  Printer,
  ScrollText,
  Shield,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { KidsAdhkarView } from '../components/kids/KidsAdhkarView';
import { KidsGamesView } from '../components/kids/KidsGamesView';
import { KidsParentDashboard } from '../components/kids/KidsParentDashboard';
import { KidsReciteView } from '../components/kids/KidsReciteView';
import { KidsWorshipView } from '../components/kids/KidsWorshipView';
import { QuranAyahReference } from '../components/kids/QuranAyahReference';
import { useAuth } from '../context/AuthContext';
import { AQIDAH_LESSONS } from '../data/kidsAqidahAndWorship';
import { ADHKAR_ITEMS, MANNERS_LESSONS } from '../data/kidsMannersAndAdhkar';
import { KIDS_SEERAH_STAGES, PROPHETS_STORIES } from '../data/kidsProphetsAndSeerah';
import { PLATFORM_IMAGES } from '../data/platformContent';
import {
  fetchContentReviewDecisions,
  filterApprovedContent,
  getEffectiveContentStatus,
  REVIEW_STATUS_LABELS_AR,
  type ContentReviewDecision,
} from '../lib/content-governance';
import { getVisibleKidsAdhkarItems } from '../lib/dhikr-journey';
import {
  getLevelInfo,
  getTotalAdhkarCompletions,
  getTotalCompletedCount,
  getUnlockedBadges,
  KIDS_BADGES,
  loadKidsProgress,
  saveKidsProgress,
  touchDailyActivity,
} from '../lib/kids-progress';
import {
  AGE_GROUPS,
  type AdhkarItem,
  type KidsAgeGroup,
  type KidsLessonItem,
  type KidsLocalProgress,
  type KidsQuizAttemptRecord,
  type KidsQuizQuestion,
  type KidsSeerahStage,
  type KidsTab,
  type ProphetStoryItem,
} from '../types/kids';
import type { AppRoute } from '../types/navigation';

const TABS: Array<{ id: KidsTab; label: string }> = [
  { id: 'overview', label: 'الرئيسية' },
  { id: 'recite', label: 'تسميع الصغار' },
  { id: 'aqidah', label: 'العقيدة (١٤)' },
  { id: 'worship', label: 'الوضوء والصلاة' },
  { id: 'prophets', label: 'الأنبياء (٢٥)' },
  { id: 'seerah', label: 'السيرة (٢٠)' },
  { id: 'manners', label: 'الآداب (١٧)' },
  { id: 'adhkar', label: 'الأذكار والأدعية' },
  { id: 'games', label: 'الألعاب (١٠)' },
  { id: 'rewards', label: 'المكافآت والشهادة' },
  { id: 'parent', label: 'لوحة ولي الأمر' },
];

interface InlineQuizProps {
  topicId: string;
  topicTitle: string;
  category: string;
  questions: KidsQuizQuestion[];
  onRecord: (attempt: Omit<KidsQuizAttemptRecord, 'id' | 'dateIso'>, pointsEarned: number) => void;
}

function InlineQuiz({ topicId, topicTitle, category, questions, onRecord }: InlineQuizProps) {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);

  if (questions.length === 0) return null;
  const current = questions[idx];

  if (done) {
    return (
      <div className="rounded-xl border border-[#12694D]/30 bg-[#EAF1F8] p-5 text-center dark:border-[#5CC4A0]/30 dark:bg-[#16241F]">
        <Sparkles className="mx-auto h-7 w-7 text-[#9A6E1B] dark:text-[#E9CD8C]" aria-hidden="true" />
        <p className="mt-2 text-sm font-semibold text-[#0D523C] dark:text-[#A8DFCA]">
          أحسنت! نتيجتك في الاختبار: {score} من {questions.length}
        </p>
        <button
          type="button"
          onClick={() => {
            setIdx(0);
            setPicked(null);
            setScore(0);
            setDone(false);
          }}
          className="mt-3 min-h-[36px] rounded-lg border border-[#12694D] px-4 text-xs font-medium text-[#12694D] cursor-pointer dark:border-[#5CC4A0] dark:text-[#5CC4A0]"
        >
          إعادة الاختبار
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#DFD9CB] bg-[#FAF8F3] p-5 dark:border-[#2C3A34] dark:bg-[#141D19]">
      <div className="flex items-center justify-between text-xs text-[#6B5A34] dark:text-[#E9CD8C]">
        <span className="font-semibold">اختبار فهم سريع</span>
        <span className="tabular-nums">
          {idx + 1} / {questions.length}
        </span>
      </div>
      <h4 className="mt-2.5 text-base font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">{current.question}</h4>
      <div className="mt-3 grid gap-2">
        {current.options.map((opt, i) => {
          const isCorrect = i === current.correctIndex;
          let cls =
            'border-[#DCE3EE] bg-white text-[#0D1B2E] hover:border-[#12694D] dark:border-[#1F3350] dark:bg-[#0E1C31] dark:text-[#F1F5FA]';
          if (picked !== null) {
            if (isCorrect) cls = 'border-[#12694D] bg-[#EAF4EF] text-[#0D523C] dark:border-[#5CC4A0] dark:bg-[#172B24] dark:text-[#A7DEC9]';
            else if (picked === i) cls = 'border-[#9A6E1B] bg-[#FAF3E6] text-[#705320] dark:border-[#C7A667] dark:bg-[#282013] dark:text-[#E7CE98]';
          }
          return (
            <button
              key={`${current.id}-${i}`}
              type="button"
              disabled={picked !== null}
              onClick={() => {
                setPicked(i);
                if (isCorrect) setScore((s) => s + 1);
              }}
              className={`min-h-[42px] rounded-lg border px-3.5 py-2 text-right text-sm font-medium cursor-pointer disabled:cursor-default ${cls}`}
            >
              {opt}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <div className="mt-3 rounded-lg bg-white p-3 dark:bg-[#0E1C31]">
          <p className="text-xs font-semibold text-[#12694D] dark:text-[#5CC4A0]">
            {picked === current.correctIndex ? 'إجابة رائعة!' : 'محاولة طيبة! إليك التوضيح:'}
          </p>
          <p className="mt-1 text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">{current.explanation}</p>
          <button
            type="button"
            onClick={() => {
              if (idx + 1 < questions.length) {
                setIdx((n) => n + 1);
                setPicked(null);
              } else {
                setDone(true);
                const earned = Math.max(8, score * 5);
                onRecord({ topicId, topicTitle, category, score, total: questions.length }, earned);
              }
            }}
            className="mt-2.5 min-h-[34px] rounded-lg bg-[#12694D] px-3.5 text-xs font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
          >
            {idx + 1 < questions.length ? 'السؤال التالي' : 'إنهاء الاختبار'}
          </button>
        </div>
      )}
    </div>
  );
}

export function KidsPage({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  const { user, isAdmin } = useAuth();
  const uid = user?.uid ?? null;

  const [activeTab, setActiveTab] = useState<KidsTab>('overview');
  const [progress, setProgress] = useState<KidsLocalProgress>(() => loadKidsProgress(uid));
  const [selectedLesson, setSelectedLesson] = useState<KidsLessonItem | null>(null);
  const [selectedProphet, setSelectedProphet] = useState<ProphetStoryItem | null>(null);
  const [selectedSeerah, setSelectedSeerah] = useState<KidsSeerahStage | null>(null);
  const [seerahFilter, setSeerahFilter] = useState<'all' | 'pre_prophethood' | 'meccan' | 'medinan'>('all');
  const [certificateName, setCertificateName] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [reviewDecisions, setReviewDecisions] = useState<Record<string, ContentReviewDecision>>({});
  const [reviewsLoaded, setReviewsLoaded] = useState(false);
  const [adminPreview, setAdminPreview] = useState(false);

  useEffect(() => {
    setProgress(loadKidsProgress(uid));
  }, [uid]);

  useEffect(() => {
    let active = true;
    fetchContentReviewDecisions()
      .then((map) => {
        if (active) setReviewDecisions(map);
      })
      .finally(() => {
        if (active) setReviewsLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const updateProgress = (updater: (prev: KidsLocalProgress) => KidsLocalProgress) => {
    setProgress((prev) => {
      const next = updater(prev);
      saveKidsProgress(uid, next);
      return next;
    });
  };

  const showPraise = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 3600);
  };

  const handleSetAge = (age: KidsAgeGroup) => {
    updateProgress((prev) => ({ ...prev, ageGroup: age }));
  };

  const markComplete = (
    bucket: 'completedLessons' | 'completedWorship' | 'completedProphets' | 'completedSeerah' | 'completedManners',
    id: string,
    points = 10,
  ) => {
    updateProgress((prev) => {
      if (prev[bucket].includes(id)) return prev;
      const touched = touchDailyActivity(prev, 4);
      return {
        ...touched,
        [bucket]: [...touched[bucket], id],
        points: touched.points + points,
        stars: touched.stars + 1,
      };
    });
    showPraise(`بارك الله فيك! حصلت على +${points} نقاط ونجمة جديدة.`);
  };

  const handleRecordQuiz = (attempt: Omit<KidsQuizAttemptRecord, 'id' | 'dateIso'>, pointsEarned: number) => {
    const entry: KidsQuizAttemptRecord = {
      ...attempt,
      id: `${attempt.topicId}-${Date.now()}`,
      dateIso: new Date().toISOString(),
    };
    updateProgress((prev) => {
      const touched = touchDailyActivity(prev, 5);
      return {
        ...touched,
        points: touched.points + pointsEarned,
        stars: touched.stars + (attempt.score >= Math.ceil(attempt.total * 0.6) ? 1 : 0),
        quizAttempts: [entry, ...touched.quizAttempts].slice(0, 100),
      };
    });
    showPraise(`أحسنت! أضفنا +${pointsEarned} نقاط لرحلتك التعليمية.`);
  };

  const handleToggleFavoriteAdhkar = (id: string) => {
    updateProgress((prev) => {
      const exists = prev.favoriteAdhkar.includes(id);
      return {
        ...prev,
        favoriteAdhkar: exists ? prev.favoriteAdhkar.filter((x) => x !== id) : [...prev.favoriteAdhkar, id],
      };
    });
  };

  const handleCompleteDhikr = (item: AdhkarItem) => {
    updateProgress((prev) => {
      const touched = touchDailyActivity(prev, 2);
      return {
        ...touched,
        adhkarCounts: {
          ...touched.adhkarCounts,
          [item.id]: (touched.adhkarCounts[item.id] || 0) + 1,
        },
        points: touched.points + 5,
        stars: touched.stars + 1,
      };
    });
  };

  const handleUpdateParentSettings = (
    patch: Partial<Pick<KidsLocalProgress, 'ageGroup' | 'dailyGoalMinutes' | 'preferredTime' | 'parentPinHash'>>,
  ) => {
    updateProgress((prev) => ({ ...prev, ...patch }));
  };

  const levelInfo = getLevelInfo(progress.points);
  const unlockedBadges = getUnlockedBadges(progress);
  const totalCompleted = getTotalCompletedCount(progress);
  const totalAdhkarDone = getTotalAdhkarCompletions(progress);
  const ageGroup = progress.ageGroup;

  const showAllForAdmin = isAdmin && adminPreview;
  const visibleAqidah = showAllForAdmin ? AQIDAH_LESSONS : filterApprovedContent(AQIDAH_LESSONS, reviewDecisions);
  const visibleManners = showAllForAdmin ? MANNERS_LESSONS : filterApprovedContent(MANNERS_LESSONS, reviewDecisions);
  const visibleProphets = showAllForAdmin ? PROPHETS_STORIES : filterApprovedContent(PROPHETS_STORIES, reviewDecisions);
  const visibleSeerahBase = showAllForAdmin ? KIDS_SEERAH_STAGES : filterApprovedContent(KIDS_SEERAH_STAGES, reviewDecisions);
  const visibleAdhkar = getVisibleKidsAdhkarItems(reviewDecisions, showAllForAdmin);

  const filteredSeerah =
    seerahFilter === 'all' ? visibleSeerahBase : visibleSeerahBase.filter((s) => s.period === seerahFilter);

  const renderPendingGate = (sectionLabel: string, totalCount: number) => (
    <div className="rounded-xl border border-[#D9CFC0] bg-[#FAF7F2] p-6 sm:p-8 text-center dark:border-[#3D3628] dark:bg-[#1E1C17]">
      <Shield className="mx-auto h-8 w-8 text-[#9A6E1B] dark:text-[#E9CD8C]" aria-hidden="true" />
      <h2 className="mt-3 font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
        {sectionLabel}: قيد المراجعة البشرية المتخصصة
      </h2>
      <p className="mx-auto mt-2 max-w-2xl text-sm leading-7 text-[#3E5168] dark:text-[#B3C2D6]">
        {reviewsLoaded
          ? `التزامًا بسياسة الأمانة العلمية في HIFZ by AMIR، لا يُنشر أي محتوى ديني للأطفال قبل مراجعته واعتماده بشريًا. يضم هذا القسم حاليًا ${totalCount} عنصرًا محفوظًا بحالة «قيد المراجعة».`
          : 'جاري التحقق من حالات الاعتماد البشري...'}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate('memorize')}
          className="min-h-[38px] rounded-lg bg-[#12694D] px-4 text-xs font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
        >
          الانتقال لحفظ القرآن الموثق
        </button>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setAdminPreview(true)}
            className="min-h-[38px] rounded-lg border border-[#9A6E1B] px-4 text-xs font-medium text-[#705320] cursor-pointer dark:text-[#E7CE98]"
          >
            معاينة العناصر قيد المراجعة (للمسؤول فقط)
          </button>
        )}
      </div>
    </div>
  );

  const openTab = (tab: KidsTab) => {
    setActiveTab(tab);
    setSelectedLesson(null);
    setSelectedProphet(null);
    setSelectedSeerah(null);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {/* Header Banner */}
      <section className="rounded-2xl border border-[#DCE3EE] bg-white p-6 sm:p-8 print:hidden dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A6E1B] dark:text-[#E9CD8C]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>HIFZ by AMIR · مجاني بالكامل بدون إعلانات</span>
            </p>
            <h1 className="mt-2 pt-1 font-editorial text-3xl font-bold leading-[1.5] text-[#0D1B2E] sm:text-4xl dark:text-[#F1F5FA]">
              براعم الإيمان 🌙
            </h1>
            <p className="mt-3 text-sm leading-8 text-[#3E5168] dark:text-[#B8C7DB]">
              رحلة تربوية هادئة وآمنة لتعليم الأطفال والناشئة العقيدة، الوضوء والصلاة، قصص الأنبياء الـ ٢٥، السيرة
              النبوية، الآداب الإسلامية، الأذكار المأثورة، والألعاب التعليمية التفاعلية دون أي صور تجسيدية أو بيانات شخصية
              حساسة.
            </p>

            {/* Quick Stats Row */}
            <div className="mt-5 flex flex-wrap items-center gap-4 text-xs text-[#2B3F56] dark:text-[#C5D3E4]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#12694D] dark:text-[#5CC4A0]">
                <Award className="h-4 w-4" aria-hidden="true" />
                <span>
                  المستوى {levelInfo.level}: {levelInfo.title}
                </span>
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Star className="h-4 w-4 text-[#9A6E1B] dark:text-[#E9CD8C]" aria-hidden="true" />
                <span>{progress.stars} نجمة</span>
              </span>
              <span className="tabular-nums">{progress.points} نقطة</span>
              <span className="tabular-nums">{totalCompleted} درس مكتمل</span>
            </div>

            {/* Level Progress Bar */}
            <div className="mt-3 max-w-md">
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#ECEAE3] dark:bg-[#182942]">
                <div
                  className="h-full rounded-full bg-[#12694D] transition-all duration-300 dark:bg-[#5CC4A0]"
                  style={{ width: `${levelInfo.progressPercent}%` }}
                />
              </div>
              <p className="mt-1 text-[11px] text-[#52667D] dark:text-[#94A9C4]">
                {levelInfo.nextMin
                  ? `متبقي ${Math.max(0, levelInfo.nextMin - progress.points)} نقطة للمستوى التالي`
                  : 'وصلت إلى أعلى مستوى! بارك الله في همتك.'}
              </p>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-xl border border-[#DCE3EE] aspect-[16/10] dark:border-[#1F3350]">
              <img
                src={PLATFORM_IMAGES.kids}
                alt="ركن قراءة هادئ للأطفال"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Age Group Selector */}
        <div className="mt-6 border-t border-[#E4EAF3] pt-5 dark:border-[#182942]">
          <p className="text-xs font-semibold text-[#52667D] dark:text-[#94A9C4]">
            اختر الفئة العمرية لتكييف الشرح وعدد أسئلة الاختبارات:
          </p>
          <div className="mt-2.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {AGE_GROUPS.map((g) => {
              const active = ageGroup === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => handleSetAge(g.id)}
                  className={`rounded-xl border px-3.5 py-2.5 text-right cursor-pointer transition-colors ${
                    active
                      ? 'border-[#12694D] bg-[#EAF1F8] text-[#12694D] dark:border-[#5CC4A0] dark:bg-[#1D2D27] dark:text-[#A8DFCA]'
                      : 'border-[#DCE3EE] bg-[#F5F7FB] text-[#2B3F56] hover:bg-[#EFECE5] dark:border-[#1F3350] dark:bg-[#0B1728] dark:text-[#C5D3E4]'
                  }`}
                >
                  <p className="text-xs font-bold">{g.label}</p>
                  <p className="mt-0.5 text-[11px] opacity-85">{g.subtitle}</p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Admin Preview Warning Banner */}
      {isAdmin && adminPreview && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#9A6E1B]/50 bg-[#FAF3E6] px-4 py-3 text-xs font-medium text-[#705320] print:hidden dark:border-[#C7A667]/40 dark:bg-[#282013] dark:text-[#E7CE98]">
          <span>وضع معاينة المسؤول: يتم عرض المحتوى قيد المراجعة / المرفوض للفحص فقط ولا يظهر للمستخدمين العاديين.</span>
          <button
            type="button"
            onClick={() => setAdminPreview(false)}
            className="rounded-lg border border-[#9A6E1B] px-3 py-1 text-xs cursor-pointer"
          >
            إيقاف المعاينة
          </button>
        </div>
      )}

      {/* Praise toast */}
      {toast && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#12694D]/30 bg-[#EAF1F8] px-4 py-3 text-sm font-medium text-[#0D523C] print:hidden dark:border-[#5CC4A0]/30 dark:bg-[#172822] dark:text-[#A8DFCA]">
          <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {/* Horizontal Tab Bar */}
      <nav
        aria-label="أقسام براعم الإيمان"
        className="mt-6 flex flex-wrap gap-2 pb-1 print:hidden"
      >
        {TABS.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => openTab(t.id)}
              className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-lg px-4 text-xs sm:text-sm font-medium cursor-pointer transition-colors ${
                active
                  ? 'bg-[#12694D] text-white dark:bg-[#1B7D5D]'
                  : 'border border-[#DCE3EE] bg-white text-[#2B3F56] hover:bg-[#EFECE5] dark:border-[#1F3350] dark:bg-[#0E1C31] dark:text-[#C5D3E4]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </nav>

      {/* Active Tab Content (App.tsx already provides the outer <main> landmark) */}
      <div className="mt-6">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  tab: 'recite' as KidsTab,
                  icon: Mic,
                  title: 'تسميع الصغار الهادئ',
                  desc: 'سور قصيرة مناسبة للعمر بخط كبير وتشجيع لطيف مع تلاوة الشيخ العفاسي.',
                },
                {
                  tab: 'aqidah' as KidsTab,
                  icon: Shield,
                  title: 'العقيدة الإسلامية الميسرة',
                  desc: `${AQIDAH_LESSONS.length} درسًا هادئًا عن الله والملائكة والكتب والأنبياء واليوم الآخر والقدر.`,
                },
                {
                  tab: 'worship' as KidsTab,
                  icon: Droplets,
                  title: 'الوضوء والصلاة خطوة بخطوة',
                  desc: 'تعلم الطهارة والصلاة بوضوح مع الفروض والسنن والاختبار العملي (تُعرض بعد الاعتماد البشري).',
                },
                {
                  tab: 'prophets' as KidsTab,
                  icon: ScrollText,
                  title: 'قصص الأنبياء الـ ٢٥',
                  desc: `${PROPHETS_STORIES.length} قصة موثقة بالقرآن الكريم بدون أي صور تجسيدية وبعبر تربوية.`,
                },
                {
                  tab: 'seerah' as KidsTab,
                  icon: Compass,
                  title: 'رحلة مع النبي محمد ﷺ',
                  desc: `${KIDS_SEERAH_STAGES.length} محطة متسلسلة من قبل البعثة حتى الوفاة مع قاموس كلمات ومصادر.`,
                },
                {
                  tab: 'manners' as KidsTab,
                  icon: Heart,
                  title: 'الآداب والأخلاق اليومية',
                  desc: `${MANNERS_LESSONS.length} درسًا عمليًا مع مواقف حياتية في البيت والمدرسة والمسجد.`,
                },
                {
                  tab: 'adhkar' as KidsTab,
                  icon: BookOpen,
                  title: 'الأذكار والأدعية المأثورة',
                  desc: 'أذكار الصباح والمساء والنوم والصلاة والأدعية القرآنية مع عداد تكرار ومفضلة.',
                },
                {
                  tab: 'games' as KidsTab,
                  icon: Gamepad2,
                  title: 'الألعاب والاختبارات التفاعلية',
                  desc: 'لعبة «أكمل الآية» من القرآن الموثق (Tanzil v1.1)، و٩ ألعاب دينية محفوظة خلف بوابة الاعتماد البشري.',
                },
                {
                  tab: 'rewards' as KidsTab,
                  icon: Award,
                  title: 'الشارات وشهادة الإنجاز',
                  desc: `فتحت ${unlockedBadges.length} من ${KIDS_BADGES.length} شارات ويمكنك طباعة شهادة تشجيعية.`,
                },
                {
                  tab: 'parent' as KidsTab,
                  icon: Users,
                  title: 'لوحة ولي الأمر الآمنة',
                  desc: 'محمية برمز PIN مشفّر، مع متابعة التقدم وإدارة ملفات الأطفال السحابية وشفافية المراجعة.',
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.tab}
                    type="button"
                    onClick={() => openTab(card.tab)}
                    className="flex flex-col items-start rounded-xl border border-[#DCE3EE] bg-white p-5 text-right cursor-pointer transition-colors hover:border-[#12694D] dark:border-[#1F3350] dark:bg-[#0E1C31] dark:hover:border-[#5CC4A0]"
                  >
                    <Icon className="h-5 w-5 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
                    <h2 className="mt-3 text-base font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">{card.title}</h2>
                    <p className="mt-1.5 text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">{card.desc}</p>
                  </button>
                );
              })}
            </div>

            {/* Seamless integration with core HIFZ sections */}
            <section className="rounded-xl border border-[#DCE3EE] bg-[#FAF8F3] p-5 dark:border-[#2C3A34] dark:bg-[#141D19]">
              <div className="flex items-center gap-2 text-[#12694D] dark:text-[#5CC4A0]">
                <Home className="h-4 w-4" aria-hidden="true" />
                <h2 className="text-sm font-semibold">انتقال سريع إلى بقية أقسام HIFZ by AMIR</h2>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {(
                  [
                    ['memorize', 'حفظ القرآن الكريم'],
                    ['review', 'المراجعة المتباعدة'],
                    ['recite', 'التسميع الصوتي'],
                    ['reciters', 'القراء والتلاوات'],
                    ['tafsir', 'تفسير القرآن'],
                    ['hadith', 'الأحاديث النبوية'],
                  ] as Array<[AppRoute, string]>
                ).map(([route, label]) => (
                  <button
                    key={route}
                    type="button"
                    onClick={() => onNavigate(route)}
                    className="min-h-[36px] rounded-lg border border-[#C5D0E0] bg-white px-3.5 text-xs font-medium text-[#2B3F56] cursor-pointer hover:border-[#12694D] hover:text-[#12694D] dark:border-[#2B4469] dark:bg-[#0E1C31] dark:text-[#C5D3E4]"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* AQIDAH & MANNERS */}
        {(activeTab === 'aqidah' || activeTab === 'manners') && (() => {
          const isAqidah = activeTab === 'aqidah';
          const list = isAqidah ? visibleAqidah : visibleManners;
          const totalInSection = isAqidah ? AQIDAH_LESSONS.length : MANNERS_LESSONS.length;
          const bucket = isAqidah ? 'completedLessons' : 'completedManners';
          const completedIds = progress[bucket];

          if (!selectedLesson && list.length === 0) {
            return renderPendingGate(isAqidah ? 'دروس العقيدة' : 'دروس الآداب والأخلاق', totalInSection);
          }

          if (selectedLesson) {
            const isDone = completedIds.includes(selectedLesson.id);
            return (
              <article className="space-y-5 rounded-xl border border-[#DCE3EE] bg-white p-5 sm:p-7 dark:border-[#1F3350] dark:bg-[#0E1C31]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4EAF3] pb-4 dark:border-[#182942]">
                  <div>
                    <p className="text-xs text-[#7A5411] dark:text-[#E9CD8C]">{selectedLesson.shortTag}</p>
                    <h2 className="mt-0.5 font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                      {selectedLesson.title}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedLesson(null)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#C5D0E0] px-3 text-xs font-medium cursor-pointer dark:border-[#2B4469]"
                  >
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>العودة للقائمة</span>
                  </button>
                </div>

                <p className="text-sm sm:text-base leading-8 text-[#2D3531] dark:text-[#D5DDD8]">
                  {selectedLesson.summary[ageGroup]}
                </p>

                {selectedLesson.scenario && (
                  <div className="rounded-xl border border-[#E7DCC4] bg-[#FAF6EC] p-4 dark:border-[#3A3222] dark:bg-[#221E15]">
                    <p className="text-xs font-semibold text-[#7A5411] dark:text-[#E9CD8C]">موقف عملي من حياتنا اليومية</p>
                    <p className="mt-1 text-sm leading-7 text-[#4C4128] dark:text-[#DECFA9]">{selectedLesson.scenario}</p>
                  </div>
                )}

                <div>
                  <h3 className="text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">أمثلة ونقاط تطبيقية:</h3>
                  <ul className="mt-2 space-y-2 text-sm leading-7 text-[#3E5168] dark:text-[#B8C7DB]">
                    {selectedLesson.examples.map((ex) => (
                      <li key={ex} className="flex items-start gap-2">
                        <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#12694D] dark:bg-[#5CC4A0]" aria-hidden="true" />
                        <span>{ex}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl bg-[#EAF1F8] p-4 dark:bg-[#172822]">
                  <p className="text-xs font-semibold text-[#12694D] dark:text-[#5CC4A0]">الخلاصة الجميلة</p>
                  <p className="mt-1 text-sm font-medium text-[#0D523C] dark:text-[#B4E4D1]">{selectedLesson.keyTakeaway}</p>
                </div>

                {selectedLesson.quranRefs?.map((ref) => (
                  <QuranAyahReference key={`${ref.surah}-${ref.startAyah}`} quranRef={ref} onNavigate={onNavigate} />
                ))}

                {selectedLesson.questions.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">أسئلة للحوار مع الوالدين:</h3>
                    <ul className="mt-2 space-y-1.5 text-sm text-[#3E5168] dark:text-[#B8C7DB]">
                      {selectedLesson.questions.map((q) => (
                        <li key={q}>• {q}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E4EAF3] pt-4 text-xs dark:border-[#182942]">
                  <p className="text-[#5A6E85] dark:text-[#8398B5]">
                    المصدر: {selectedLesson.sourceRef} · الحالة:{' '}
                    {REVIEW_STATUS_LABELS_AR[getEffectiveContentStatus(selectedLesson.id, selectedLesson.reviewStatus, reviewDecisions)]}
                  </p>
                  <button
                    type="button"
                    disabled={isDone}
                    onClick={() => markComplete(bucket, selectedLesson.id, 10)}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-4 text-xs font-medium ${
                      isDone
                        ? 'bg-[#12694D]/10 text-[#12694D] dark:bg-[#5CC4A0]/15 dark:text-[#5CC4A0]'
                        : 'bg-[#12694D] text-white cursor-pointer dark:bg-[#1B7D5D]'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>{isDone ? 'تم إكمال الدرس' : 'أتممت قراءة الدرس (+١٠ نقاط)'}</span>
                  </button>
                </div>

                <InlineQuiz
                  topicId={selectedLesson.id}
                  topicTitle={selectedLesson.title}
                  category={isAqidah ? 'العقيدة' : 'الآداب والأخلاق'}
                  questions={selectedLesson.quiz}
                  onRecord={handleRecordQuiz}
                />
              </article>
            );
          }

          return (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((lesson) => {
                const isDone = completedIds.includes(lesson.id);
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => setSelectedLesson(lesson)}
                    className={`flex flex-col items-start rounded-xl border p-5 text-right cursor-pointer transition-colors ${
                      isDone
                        ? 'border-[#12694D]/40 bg-[#F2F7F4] dark:border-[#5CC4A0]/40 dark:bg-[#16221D]'
                        : 'border-[#DCE3EE] bg-white hover:border-[#12694D] dark:border-[#1F3350] dark:bg-[#0E1C31]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between text-xs text-[#7A5411] dark:text-[#E9CD8C]">
                      <span>{lesson.shortTag}</span>
                      {isDone && <CheckCircle2 className="h-4 w-4 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />}
                    </div>
                    <h3 className="mt-2 text-base font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">{lesson.title}</h3>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">
                      {lesson.summary[ageGroup]}
                    </p>
                  </button>
                );
              })}
            </div>
          );
        })()}

        {/* WORSHIP */}
        {activeTab === 'worship' && (
          <KidsWorshipView
            ageGroup={ageGroup}
            completedWorship={progress.completedWorship}
            reviewDecisions={reviewDecisions}
            reviewsLoaded={reviewsLoaded}
            adminPreview={showAllForAdmin}
            onRequestAdminPreview={isAdmin ? () => setAdminPreview(true) : undefined}
            onNavigate={onNavigate}
            onCompleteItem={(id, pts) => markComplete('completedWorship', id, pts ?? 6)}
            onRecordQuiz={handleRecordQuiz}
          />
        )}

        {/* PROPHETS (25) */}
        {activeTab === 'prophets' &&
          (selectedProphet ? (
            <article className="space-y-5 rounded-xl border border-[#DCE3EE] bg-white p-5 sm:p-7 dark:border-[#1F3350] dark:bg-[#0E1C31]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4EAF3] pb-4 dark:border-[#182942]">
                <div>
                  <p className="text-xs text-[#7A5411] dark:text-[#E9CD8C]">النبي رقم {selectedProphet.order} من ٢٥</p>
                  <h2 className="mt-0.5 font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                    {selectedProphet.nameAr} — {selectedProphet.titleAr}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedProphet(null)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#C5D0E0] px-3 text-xs font-medium cursor-pointer dark:border-[#2B4469]"
                >
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>كل الأنبياء</span>
                </button>
              </div>

              <p className="text-xs leading-6 text-[#6B5A34] dark:text-[#E9CD8C]">
                التزامًا بالأدب الشرعي والأمانة العلمية: لا نستخدم أي صور أو رسوم تجسد الأنبياء عليهم السلام، ولا نضيف
                حوارات مخترعة، ونفصل بين الحقائق الثابتة في القرآن والسنة الصحيحة وبين الروايات غير الثابتة أو الإسرائيليات.
              </p>

              <p className="text-sm sm:text-base leading-8 text-[#2D3531] dark:text-[#D5DDD8]">
                {selectedProphet.intro[ageGroup]}
              </p>

              <div>
                <h3 className="text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">أبرز أحداث القصة:</h3>
                <ol className="mt-2 space-y-2 text-sm leading-7 text-[#3E5168] dark:text-[#B8C7DB]">
                  {selectedProphet.events.map((ev, i) => (
                    <li key={ev} className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EAF1F8] text-[11px] font-bold text-[#12694D] tabular-nums dark:bg-[#1F2E28] dark:text-[#5CC4A0]">
                        {i + 1}
                      </span>
                      <span>{ev}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="rounded-xl bg-[#EAF1F8] p-4 dark:bg-[#172822]">
                <h3 className="text-xs font-semibold text-[#12694D] dark:text-[#5CC4A0]">الدروس المستفادة:</h3>
                <ul className="mt-1.5 space-y-1 text-sm text-[#0D523C] dark:text-[#B4E4D1]">
                  {selectedProphet.lessons.map((l) => (
                    <li key={l}>• {l}</li>
                  ))}
                </ul>
              </div>

              {selectedProphet.quranRefs.map((ref) => (
                <QuranAyahReference key={`${ref.surah}-${ref.startAyah}`} quranRef={ref} onNavigate={onNavigate} />
              ))}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E4EAF3] pt-4 text-xs dark:border-[#182942]">
                <p className="text-[#5A6E85] dark:text-[#8398B5]">المصدر: {selectedProphet.sourceRef}</p>
                <button
                  type="button"
                  disabled={progress.completedProphets.includes(selectedProphet.id)}
                  onClick={() => markComplete('completedProphets', selectedProphet.id, 12)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-4 text-xs font-medium ${
                    progress.completedProphets.includes(selectedProphet.id)
                      ? 'bg-[#12694D]/10 text-[#12694D] dark:bg-[#5CC4A0]/15 dark:text-[#5CC4A0]'
                      : 'bg-[#12694D] text-white cursor-pointer dark:bg-[#1B7D5D]'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {progress.completedProphets.includes(selectedProphet.id)
                      ? 'تمت قراءة القصة'
                      : 'أتممت القصة (+١٢ نقطة)'}
                  </span>
                </button>
              </div>

              <InlineQuiz
                topicId={selectedProphet.id}
                topicTitle={`قصة ${selectedProphet.nameAr}`}
                category="قصص الأنبياء"
                questions={selectedProphet.quiz}
                onRecord={handleRecordQuiz}
              />
            </article>
          ) : visibleProphets.length === 0 ? (
            renderPendingGate('قصص الأنبياء (٢٥)', PROPHETS_STORIES.length)
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleProphets.map((p) => {
                const isDone = progress.completedProphets.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedProphet(p)}
                    className={`flex flex-col items-start rounded-xl border p-5 text-right cursor-pointer transition-colors ${
                      isDone
                        ? 'border-[#12694D]/40 bg-[#F2F7F4] dark:border-[#5CC4A0]/40 dark:bg-[#16221D]'
                        : 'border-[#DCE3EE] bg-white hover:border-[#12694D] dark:border-[#1F3350] dark:bg-[#0E1C31]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between text-xs text-[#7A5411] dark:text-[#E9CD8C]">
                      <span className="tabular-nums">#{p.order}</span>
                      {isDone && <CheckCircle2 className="h-4 w-4 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />}
                    </div>
                    <h3 className="mt-2 font-editorial text-lg font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">{p.nameAr}</h3>
                    <p className="mt-0.5 text-xs font-medium text-[#12694D] dark:text-[#5CC4A0]">{p.titleAr}</p>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">
                      {p.intro[ageGroup]}
                    </p>
                  </button>
                );
              })}
            </div>
          ))}

        {/* SEERAH (20 STAGES) */}
        {activeTab === 'seerah' &&
          (selectedSeerah ? (
            <article className="space-y-5 rounded-xl border border-[#DCE3EE] bg-white p-5 sm:p-7 dark:border-[#1F3350] dark:bg-[#0E1C31]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4EAF3] pb-4 dark:border-[#182942]">
                <div>
                  <p className="text-xs text-[#7A5411] dark:text-[#E9CD8C]">
                    المرحلة {selectedSeerah.order} من ٢٠ · {selectedSeerah.periodLabel}
                  </p>
                  <h2 className="mt-0.5 font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                    {selectedSeerah.titleAr}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedSeerah(null)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#C5D0E0] px-3 text-xs font-medium cursor-pointer dark:border-[#2B4469]"
                >
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>العودة للمراحل</span>
                </button>
              </div>

              <p className="text-sm sm:text-base leading-8 text-[#2D3531] dark:text-[#D5DDD8]">
                {selectedSeerah.story[ageGroup]}
              </p>

              <div className="rounded-xl border border-[#E7DCC4] bg-[#FAF6EC] p-4 dark:border-[#3A3222] dark:bg-[#221E15]">
                <p className="text-xs font-semibold text-[#7A5411] dark:text-[#E9CD8C]">معلومة تاريخية وملاحظة التوثيق</p>
                <p className="mt-1 text-sm text-[#4C4128] dark:text-[#DECFA9]">{selectedSeerah.historicalFact}</p>
                <p className="mt-1.5 text-[11px] text-[#6B5A34] dark:text-[#C5B084]">{selectedSeerah.narrationNote}</p>
              </div>

              {selectedSeerah.glossary.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">قاموس الكلمات الجديدة:</h3>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {selectedSeerah.glossary.map((g) => (
                      <div key={g.word} className="rounded-lg bg-[#F5F7FB] px-3.5 py-2.5 text-xs dark:bg-[#0B1728]">
                        <strong className="text-[#12694D] dark:text-[#5CC4A0]">{g.word}:</strong>{' '}
                        <span className="text-[#3E5168] dark:text-[#B8C7DB]">{g.meaning}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-xl bg-[#EAF1F8] p-4 dark:bg-[#172822]">
                <h3 className="text-xs font-semibold text-[#12694D] dark:text-[#5CC4A0]">الدروس التربوية:</h3>
                <ul className="mt-1.5 space-y-1 text-sm text-[#0D523C] dark:text-[#B4E4D1]">
                  {selectedSeerah.moralLessons.map((m) => (
                    <li key={m}>• {m}</li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E4EAF3] pt-4 text-xs dark:border-[#182942]">
                <p className="text-[#5A6E85] dark:text-[#8398B5]">المصادر: {selectedSeerah.sources.join(' · ')}</p>
                <button
                  type="button"
                  disabled={progress.completedSeerah.includes(selectedSeerah.id)}
                  onClick={() => markComplete('completedSeerah', selectedSeerah.id, 12)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-4 text-xs font-medium ${
                    progress.completedSeerah.includes(selectedSeerah.id)
                      ? 'bg-[#12694D]/10 text-[#12694D] dark:bg-[#5CC4A0]/15 dark:text-[#5CC4A0]'
                      : 'bg-[#12694D] text-white cursor-pointer dark:bg-[#1B7D5D]'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {progress.completedSeerah.includes(selectedSeerah.id)
                      ? 'أتممت هذه المرحلة'
                      : 'أتممت المرحلة (+١٢ نقطة)'}
                  </span>
                </button>
              </div>

              <InlineQuiz
                topicId={selectedSeerah.id}
                topicTitle={selectedSeerah.titleAr}
                category="السيرة النبوية"
                questions={selectedSeerah.quiz}
                onRecord={handleRecordQuiz}
              />
            </article>
          ) : visibleSeerahBase.length === 0 ? (
            renderPendingGate('السيرة النبوية للأطفال (٢٠)', KIDS_SEERAH_STAGES.length)
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['all', 'كل المراحل (٢٠)'],
                    ['pre_prophethood', 'قبل البعثة'],
                    ['meccan', 'العهد المكي'],
                    ['medinan', 'العهد المدني'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setSeerahFilter(val)}
                    className={`min-h-[36px] rounded-lg px-3.5 text-xs font-medium cursor-pointer ${
                      seerahFilter === val
                        ? 'bg-[#12694D] text-white dark:bg-[#1B7D5D]'
                        : 'border border-[#C5D0E0] bg-white text-[#2B3F56] dark:border-[#2B4469] dark:bg-[#0E1C31] dark:text-[#C5D3E4]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredSeerah.map((s) => {
                  const isDone = progress.completedSeerah.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedSeerah(s)}
                      className={`flex flex-col items-start rounded-xl border p-5 text-right cursor-pointer transition-colors ${
                        isDone
                          ? 'border-[#12694D]/40 bg-[#F2F7F4] dark:border-[#5CC4A0]/40 dark:bg-[#16221D]'
                          : 'border-[#DCE3EE] bg-white hover:border-[#12694D] dark:border-[#1F3350] dark:bg-[#0E1C31]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between text-xs text-[#7A5411] dark:text-[#E9CD8C]">
                        <span>
                          #{s.order} · {s.periodLabel}
                        </span>
                        {isDone && <CheckCircle2 className="h-4 w-4 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />}
                      </div>
                      <h3 className="mt-2 text-base font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">{s.titleAr}</h3>
                      <p className="mt-1.5 line-clamp-2 text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">
                        {s.story[ageGroup]}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

        {/* ADHKAR */}
        {activeTab === 'adhkar' &&
          (visibleAdhkar.length === 0 ? (
            renderPendingGate('الأذكار والأدعية المأثورة', ADHKAR_ITEMS.length)
          ) : (
            <KidsAdhkarView
              items={visibleAdhkar}
              favoriteAdhkar={progress.favoriteAdhkar}
              adhkarCounts={progress.adhkarCounts}
              onToggleFavorite={handleToggleFavoriteAdhkar}
              onCompleteDhikr={handleCompleteDhikr}
              onNavigate={onNavigate}
            />
          ))}

        {/* KIDS GENTLE RECITATION */}
        {activeTab === 'recite' && (
          <KidsReciteView
            ageGroup={ageGroup}
            onNavigate={onNavigate}
            onReward={(points, stars, label) => {
              updateProgress((prev) => {
                const touched = touchDailyActivity(prev, 3);
                return {
                  ...touched,
                  points: touched.points + points,
                  stars: touched.stars + stars,
                };
              });
              showPraise(`أحسنت في ${label}! حصلت على +${points} نقاط ونجمة جديدة.`);
            }}
          />
        )}

        {/* GAMES */}
        {activeTab === 'games' && (
          <KidsGamesView
            ageGroup={ageGroup}
            reviewDecisions={reviewDecisions}
            reviewsLoaded={reviewsLoaded}
            adminPreview={showAllForAdmin}
            onRequestAdminPreview={isAdmin ? () => setAdminPreview(true) : undefined}
            onRecordQuiz={handleRecordQuiz}
          />
        )}

        {/* REWARDS & PRINTABLE CERTIFICATE */}
        {activeTab === 'rewards' && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
              <div className="rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
                <p className="text-xs text-[#52667D] dark:text-[#94A9C4]">إجمالي النقاط</p>
                <p className="mt-1 font-editorial text-2xl font-bold text-[#12694D] tabular-nums dark:text-[#5CC4A0]">
                  {progress.points}
                </p>
              </div>
              <div className="rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
                <p className="text-xs text-[#52667D] dark:text-[#94A9C4]">النجوم المكتسبة</p>
                <p className="mt-1 font-editorial text-2xl font-bold text-[#9A6E1B] tabular-nums dark:text-[#E9CD8C]">
                  {progress.stars}
                </p>
              </div>
              <div className="rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
                <p className="text-xs text-[#52667D] dark:text-[#94A9C4]">الأذكار المتمَّمة</p>
                <p className="mt-1 font-editorial text-2xl font-bold text-[#0D1B2E] tabular-nums dark:text-[#F1F5FA]">
                  {totalAdhkarDone}
                </p>
              </div>
              <div className="rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
                <p className="text-xs text-[#52667D] dark:text-[#94A9C4]">المواظبة المتتابعة</p>
                <p className="mt-1 font-editorial text-2xl font-bold text-[#0D1B2E] tabular-nums dark:text-[#F1F5FA]">
                  {progress.streakDays} يوم
                </p>
              </div>
            </div>

            <section className="rounded-xl border border-[#DCE3EE] bg-white p-6 print:hidden dark:border-[#1F3350] dark:bg-[#0E1C31]">
              <h2 className="text-lg font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
                الشارات والأوسمة ({unlockedBadges.length}/{KIDS_BADGES.length})
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {KIDS_BADGES.map((badge) => {
                  const isUnlocked = unlockedBadges.some((b) => b.id === badge.id);
                  return (
                    <div
                      key={badge.id}
                      className={`rounded-xl border p-4 ${
                        isUnlocked
                          ? 'border-[#9A6E1B]/50 bg-[#FAF6EC] dark:border-[#C7A667]/40 dark:bg-[#221E15]'
                          : 'border-[#E4EAF3] bg-[#F5F7FB]/70 opacity-75 dark:border-[#182942] dark:bg-[#0B1728]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <Award
                          className={`h-5 w-5 ${
                            isUnlocked ? 'text-[#9A6E1B] dark:text-[#E9CD8C]' : 'text-[#8C9590]'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="text-[11px] font-medium text-[#52667D] dark:text-[#94A9C4]">
                          {isUnlocked ? 'مفتوحة' : badge.requirementText}
                        </span>
                      </div>
                      <h3 className="mt-2 text-sm font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">{badge.title}</h3>
                      <p className="mt-1 text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">{badge.description}</p>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Printable Completion Certificate */}
            <section className="rounded-2xl border-2 border-[#9A6E1B]/60 bg-[#FAF8F3] p-6 sm:p-10 text-center dark:border-[#C7A667]/50 dark:bg-[#1A1812]">
              <p className="text-xs font-semibold tracking-wide text-[#9A6E1B] dark:text-[#E9CD8C]">
                HIFZ by AMIR · براعم الإيمان 🌙
              </p>
              <h2 className="mt-2 pt-1 font-editorial text-3xl font-bold leading-[1.5] text-[#12694D] dark:text-[#5CC4A0]">
                شهادة تقدير وتشجيع
              </h2>
              <p className="mt-3 text-sm text-[#3E5168] dark:text-[#B4C0B9]">
                تشهد منصة حِفْظ بواسطة أمير بأن البطل / البطلة:
              </p>
              <div className="mx-auto mt-3 max-w-sm print:hidden">
                <input
                  type="text"
                  maxLength={40}
                  value={certificateName}
                  onChange={(e) => setCertificateName(e.target.value)}
                  placeholder="اكتب اسمًا رمزيًا أو لقب الطفل للطباعة"
                  className="h-10 w-full rounded-lg border border-[#C8BDA4] bg-white px-3 text-center text-sm dark:border-[#4C422E] dark:bg-[#0B1728]"
                />
              </div>
              <p className="mt-4 font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                {certificateName.trim() || 'برعم الإيمان المتميز'}
              </p>
              <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-[#3E5168] dark:text-[#B4C0B9]">
                قد اجتهد بقلب محبّ للعلم والقرآن وأتمّ <strong className="tabular-nums">{totalCompleted}</strong> درسًا
                وقصة، وجمع <strong className="tabular-nums">{progress.points}</strong> نقطة و
                <strong className="tabular-nums">{progress.stars}</strong> نجمة في رحلة براعم الإيمان.
              </p>
              <p className="mt-4 text-xs text-[#7A5411] dark:text-[#E9CD8C]">
                المستوى الحالي: {levelInfo.title} · {new Date().toLocaleDateString('ar-EG')}
              </p>
              <button
                type="button"
                onClick={() => window.print()}
                className="mt-6 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#12694D] px-5 text-sm font-medium text-white cursor-pointer print:hidden dark:bg-[#1B7D5D]"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                <span>طباعة الشهادة</span>
              </button>
            </section>
          </div>
        )}

        {/* PARENT DASHBOARD */}
        {activeTab === 'parent' && (
          <KidsParentDashboard
            key={user?.uid ?? 'guest'}
            progress={progress}
            onUpdateSettings={handleUpdateParentSettings}
            onOpenCertificate={() => openTab('rewards')}
            onNavigate={onNavigate}
          />
        )}
      </div>
    </div>
  );
}
