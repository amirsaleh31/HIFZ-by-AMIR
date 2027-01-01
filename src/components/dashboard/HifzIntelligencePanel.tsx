import {
  Activity,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  HeartHandshake,
  HelpCircle,
  RefreshCw,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { CloudAnalyticsInput } from '../../lib/analytics';
import type { GuestStoreState } from '../../lib/guest-store';
import {
  buildHifzRescuePlan,
  buildMemorizationFingerprint,
  buildQuranMasteryMap,
  buildQuranQuizQuestions,
  type QuranQuizMode,
  type QuranQuizQuestion,
  type SurahMasteryState,
} from '../../lib/hifz-intelligence';
import { loadVerifiedQuran, type QuranBundle } from '../../lib/quran-loader';
import type { AppRoute } from '../../types/navigation';

interface HifzIntelligencePanelProps {
  store: GuestStoreState;
  cloudInput?: CloudAnalyticsInput;
  dueRevisions: number;
  onNavigate: (route: AppRoute) => void;
  onOpenMemorize?: (surah: number, ayah: number) => void;
}

type ActiveTab = 'fingerprint' | 'rescue' | 'map' | 'quiz';

const STATE_STYLE: Record<SurahMasteryState, { cls: string; labelAr: string }> = {
  unstarted: {
    cls: 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] dark:border-[#1E324F] dark:bg-[#0B1728] dark:text-[#7E96B5]',
    labelAr: 'لم يبدأ بعد',
  },
  in_progress: {
    cls: 'border-[#9A6E1B]/40 bg-[#FAF5E9] text-[#7A5411] dark:border-[#D8AD54]/45 dark:bg-[#2A2316] dark:text-[#F0D89C]',
    labelAr: 'قيد المتابعة',
  },
  needs_review: {
    cls: 'border-[#B42318]/35 bg-[#FEF3F2] text-[#912018] dark:border-[#F97066]/45 dark:bg-[#2D1816] dark:text-[#FDA29B]',
    labelAr: 'يحتاج مراجعة',
  },
  self_tracked_strong: {
    cls: 'border-[#12694D]/40 bg-[#E9F5F0] text-[#0D523C] dark:border-[#5CC4A0]/45 dark:bg-[#112F29] dark:text-[#9BE2C8]',
    labelAr: 'متقن ذاتيًا',
  },
};

const QUIZ_MODE_LABELS: Array<{ id: QuranQuizMode; titleAr: string; descAr: string }> = [
  { id: 'ayah_start', titleAr: 'بداية الآيات', descAr: 'أكمل صدر الآية من مطلعها.' },
  { id: 'ayah_middle', titleAr: 'منتصف الآية', descAr: 'اختر الكلمة القرآنية الناقصة.' },
  { id: 'ayah_transition', titleAr: 'الانتقال والربط', descAr: 'اختر الآية التالية مباشرةً.' },
  { id: 'mutashabihat', titleAr: 'المتشابهات', descAr: 'ميّز موضع الآية المتشابهة.' },
];

export function HifzIntelligencePanel({
  store,
  cloudInput,
  dueRevisions,
  onNavigate,
  onOpenMemorize,
}: HifzIntelligencePanelProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>('fingerprint');
  const [dailyMinutes, setDailyMinutes] = useState<number>(15);
  const [mapView, setMapView] = useState<'juz' | 'surah'>('juz');
  const [bundle, setBundle] = useState<QuranBundle | null>(null);
  const [bundleLoading, setBundleLoading] = useState(false);
  const [bundleError, setBundleError] = useState<string | null>(null);

  // Interactive Quiz State
  const [quizMode, setQuizMode] = useState<QuranQuizMode>('ayah_transition');
  const [quizSeed, setQuizSeed] = useState<number>(17);
  const [quizQuestions, setQuizQuestions] = useState<QuranQuizQuestion[]>([]);
  const [quizIndex, setQuizIndex] = useState<number>(0);
  const [selectedOptId, setSelectedOptId] = useState<string | null>(null);
  const [quizCorrectCount, setQuizCorrectCount] = useState<number>(0);
  const [quizFinished, setQuizFinished] = useState<boolean>(false);

  // Lazily load verified Tanzil bundle when opening Map or Quiz
  useEffect(() => {
    if ((activeTab !== 'map' && activeTab !== 'quiz') || bundle || bundleLoading) return;
    let cancelled = false;
    setBundleLoading(true);
    setBundleError(null);
    void loadVerifiedQuran()
      .then((res) => {
        if (!cancelled) setBundle(res.bundle);
      })
      .catch((err) => {
        if (!cancelled) {
          setBundleError(
            err instanceof Error ? err.message : 'تعذر تحميل النص القرآني الموثق حاليًا.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setBundleLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, bundle, bundleLoading]);

  const fingerprint = useMemo(
    () => buildMemorizationFingerprint(store, cloudInput, bundle),
    [store, cloudInput, bundle],
  );

  const masteryMap = useMemo(
    () => buildQuranMasteryMap(store, cloudInput, bundle),
    [store, cloudInput, bundle],
  );

  const hardReviewCount = useMemo(() => {
    const revs =
      cloudInput && cloudInput.revisionDocs.length > 0 ? cloudInput.revisionDocs : store.revisions;
    return revs.filter((r) => r.needsHardReview).length;
  }, [cloudInput, store.revisions]);

  const rescuePlan = useMemo(
    () =>
      buildHifzRescuePlan({
        overdueCount: dueRevisions,
        hardReviewCount,
        availableDailyMinutes: dailyMinutes,
      }),
    [dueRevisions, hardReviewCount, dailyMinutes],
  );

  const startQuiz = (mode: QuranQuizMode, seedValue?: number) => {
    if (!bundle) return;
    const nextSeed = seedValue ?? quizSeed + 13;
    setQuizMode(mode);
    setQuizSeed(nextSeed);
    const questions = buildQuranQuizQuestions({
      bundle,
      mode,
      limit: 5,
      seed: nextSeed,
    });
    setQuizQuestions(questions);
    setQuizIndex(0);
    setSelectedOptId(null);
    setQuizCorrectCount(0);
    setQuizFinished(false);
  };

  useEffect(() => {
    if (activeTab === 'quiz' && bundle && quizQuestions.length === 0) {
      startQuiz(quizMode, quizSeed);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, bundle]);

  const currentQuestion = quizQuestions[quizIndex] ?? null;

  const handleSelectOption = (optionId: string) => {
    if (!currentQuestion || selectedOptId !== null) return;
    setSelectedOptId(optionId);
    if (optionId === currentQuestion.correctOptionId) {
      setQuizCorrectCount((c) => c + 1);
    }
  };

  const handleNextQuestion = () => {
    if (quizIndex + 1 >= quizQuestions.length) {
      setQuizFinished(true);
    } else {
      setQuizIndex((i) => i + 1);
      setSelectedOptId(null);
    }
  };

  const tabs: Array<{ id: ActiveTab; labelAr: string; icon: typeof Activity }> = [
    { id: 'fingerprint', labelAr: 'بصمة الحفظ', icon: Activity },
    { id: 'rescue', labelAr: 'خطة الإنقاذ', icon: HeartHandshake },
    { id: 'map', labelAr: 'خريطة المتابعة', icon: Compass },
    { id: 'quiz', labelAr: 'اختبارات الإتقان', icon: HelpCircle },
  ];

  return (
    <section
      aria-labelledby="hifz-intel-heading"
      className="mt-8 rounded-2xl border border-[#DCE3EE] bg-white p-5 sm:p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9A6E1B] dark:text-[#E0BC6D]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>ذكاء الحفظ المحلي (دون إرسال بياناتك لطرف ثالث)</span>
          </div>
          <h2
            id="hifz-intel-heading"
            className="mt-1 font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]"
          >
            التحليل، الإنقاذ، الخريطة، واختبارات التثبيت
          </h2>
        </div>

        <div
          role="tablist"
          aria-label="أدوات ذكاء الحفظ"
          className="flex flex-wrap gap-1.5 rounded-xl border border-[#DCE3EE] bg-[#F5F7FB] p-1 print:hidden dark:border-[#1F3350] dark:bg-[#0B1728]"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#0F2744] text-white dark:bg-[#D8AD54] dark:text-[#07111F]'
                    : 'text-[#3E5168] hover:bg-white dark:text-[#B8C7DB] dark:hover:bg-[#142640]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.labelAr}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab 1: Personal Memorization Fingerprint */}
      {activeTab === 'fingerprint' && (
        <div className="mt-5 space-y-4">
          <div className="rounded-xl border border-[#12694D]/25 bg-[#F2F8F5] p-4 dark:border-[#5CC4A0]/35 dark:bg-[#102620]">
            <p className="text-xs font-semibold text-[#0D523C] dark:text-[#9BE2C8]">التوصية العملية الآن</p>
            <p className="mt-1 text-sm leading-7 text-[#0D1B2E] dark:text-[#F1F5FA]">
              {fingerprint.recommendationAr}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#E4EAF3] bg-[#F8FAFC] p-4 dark:border-[#1B2E4B] dark:bg-[#0B1728]">
              <p className="text-xs text-[#5A6E85] dark:text-[#8DA3BF]">أيام الاستمرار (آخر ٧ أيام)</p>
              <p className="mt-1.5 font-editorial text-2xl font-bold tabular-nums">
                {fingerprint.consistencyDays7d} / 7
              </p>
            </div>
            <div className="rounded-xl border border-[#E4EAF3] bg-[#F8FAFC] p-4 dark:border-[#1B2E4B] dark:bg-[#0B1728]">
              <p className="text-xs text-[#5A6E85] dark:text-[#8DA3BF]">متوسط دقة التسميع</p>
              <p className="mt-1.5 font-editorial text-2xl font-bold tabular-nums">
                {fingerprint.avgRecitationAccuracyPct !== null
                  ? `${fingerprint.avgRecitationAccuracyPct}%`
                  : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-[#E4EAF3] bg-[#F8FAFC] p-4 dark:border-[#1B2E4B] dark:bg-[#0B1728]">
              <p className="text-xs text-[#5A6E85] dark:text-[#8DA3BF]">السور التي بدأتها</p>
              <p className="mt-1.5 font-editorial text-2xl font-bold tabular-nums">
                {masteryMap.startedSurahsCount} / 114
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#DCE3EE] p-4 dark:border-[#1F3350]">
              <h3 className="text-sm font-semibold text-[#12694D] dark:text-[#7FD6B8]">
                نقاط القوة الحالية
              </h3>
              {fingerprint.strongSurahs.length === 0 ? (
                <p className="mt-2 text-xs text-[#5A6E85] dark:text-[#8DA3BF]">
                  تظهر هنا السور التي تحقّق فيها ثباتًا وتكرارًا خاليًا من الأخطاء المتراكمة.
                </p>
              ) : (
                <ul className="mt-2.5 divide-y divide-[#EDF1F7] text-xs dark:divide-[#1A2D49]">
                  {fingerprint.strongSurahs.map((s) => (
                    <li key={s.surahNumber} className="flex items-center justify-between py-2">
                      <span className="font-semibold">{s.nameAr}</span>
                      <span className="text-[#5A6E85] tabular-nums dark:text-[#8DA3BF]">
                        {s.memorizedAyahs} آية
                        {s.avgAccuracyPct !== null ? ` · دقة ${s.avgAccuracyPct}%` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-[#DCE3EE] p-4 dark:border-[#1F3350]">
              <h3 className="text-sm font-semibold text-[#9A6E1B] dark:text-[#E0BC6D]">
                مواضع تحتاج تركيزًا وتثبيتًا
              </h3>
              {fingerprint.focusSurahs.length === 0 ? (
                <p className="mt-2 text-xs text-[#5A6E85] dark:text-[#8DA3BF]">
                  لا توجد مواضع متعثرة مسجلة حاليًا — استمر بوتيرة هادئة.
                </p>
              ) : (
                <ul className="mt-2.5 divide-y divide-[#EDF1F7] text-xs dark:divide-[#1A2D49]">
                  {fingerprint.focusSurahs.map((s) => (
                    <li key={s.surahNumber} className="flex items-center justify-between py-2">
                      <span className="font-semibold">{s.nameAr}</span>
                      <span className="text-[#912018] dark:text-[#FDA29B]">{s.reasonAr}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: HIFZ Rescue / Return After Break */}
      {activeTab === 'rescue' && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4EAF3] bg-[#F8FAFC] p-4 dark:border-[#1B2E4B] dark:bg-[#0B1728]">
            <div>
              <p className="text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
                كم دقيقة متاحة لديك يوميًا للعودة بهدوء؟
              </p>
              <p className="mt-0.5 text-xs text-[#5A6E85] dark:text-[#8DA3BF]">
                بناءً على {rescuePlan.totalOverdueCount} مراجعة مستحقة و{rescuePlan.totalHardCount} صعبة مسجلة فعليًا.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="الدقائق اليومية المتاحة">
              {[5, 10, 15, 25, 40].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setDailyMinutes(m)}
                  className={`min-h-[36px] rounded-lg border px-3 text-xs font-semibold tabular-nums cursor-pointer ${
                    dailyMinutes === m
                      ? 'border-[#12694D] bg-[#12694D] text-white dark:border-[#5CC4A0] dark:bg-[#1B7D5D]'
                      : 'border-[#C5D0E0] bg-white text-[#3E5168] dark:border-[#2B4469] dark:bg-[#0E1C31] dark:text-[#B8C7DB]'
                  }`}
                >
                  {m} د
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#9A6E1B]/35 bg-[#FAF6EC] p-4 dark:border-[#D8AD54]/40 dark:bg-[#231D12]">
            <h3 className="text-sm font-bold text-[#7A5411] dark:text-[#F0D89C]">
              {rescuePlan.headlineAr}
            </h3>
            <p className="mt-1 text-xs leading-6 text-[#5C4419] dark:text-[#E5CFA0]">
              {rescuePlan.guidanceAr}
            </p>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {rescuePlan.schedule.map((day) => (
              <div
                key={day.dayIndex}
                className="rounded-xl border border-[#DCE3EE] bg-white p-3.5 text-xs dark:border-[#1F3350] dark:bg-[#0B1728]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">{day.labelAr}</span>
                  <span className="text-[#5A6E85] tabular-nums dark:text-[#8DA3BF]">
                    ~{day.estimatedMinutes} دقيقة
                  </span>
                </div>
                <ul className="mt-2 space-y-1 text-[#3E5168] dark:text-[#B8C7DB]">
                  <li>• مراجعات صعبة: {day.hardReviews}</li>
                  <li>• مراجعات متأخرة: {day.overdueReviews}</li>
                  <li>• حفظ جديد مقترح: {day.suggestedNewAyahs > 0 ? `${day.suggestedNewAyahs} آيات` : 'توقف مؤقت للتثبيت'}</li>
                </ul>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 print:hidden">
            <button
              type="button"
              onClick={() => onNavigate('review')}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#12694D] px-4 text-xs font-semibold text-white cursor-pointer hover:bg-[#0D523C] dark:bg-[#1B7D5D]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>ابدأ المراجعة الآن</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#C5D0E0] px-4 text-xs font-semibold cursor-pointer hover:bg-[#EEF2F7] dark:border-[#2B4469]"
            >
              <span>تعديل الخطة اليومية</span>
            </button>
          </div>
        </div>
      )}

      {/* Tab 3: 114-Surah / 30-Juz Self-Tracking Map */}
      {activeTab === 'map' && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-2xl text-xs leading-6 text-[#5A6E85] dark:text-[#8DA3BF]">
              {masteryMap.disclaimerAr}
            </p>
            <div className="flex items-center gap-1.5 rounded-lg border border-[#DCE3EE] p-1 text-xs print:hidden dark:border-[#1F3350]">
              <button
                type="button"
                onClick={() => setMapView('juz')}
                className={`rounded-md px-3 py-1.5 font-semibold cursor-pointer ${
                  mapView === 'juz'
                    ? 'bg-[#0F2744] text-white dark:bg-[#D8AD54] dark:text-[#07111F]'
                    : 'text-[#52667D] dark:text-[#B8C7DB]'
                }`}
              >
                الأجزاء (30)
              </button>
              <button
                type="button"
                onClick={() => setMapView('surah')}
                className={`rounded-md px-3 py-1.5 font-semibold cursor-pointer ${
                  mapView === 'surah'
                    ? 'bg-[#0F2744] text-white dark:bg-[#D8AD54] dark:text-[#07111F]'
                    : 'text-[#52667D] dark:text-[#B8C7DB]'
                }`}
              >
                السور (114)
              </button>
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap gap-3 text-[11px]">
            {(Object.keys(STATE_STYLE) as SurahMasteryState[]).map((st) => (
              <span
                key={st}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-medium ${STATE_STYLE[st].cls}`}
              >
                {STATE_STYLE[st].labelAr}
              </span>
            ))}
          </div>

          {bundleLoading && (
            <p className="text-xs text-[#5A6E85]">جارٍ تحميل فهرس السور من نسخة Tanzil الموثقة...</p>
          )}
          {bundleError && (
            <p className="text-xs text-[#912018] dark:text-[#FDA29B]">{bundleError}</p>
          )}

          {mapView === 'juz' ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6">
              {masteryMap.juzList.map((j) => (
                <div
                  key={j.juz}
                  className={`rounded-xl border p-2.5 text-xs ${STATE_STYLE[j.state].cls}`}
                >
                  <p className="font-bold tabular-nums">الجزء {j.juz}</p>
                  <p className="mt-0.5 truncate opacity-85">
                    {j.coveredSurahs}/{j.totalSurahsInRange} سورة
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid max-h-[360px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-4 md:grid-cols-6">
              {masteryMap.surahs.map((s) => (
                <button
                  key={s.surahNumber}
                  type="button"
                  onClick={() => (onOpenMemorize ? onOpenMemorize(s.surahNumber, 1) : onNavigate('memorize'))}
                  className={`rounded-lg border p-2 text-right text-[11px] cursor-pointer transition-opacity hover:opacity-85 ${STATE_STYLE[s.state].cls}`}
                >
                  <p className="truncate font-semibold">
                    {s.surahNumber}. {s.nameAr}
                  </p>
                  <p className="mt-0.5 tabular-nums opacity-80">
                    {s.memorizedAyahs > 0
                      ? s.totalAyahs > 0
                        ? `${s.progressPct}%`
                        : `${s.memorizedAyahs} آية`
                      : '—'}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Interactive Verbatim Tanzil v1.1 Mastery Quiz */}
      {activeTab === 'quiz' && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap gap-2 print:hidden">
            {QUIZ_MODE_LABELS.map((m) => (
              <button
                key={m.id}
                type="button"
                disabled={!bundle}
                onClick={() => startQuiz(m.id)}
                className={`rounded-xl border px-3.5 py-2 text-right text-xs cursor-pointer disabled:opacity-50 ${
                  quizMode === m.id
                    ? 'border-[#12694D] bg-[#E9F5F0] text-[#0D523C] dark:border-[#5CC4A0] dark:bg-[#112F29] dark:text-[#9BE2C8]'
                    : 'border-[#DCE3EE] bg-[#F8FAFC] text-[#3E5168] dark:border-[#1F3350] dark:bg-[#0B1728] dark:text-[#B8C7DB]'
                }`}
              >
                <span className="block font-bold">{m.titleAr}</span>
                <span className="mt-0.5 block opacity-80">{m.descAr}</span>
              </button>
            ))}
          </div>

          {bundleLoading && (
            <div className="flex items-center gap-2 rounded-xl border border-[#DCE3EE] p-6 text-xs text-[#5A6E85] dark:border-[#1F3350]">
              <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>جارٍ التحقق من بصمة النص القرآني (SHA-256) قبل إنشاء الأسئلة...</span>
            </div>
          )}

          {bundleError && (
            <p className="rounded-xl border border-[#B42318]/30 bg-[#FEF3F2] p-4 text-xs text-[#912018] dark:bg-[#2D1816] dark:text-[#FDA29B]">
              {bundleError}
            </p>
          )}

          {!bundleLoading && bundle && quizFinished && (
            <div className="rounded-xl border border-[#12694D]/35 bg-[#F2F8F5] p-6 text-center dark:border-[#5CC4A0]/40 dark:bg-[#102620]">
              <Award className="mx-auto h-8 w-8 text-[#12694D] dark:text-[#7FD6B8]" aria-hidden="true" />
              <h3 className="mt-2 font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                نتيجتك: {quizCorrectCount} من {quizQuestions.length}
              </h3>
              <p className="mt-1 text-xs text-[#3E5168] dark:text-[#B8C7DB]">
                هذا تدريب تثبيت ذاتي من نص Tanzil v1.1 الموثق حرفيًا — وليس اختبار إجازة شرعية.
              </p>
              <button
                type="button"
                onClick={() => startQuiz(quizMode, quizSeed + 29)}
                className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#12694D] px-5 text-xs font-semibold text-white cursor-pointer hover:bg-[#0D523C] dark:bg-[#1B7D5D]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>مجموعة أسئلة جديدة</span>
              </button>
            </div>
          )}

          {!bundleLoading && bundle && !quizFinished && currentQuestion && (
            <div className="rounded-xl border border-[#DCE3EE] bg-[#F8FAFC] p-5 dark:border-[#1F3350] dark:bg-[#0B1728]">
              <div className="flex items-center justify-between gap-2 text-xs text-[#5A6E85] dark:text-[#8DA3BF]">
                <span className="inline-flex items-center gap-1">
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    سؤال {quizIndex + 1} من {quizQuestions.length} · {currentQuestion.surahNameAr}
                  </span>
                </span>
                <span className="tabular-nums">الصحيح: {quizCorrectCount}</span>
              </div>

              <p className="mt-3 text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
                {currentQuestion.promptAr}
              </p>

              <p className="mt-3 rounded-xl border border-[#E4EAF3] bg-white px-4 py-4 font-quran text-2xl leading-[2.4] text-[#0D1B2E] dark:border-[#1F3350] dark:bg-[#0E1C31] dark:text-[#F1F5FA]">
                {currentQuestion.verseDisplayAr}
              </p>

              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {currentQuestion.options.map((opt) => {
                  const chosen = selectedOptId === opt.id;
                  const isCorrect = opt.id === currentQuestion.correctOptionId;
                  const reveal = selectedOptId !== null;
                  let cls =
                    'border-[#DCE3EE] bg-white text-[#0D1B2E] hover:border-[#B4842A] dark:border-[#1F3350] dark:bg-[#0E1C31] dark:text-[#F1F5FA]';
                  if (reveal) {
                    if (isCorrect) {
                      cls =
                        'border-[#12694D] bg-[#E9F5F0] text-[#0D523C] dark:border-[#5CC4A0] dark:bg-[#112F29] dark:text-[#9BE2C8]';
                    } else if (chosen) {
                      cls =
                        'border-[#B42318] bg-[#FEF3F2] text-[#912018] dark:border-[#F97066] dark:bg-[#2D1816] dark:text-[#FDA29B]';
                    } else {
                      cls = 'border-[#E4EAF3] bg-white opacity-60 dark:border-[#1A2D49] dark:bg-[#0E1C31]';
                    }
                  }
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={reveal}
                      onClick={() => handleSelectOption(opt.id)}
                      className={`flex min-h-[52px] items-center justify-between gap-2 rounded-xl border p-3.5 text-right text-sm leading-relaxed cursor-pointer transition-colors disabled:cursor-default ${cls}`}
                    >
                      <span className="font-quran text-lg leading-loose">{opt.labelAr}</span>
                      {reveal && isCorrect && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
                      )}
                      {reveal && chosen && !isCorrect && (
                        <XCircle className="h-4 w-4 shrink-0 text-[#B42318] dark:text-[#F97066]" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedOptId !== null && (
                <div className="mt-4 space-y-3 rounded-xl border border-[#DCE3EE] bg-white p-4 dark:border-[#1F3350] dark:bg-[#0E1C31]">
                  <p className="text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">
                    {currentQuestion.explanationAr}
                  </p>
                  <p className="text-[11px] text-[#5A6E85] dark:text-[#8DA3BF]">
                    المصدر: {currentQuestion.sourceNoteAr}
                  </p>
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="inline-flex min-h-[40px] items-center rounded-lg bg-[#0F2744] px-4 text-xs font-semibold text-white cursor-pointer dark:bg-[#D8AD54] dark:text-[#07111F]"
                  >
                    {quizIndex + 1 >= quizQuestions.length ? 'عرض النتيجة النهائية' : 'السؤال التالي'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
