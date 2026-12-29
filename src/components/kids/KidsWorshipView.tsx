import { AlertCircle, CheckCircle2, Droplets, HelpCircle, Landmark, Shield, Sparkles } from 'lucide-react';
import { useState } from 'react';
import {
  SALAH_INFO,
  SALAH_STEPS,
  WORSHIP_PRACTICAL_QUIZ,
  WUDU_COMMON_MISTAKES,
  WUDU_COMMON_MISTAKES_META,
  WUDU_INTRO,
  WUDU_STEPS,
} from '../../data/kidsAqidahAndWorship';
import {
  filterApprovedContent,
  getEffectiveContentStatus,
  isVisibleToUsers,
  type ContentReviewDecision,
} from '../../lib/content-governance';
import { getAgeQuizLimit } from '../../lib/kids-progress';
import type { KidsAgeGroup, KidsQuizAttemptRecord, WorshipStep } from '../../types/kids';
import type { AppRoute } from '../../types/navigation';

interface KidsWorshipViewProps {
  ageGroup: KidsAgeGroup;
  completedWorship: string[];
  reviewDecisions: Record<string, ContentReviewDecision>;
  reviewsLoaded: boolean;
  adminPreview?: boolean;
  onRequestAdminPreview?: () => void;
  onNavigate?: (route: AppRoute) => void;
  onCompleteItem: (id: string, points?: number) => void;
  onRecordQuiz: (attempt: Omit<KidsQuizAttemptRecord, 'id' | 'dateIso'>, pointsEarned: number) => void;
}

type WorshipSubTab = 'wudu' | 'salah' | 'quiz';

export function KidsWorshipView({
  ageGroup,
  completedWorship,
  reviewDecisions,
  reviewsLoaded,
  adminPreview = false,
  onRequestAdminPreview,
  onNavigate,
  onCompleteItem,
  onRecordQuiz,
}: KidsWorshipViewProps) {
  const [subTab, setSubTab] = useState<WorshipSubTab>('wudu');
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const wuduIntroApproved =
    adminPreview || isVisibleToUsers(getEffectiveContentStatus(WUDU_INTRO.id, WUDU_INTRO.reviewStatus, reviewDecisions));
  const wuduMistakesApproved =
    adminPreview ||
    isVisibleToUsers(
      getEffectiveContentStatus(WUDU_COMMON_MISTAKES_META.id, WUDU_COMMON_MISTAKES_META.reviewStatus, reviewDecisions),
    );
  const visibleWuduSteps = adminPreview ? WUDU_STEPS : filterApprovedContent(WUDU_STEPS, reviewDecisions);

  const salahInfoApproved =
    adminPreview || isVisibleToUsers(getEffectiveContentStatus(SALAH_INFO.id, SALAH_INFO.reviewStatus, reviewDecisions));
  const visibleSalahSteps = adminPreview ? SALAH_STEPS : filterApprovedContent(SALAH_STEPS, reviewDecisions);

  const visibleQuizPool = adminPreview
    ? WORSHIP_PRACTICAL_QUIZ
    : filterApprovedContent(WORSHIP_PRACTICAL_QUIZ, reviewDecisions);

  const quizLimit = Math.min(getAgeQuizLimit(ageGroup), visibleQuizPool.length);
  const questions = visibleQuizPool.slice(0, quizLimit);
  const currentQ = questions[quizIndex];

  const hasAnyWuduContent = wuduIntroApproved || wuduMistakesApproved || visibleWuduSteps.length > 0;
  const hasAnySalahContent = salahInfoApproved || visibleSalahSteps.length > 0;

  const renderWorshipPendingGate = (label: string, totalCount: number) => (
    <div className="rounded-xl border border-[#D9CFC0] bg-[#FAF7F2] p-6 sm:p-8 text-center dark:border-[#3D3628] dark:bg-[#1E1C17]">
      <Shield className="mx-auto h-8 w-8 text-[#9A6E1B] dark:text-[#E9CD8C]" aria-hidden="true" />
      <h2 className="mt-3 font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
        {label}: قيد المراجعة البشرية المتخصصة
      </h2>
      <p className="mx-auto mt-2 max-w-2xl text-sm leading-7 text-[#3E5168] dark:text-[#B3C2D6]">
        {reviewsLoaded
          ? `التزامًا بسياسة الأمانة العلمية في HIFZ by AMIR، لا يُنشر أي شرح فقهي أو خطوة عبادة أو اختبار عملي للأطفال قبل مراجعته واعتماده بشريًا. يضم هذا الجزء ${totalCount} عنصرًا محفوظًا بحالة «قيد المراجعة».`
          : 'جاري التحقق من حالات الاعتماد البشري...'}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('memorize')}
            className="min-h-[38px] rounded-lg bg-[#12694D] px-4 text-xs font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
          >
            الانتقال لحفظ القرآن الموثق
          </button>
        )}
        {onRequestAdminPreview && (
          <button
            type="button"
            onClick={onRequestAdminPreview}
            className="min-h-[38px] rounded-lg border border-[#9A6E1B] px-4 text-xs font-medium text-[#705320] cursor-pointer dark:text-[#E7CE98]"
          >
            معاينة العناصر قيد المراجعة (للمسؤول فقط)
          </button>
        )}
      </div>
    </div>
  );

  const handleAnswer = (optIdx: number) => {
    if (selectedOpt !== null || !currentQ) return;
    setSelectedOpt(optIdx);
    if (optIdx === currentQ.correctIndex) {
      setScore((prev) => prev + 1);
    }
  };

  const handleNextQuestion = () => {
    if (quizIndex + 1 < questions.length) {
      setQuizIndex((prev) => prev + 1);
      setSelectedOpt(null);
    } else {
      const earned = Math.max(8, score * 4);
      setFinished(true);
      onRecordQuiz(
        {
          topicId: 'worship-practical',
          topicTitle: 'الاختبار العملي للوضوء والصلاة',
          category: 'العبادات',
          score,
          total: questions.length,
        },
        earned,
      );
    }
  };

  const resetQuiz = () => {
    setQuizIndex(0);
    setSelectedOpt(null);
    setScore(0);
    setFinished(false);
  };

  const renderStepCard = (step: WorshipStep, accent: 'emerald' | 'gold') => {
    const done = completedWorship.includes(step.id);
    return (
      <article
        key={step.id}
        className={`rounded-xl border p-5 transition-colors ${
          done
            ? 'border-[#12694D]/40 bg-[#F2F7F4] dark:border-[#5CC4A0]/40 dark:bg-[#16221D]'
            : 'border-[#DCE3EE] bg-white dark:border-[#1F3350] dark:bg-[#0E1C31]'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold tabular-nums ${
                accent === 'emerald'
                  ? 'bg-[#EAF1F8] text-[#12694D] dark:bg-[#1F2E28] dark:text-[#5CC4A0]'
                  : 'bg-[#F8F3E8] text-[#7A5411] dark:bg-[#2A2419] dark:text-[#E9CD8C]'
              }`}
            >
              {step.order}
            </span>
            <div>
              <h3 className="text-base font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">{step.title}</h3>
              <p className="mt-0.5 text-xs text-[#6B5A34] dark:text-[#D1B579]">{step.kindLabel}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onCompleteItem(step.id, 6)}
            disabled={done}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors ${
              done
                ? 'bg-[#12694D]/10 text-[#12694D] dark:bg-[#5CC4A0]/15 dark:text-[#5CC4A0]'
                : 'border border-[#12694D] text-[#12694D] cursor-pointer hover:bg-[#EAF1F8] dark:border-[#5CC4A0] dark:text-[#5CC4A0] dark:hover:bg-[#1D2D27]'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{done ? 'أتقنت الخطوة' : 'أتممت التعلم'}</span>
          </button>
        </div>

        <p className="mt-3 text-sm leading-7 text-[#38403C] dark:text-[#C5D3E4]">{step.description}</p>
        <p className="mt-2 rounded-lg bg-[#F5F7FB] px-3.5 py-2.5 text-xs leading-6 text-[#3E5168] dark:bg-[#0B1728] dark:text-[#B8C7DB]">
          <strong className="font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">شرح مناسب لعمرك:</strong>{' '}
          {step.ageNote[ageGroup]}
        </p>

        {step.transliterationOrDhikr && (
          <div className="mt-3 rounded-lg border border-[#DFD9CB] bg-[#FAF8F3] px-4 py-3 dark:border-[#2C3A34] dark:bg-[#141D19]">
            <p className="text-[11px] font-medium text-[#7A5411] dark:text-[#E9CD8C]">الذكر المأثور:</p>
            <p className="mt-1 font-editorial text-lg leading-9 text-[#0D1B2E] dark:text-[#F1F5FA]">
              {step.transliterationOrDhikr}
            </p>
          </div>
        )}

        {step.fiqhNote && (
          <p className="mt-2.5 text-xs leading-6 text-[#6B5A34] dark:text-[#D1B579]">
            تنبيه فقهي: {step.fiqhNote}
          </p>
        )}

        <p className="mt-3 text-[11px] text-[#5A6E85] dark:text-[#8398B5]">المصدر: {step.sourceRef}</p>
      </article>
    );
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubTab('wudu')}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 text-sm font-medium cursor-pointer transition-colors ${
            subTab === 'wudu'
              ? 'bg-[#12694D] text-white dark:bg-[#1B7D5D]'
              : 'border border-[#C5D0E0] bg-white text-[#2B3F56] hover:bg-[#EFECE5] dark:border-[#2B4469] dark:bg-[#0E1C31] dark:text-[#C5D3E4]'
          }`}
        >
          <Droplets className="h-4 w-4" aria-hidden="true" />
          <span>خطوات الوضوء ({visibleWuduSteps.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('salah')}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 text-sm font-medium cursor-pointer transition-colors ${
            subTab === 'salah'
              ? 'bg-[#12694D] text-white dark:bg-[#1B7D5D]'
              : 'border border-[#C5D0E0] bg-white text-[#2B3F56] hover:bg-[#EFECE5] dark:border-[#2B4469] dark:bg-[#0E1C31] dark:text-[#C5D3E4]'
          }`}
        >
          <Landmark className="h-4 w-4" aria-hidden="true" />
          <span>تعلم الصلاة ({visibleSalahSteps.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('quiz')}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 text-sm font-medium cursor-pointer transition-colors ${
            subTab === 'quiz'
              ? 'bg-[#9A6E1B] text-white dark:bg-[#B28E4C]'
              : 'border border-[#C5D0E0] bg-white text-[#2B3F56] hover:bg-[#EFECE5] dark:border-[#2B4469] dark:bg-[#0E1C31] dark:text-[#C5D3E4]'
          }`}
        >
          <HelpCircle className="h-4 w-4" aria-hidden="true" />
          <span>اختبار عملي سريع ({visibleQuizPool.length})</span>
        </button>
      </div>

      {subTab === 'wudu' &&
        (!hasAnyWuduContent ? (
          renderWorshipPendingGate('تعلم الوضوء خطوة بخطوة', WUDU_STEPS.length + 2)
        ) : (
          <div className="space-y-6">
            {wuduIntroApproved && (
              <div className="rounded-xl border border-[#DCE3EE] bg-white p-5 sm:p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
                <h2 className="font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                  تعلم الوضوء خطوة بخطوة
                </h2>
                <p className="mt-2 text-sm leading-8 text-[#3E5168] dark:text-[#B8C7DB]">{WUDU_INTRO.meaning}</p>
                <p className="mt-3 rounded-lg border border-[#E7DCC4] bg-[#FAF6EC] px-4 py-3 text-xs leading-6 text-[#6B5A34] dark:border-[#3A3222] dark:bg-[#221E15] dark:text-[#E9CD8C]">
                  {WUDU_INTRO.fiqhNote}
                </p>
                <p className="mt-2 text-[11px] text-[#5A6E85] dark:text-[#8398B5]">المصدر: {WUDU_INTRO.sourceRef}</p>
              </div>
            )}

            {visibleWuduSteps.length > 0 && (
              <div className="grid gap-4 md:grid-cols-2">
                {visibleWuduSteps.map((step) => renderStepCard(step, 'emerald'))}
              </div>
            )}

            {wuduMistakesApproved && (
              <div className="rounded-xl border border-[#E7DCC4] bg-[#FAF6EC] p-5 dark:border-[#3A3222] dark:bg-[#221E15]">
                <div className="flex items-center gap-2 text-[#7A5411] dark:text-[#E9CD8C]">
                  <AlertCircle className="h-4 w-4" aria-hidden="true" />
                  <h3 className="text-sm font-semibold">أخطاء شائعة ننتبه منها في الوضوء</h3>
                </div>
                <ul className="mt-3 space-y-2 text-sm leading-7 text-[#4C4128] dark:text-[#D5C39C]">
                  {WUDU_COMMON_MISTAKES.map((mistake) => (
                    <li key={mistake} className="flex items-start gap-2">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#9A6E1B]" aria-hidden="true" />
                      <span>{mistake}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ))}

      {subTab === 'salah' &&
        (!hasAnySalahContent ? (
          renderWorshipPendingGate('تعلم الصلاة خطوة بخطوة', SALAH_STEPS.length + 1)
        ) : (
          <div className="space-y-6">
            {salahInfoApproved && (
              <div className="rounded-xl border border-[#DCE3EE] bg-white p-5 sm:p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
                <h2 className="font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                  تعلم الصلاة والخشوع فيها
                </h2>
                <p className="mt-2 text-sm leading-8 text-[#3E5168] dark:text-[#B8C7DB]">{SALAH_INFO.importance}</p>

                <div className="mt-5 grid gap-5 lg:grid-cols-2">
                  <div className="rounded-xl border border-[#E4EAF3] bg-[#F5F7FB] p-4 dark:border-[#182942] dark:bg-[#0B1728]">
                    <h3 className="text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">شروط صحة الصلاة</h3>
                    <ul className="mt-3 space-y-1.5 text-sm leading-7 text-[#3E5168] dark:text-[#B8C7DB]">
                      {SALAH_INFO.conditions.map((cond) => (
                        <li key={cond} className="flex items-start gap-2">
                          <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#12694D] dark:bg-[#5CC4A0]" aria-hidden="true" />
                          <span>{cond}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-[#E4EAF3] bg-[#F5F7FB] p-4 dark:border-[#182942] dark:bg-[#0B1728]">
                    <h3 className="text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">الصلوات الخمس وعدد ركعاتها</h3>
                    <table className="mt-3 w-full text-right text-xs">
                      <thead>
                        <tr className="border-b border-[#DCE3EE] text-[#52667D] dark:border-[#1F3350] dark:text-[#94A9C4]">
                          <th className="pb-2 font-semibold">الصلاة</th>
                          <th className="pb-2 font-semibold">الركعات</th>
                          <th className="pb-2 font-semibold">وقتها</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4EAF3] dark:divide-[#182942]">
                        {SALAH_INFO.dailyPrayers.map((p) => (
                          <tr key={p.name}>
                            <td className="py-2 font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">{p.name}</td>
                            <td className="py-2 tabular-nums text-[#12694D] dark:text-[#5CC4A0]">{p.rakahs}</td>
                            <td className="py-2 text-[#3E5168] dark:text-[#B8C7DB]">{p.timeNote}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                <p className="mt-3 text-[11px] text-[#5A6E85] dark:text-[#8398B5]">المصدر: {SALAH_INFO.sourceRef}</p>
              </div>
            )}

            {visibleSalahSteps.length > 0 && (
              <div className="grid gap-4 md:grid-cols-2">
                {visibleSalahSteps.map((step) => renderStepCard(step, 'gold'))}
              </div>
            )}
          </div>
        ))}

      {subTab === 'quiz' &&
        (questions.length === 0 ? (
          renderWorshipPendingGate('الاختبار العملي للوضوء والصلاة', WORSHIP_PRACTICAL_QUIZ.length)
        ) : (
        <div className="rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
          {finished ? (
            <div className="py-6 text-center">
              <Sparkles className="mx-auto h-10 w-10 text-[#9A6E1B] dark:text-[#E9CD8C]" aria-hidden="true" />
              <h3 className="mt-3 font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                بارك الله فيك! أنهيت الاختبار العملي
              </h3>
              <p className="mt-2 text-sm text-[#3E5168] dark:text-[#B8C7DB]">
                النتيجة: <strong className="tabular-nums">{score}</strong> من <strong className="tabular-nums">{questions.length}</strong>
              </p>
              <button
                type="button"
                onClick={resetQuiz}
                className="mt-5 inline-flex min-h-[42px] items-center rounded-lg bg-[#12694D] px-5 text-sm font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
              >
                إعادة الاختبار
              </button>
            </div>
          ) : (
            currentQ && (
              <div>
                <div className="flex items-center justify-between text-xs text-[#52667D] dark:text-[#94A9C4]">
                  <span>الاختبار العملي للوضوء والصلاة</span>
                  <span className="tabular-nums">
                    سؤال {quizIndex + 1} من {questions.length}
                  </span>
                </div>
                <h3 className="mt-3 text-lg font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">{currentQ.question}</h3>
                <div className="mt-4 grid gap-2.5">
                  {currentQ.options.map((opt, idx) => {
                    const isPicked = selectedOpt === idx;
                    const isCorrect = idx === currentQ.correctIndex;
                    let cls =
                      'border-[#DCE3EE] bg-[#F5F7FB] text-[#0D1B2E] hover:border-[#12694D] dark:border-[#1F3350] dark:bg-[#0B1728] dark:text-[#F1F5FA]';
                    if (selectedOpt !== null) {
                      if (isCorrect) {
                        cls = 'border-[#12694D] bg-[#EAF4EF] text-[#0D523C] dark:border-[#5CC4A0] dark:bg-[#172B24] dark:text-[#A7DEC9]';
                      } else if (isPicked) {
                        cls = 'border-[#9A6E1B] bg-[#FAF3E6] text-[#705320] dark:border-[#C7A667] dark:bg-[#282013] dark:text-[#E7CE98]';
                      }
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={selectedOpt !== null}
                        onClick={() => handleAnswer(idx)}
                        className={`min-h-[46px] rounded-xl border px-4 py-3 text-right text-sm font-medium transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {selectedOpt !== null && (
                  <div className="mt-4 rounded-xl border border-[#DFD9CB] bg-[#FAF8F3] p-4 dark:border-[#2C3A34] dark:bg-[#141D19]">
                    <p className="text-sm font-semibold text-[#12694D] dark:text-[#5CC4A0]">
                      {selectedOpt === currentQ.correctIndex ? 'أحسنت! إجابة موفقة.' : 'محاولة طيبة! لنتعلم الصواب معًا.'}
                    </p>
                    <p className="mt-1 text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">{currentQ.explanation}</p>
                    <button
                      type="button"
                      onClick={handleNextQuestion}
                      className="mt-3 inline-flex min-h-[38px] items-center rounded-lg bg-[#12694D] px-4 text-xs font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
                    >
                      {quizIndex + 1 < questions.length ? 'السؤال التالي' : 'عرض النتيجة'}
                    </button>
                  </div>
                )}
              </div>
            )
          )}
        </div>
        ))}
    </div>
  );
}
