import { AlertCircle, CheckCircle2, Droplets, HelpCircle, Landmark, Sparkles } from 'lucide-react';
import { useState } from 'react';
import {
  SALAH_INFO,
  SALAH_STEPS,
  WORSHIP_PRACTICAL_QUIZ,
  WUDU_COMMON_MISTAKES,
  WUDU_INTRO,
  WUDU_STEPS,
} from '../../data/kidsAqidahAndWorship';
import { getAgeQuizLimit } from '../../lib/kids-progress';
import type { KidsAgeGroup, KidsQuizAttemptRecord, WorshipStep } from '../../types/kids';

interface KidsWorshipViewProps {
  ageGroup: KidsAgeGroup;
  completedWorship: string[];
  onCompleteItem: (id: string, points?: number) => void;
  onRecordQuiz: (attempt: Omit<KidsQuizAttemptRecord, 'id' | 'dateIso'>, pointsEarned: number) => void;
}

type WorshipSubTab = 'wudu' | 'salah' | 'quiz';

export function KidsWorshipView({
  ageGroup,
  completedWorship,
  onCompleteItem,
  onRecordQuiz,
}: KidsWorshipViewProps) {
  const [subTab, setSubTab] = useState<WorshipSubTab>('wudu');
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const quizLimit = Math.min(getAgeQuizLimit(ageGroup), WORSHIP_PRACTICAL_QUIZ.length);
  const questions = WORSHIP_PRACTICAL_QUIZ.slice(0, quizLimit);
  const currentQ = questions[quizIndex];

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
            ? 'border-[#1B5E4A]/40 bg-[#F2F7F4] dark:border-[#4DA88A]/40 dark:bg-[#16221D]'
            : 'border-[#E5E2DA] bg-white dark:border-[#28332F] dark:bg-[#18201D]'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold tabular-nums ${
                accent === 'emerald'
                  ? 'bg-[#EEF4F1] text-[#1B5E4A] dark:bg-[#1F2E28] dark:text-[#4DA88A]'
                  : 'bg-[#F8F3E8] text-[#7D602B] dark:bg-[#2A2419] dark:text-[#DEC388]'
              }`}
            >
              {step.order}
            </span>
            <div>
              <h3 className="text-base font-semibold text-[#1E2421] dark:text-[#EDF1EE]">{step.title}</h3>
              <p className="mt-0.5 text-xs text-[#6B5A34] dark:text-[#D1B579]">{step.kindLabel}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onCompleteItem(step.id, 6)}
            disabled={done}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors ${
              done
                ? 'bg-[#1B5E4A]/10 text-[#1B5E4A] dark:bg-[#4DA88A]/15 dark:text-[#4DA88A]'
                : 'border border-[#1B5E4A] text-[#1B5E4A] cursor-pointer hover:bg-[#EEF4F1] dark:border-[#4DA88A] dark:text-[#4DA88A] dark:hover:bg-[#1D2D27]'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{done ? 'أتقنت الخطوة' : 'أتممت التعلم'}</span>
          </button>
        </div>

        <p className="mt-3 text-sm leading-7 text-[#38403C] dark:text-[#C5CFC9]">{step.description}</p>
        <p className="mt-2 rounded-lg bg-[#F7F6F2] px-3.5 py-2.5 text-xs leading-6 text-[#4C5550] dark:bg-[#131917] dark:text-[#A3B0A9]">
          <strong className="font-semibold text-[#1E2421] dark:text-[#EDF1EE]">شرح مناسب لعمرك:</strong>{' '}
          {step.ageNote[ageGroup]}
        </p>

        {step.transliterationOrDhikr && (
          <div className="mt-3 rounded-lg border border-[#DFD9CB] bg-[#FAF8F3] px-4 py-3 dark:border-[#2C3A34] dark:bg-[#141D19]">
            <p className="text-[11px] font-medium text-[#7D602B] dark:text-[#DEC388]">الذكر المأثور:</p>
            <p className="mt-1 font-editorial text-lg leading-9 text-[#1E2421] dark:text-[#EDF1EE]">
              {step.transliterationOrDhikr}
            </p>
          </div>
        )}

        {step.fiqhNote && (
          <p className="mt-2.5 text-xs leading-6 text-[#6B5A34] dark:text-[#D1B579]">
            تنبيه فقهي: {step.fiqhNote}
          </p>
        )}

        <p className="mt-3 text-[11px] text-[#6B746F] dark:text-[#8A9890]">المصدر: {step.sourceRef}</p>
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
              ? 'bg-[#1B5E4A] text-white dark:bg-[#2F7D63]'
              : 'border border-[#D4CFC3] bg-white text-[#3E4742] hover:bg-[#EFECE5] dark:border-[#2E3B36] dark:bg-[#18201D] dark:text-[#C5CFC9]'
          }`}
        >
          <Droplets className="h-4 w-4" aria-hidden="true" />
          <span>خطوات الوضوء ({WUDU_STEPS.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('salah')}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 text-sm font-medium cursor-pointer transition-colors ${
            subTab === 'salah'
              ? 'bg-[#1B5E4A] text-white dark:bg-[#2F7D63]'
              : 'border border-[#D4CFC3] bg-white text-[#3E4742] hover:bg-[#EFECE5] dark:border-[#2E3B36] dark:bg-[#18201D] dark:text-[#C5CFC9]'
          }`}
        >
          <Landmark className="h-4 w-4" aria-hidden="true" />
          <span>تعلم الصلاة ({SALAH_STEPS.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('quiz')}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 text-sm font-medium cursor-pointer transition-colors ${
            subTab === 'quiz'
              ? 'bg-[#9C7A3C] text-white dark:bg-[#B28E4C]'
              : 'border border-[#D4CFC3] bg-white text-[#3E4742] hover:bg-[#EFECE5] dark:border-[#2E3B36] dark:bg-[#18201D] dark:text-[#C5CFC9]'
          }`}
        >
          <HelpCircle className="h-4 w-4" aria-hidden="true" />
          <span>اختبار عملي سريع</span>
        </button>
      </div>

      {subTab === 'wudu' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-[#E5E2DA] bg-white p-5 sm:p-6 dark:border-[#28332F] dark:bg-[#18201D]">
            <h2 className="font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
              تعلم الوضوء خطوة بخطوة
            </h2>
            <p className="mt-2 text-sm leading-8 text-[#4C5550] dark:text-[#A3B0A9]">{WUDU_INTRO.meaning}</p>
            <p className="mt-3 rounded-lg border border-[#E7DCC4] bg-[#FAF6EC] px-4 py-3 text-xs leading-6 text-[#6B5A34] dark:border-[#3A3222] dark:bg-[#221E15] dark:text-[#DEC388]">
              {WUDU_INTRO.fiqhNote}
            </p>
            <p className="mt-2 text-[11px] text-[#6B746F] dark:text-[#8A9890]">المصدر: {WUDU_INTRO.sourceRef}</p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {WUDU_STEPS.map((step) => renderStepCard(step, 'emerald'))}
          </div>

          <div className="rounded-xl border border-[#E7DCC4] bg-[#FAF6EC] p-5 dark:border-[#3A3222] dark:bg-[#221E15]">
            <div className="flex items-center gap-2 text-[#7D602B] dark:text-[#DEC388]">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
              <h3 className="text-sm font-semibold">أخطاء شائعة ننتبه منها في الوضوء</h3>
            </div>
            <ul className="mt-3 space-y-2 text-sm leading-7 text-[#4C4128] dark:text-[#D5C39C]">
              {WUDU_COMMON_MISTAKES.map((mistake) => (
                <li key={mistake} className="flex items-start gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#9C7A3C]" aria-hidden="true" />
                  <span>{mistake}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {subTab === 'salah' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-[#E5E2DA] bg-white p-5 sm:p-6 dark:border-[#28332F] dark:bg-[#18201D]">
            <h2 className="font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
              تعلم الصلاة والخشوع فيها
            </h2>
            <p className="mt-2 text-sm leading-8 text-[#4C5550] dark:text-[#A3B0A9]">{SALAH_INFO.importance}</p>

            <div className="mt-5 grid gap-5 lg:grid-cols-2">
              <div className="rounded-xl border border-[#EAE7DF] bg-[#F7F6F2] p-4 dark:border-[#25302C] dark:bg-[#131917]">
                <h3 className="text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">شروط صحة الصلاة</h3>
                <ul className="mt-3 space-y-1.5 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
                  {SALAH_INFO.conditions.map((cond) => (
                    <li key={cond} className="flex items-start gap-2">
                      <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1B5E4A] dark:bg-[#4DA88A]" aria-hidden="true" />
                      <span>{cond}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#EAE7DF] bg-[#F7F6F2] p-4 dark:border-[#25302C] dark:bg-[#131917]">
                <h3 className="text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">الصلوات الخمس وعدد ركعاتها</h3>
                <table className="mt-3 w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E2DA] text-[#5A635E] dark:border-[#28332F] dark:text-[#9BA8A1]">
                      <th className="pb-2 font-semibold">الصلاة</th>
                      <th className="pb-2 font-semibold">الركعات</th>
                      <th className="pb-2 font-semibold">وقتها</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAE7DF] dark:divide-[#25302C]">
                    {SALAH_INFO.dailyPrayers.map((p) => (
                      <tr key={p.name}>
                        <td className="py-2 font-semibold text-[#1E2421] dark:text-[#EDF1EE]">{p.name}</td>
                        <td className="py-2 tabular-nums text-[#1B5E4A] dark:text-[#4DA88A]">{p.rakahs}</td>
                        <td className="py-2 text-[#4C5550] dark:text-[#A3B0A9]">{p.timeNote}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <p className="mt-3 text-[11px] text-[#6B746F] dark:text-[#8A9890]">المصدر: {SALAH_INFO.sourceRef}</p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {SALAH_STEPS.map((step) => renderStepCard(step, 'gold'))}
          </div>
        </div>
      )}

      {subTab === 'quiz' && (
        <div className="rounded-xl border border-[#E5E2DA] bg-white p-6 dark:border-[#28332F] dark:bg-[#18201D]">
          {finished ? (
            <div className="py-6 text-center">
              <Sparkles className="mx-auto h-10 w-10 text-[#9C7A3C] dark:text-[#DEC388]" aria-hidden="true" />
              <h3 className="mt-3 font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
                بارك الله فيك! أنهيت الاختبار العملي
              </h3>
              <p className="mt-2 text-sm text-[#4C5550] dark:text-[#A3B0A9]">
                النتيجة: <strong className="tabular-nums">{score}</strong> من <strong className="tabular-nums">{questions.length}</strong>
              </p>
              <button
                type="button"
                onClick={resetQuiz}
                className="mt-5 inline-flex min-h-[42px] items-center rounded-lg bg-[#1B5E4A] px-5 text-sm font-medium text-white cursor-pointer dark:bg-[#2F7D63]"
              >
                إعادة الاختبار
              </button>
            </div>
          ) : (
            currentQ && (
              <div>
                <div className="flex items-center justify-between text-xs text-[#5A635E] dark:text-[#9BA8A1]">
                  <span>الاختبار العملي للوضوء والصلاة</span>
                  <span className="tabular-nums">
                    سؤال {quizIndex + 1} من {questions.length}
                  </span>
                </div>
                <h3 className="mt-3 text-lg font-semibold text-[#1E2421] dark:text-[#EDF1EE]">{currentQ.question}</h3>
                <div className="mt-4 grid gap-2.5">
                  {currentQ.options.map((opt, idx) => {
                    const isPicked = selectedOpt === idx;
                    const isCorrect = idx === currentQ.correctIndex;
                    let cls =
                      'border-[#E5E2DA] bg-[#F7F6F2] text-[#1E2421] hover:border-[#1B5E4A] dark:border-[#28332F] dark:bg-[#131917] dark:text-[#EDF1EE]';
                    if (selectedOpt !== null) {
                      if (isCorrect) {
                        cls = 'border-[#1B5E4A] bg-[#EAF4EF] text-[#144838] dark:border-[#4DA88A] dark:bg-[#172B24] dark:text-[#A7DEC9]';
                      } else if (isPicked) {
                        cls = 'border-[#9C7A3C] bg-[#FAF3E6] text-[#705320] dark:border-[#C7A667] dark:bg-[#282013] dark:text-[#E7CE98]';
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
                    <p className="text-sm font-semibold text-[#1B5E4A] dark:text-[#4DA88A]">
                      {selectedOpt === currentQ.correctIndex ? 'أحسنت! إجابة موفقة.' : 'محاولة طيبة! لنتعلم الصواب معًا.'}
                    </p>
                    <p className="mt-1 text-xs leading-6 text-[#4C5550] dark:text-[#A3B0A9]">{currentQ.explanation}</p>
                    <button
                      type="button"
                      onClick={handleNextQuestion}
                      className="mt-3 inline-flex min-h-[38px] items-center rounded-lg bg-[#1B5E4A] px-4 text-xs font-medium text-white cursor-pointer dark:bg-[#2F7D63]"
                    >
                      {quizIndex + 1 < questions.length ? 'السؤال التالي' : 'عرض النتيجة'}
                    </button>
                  </div>
                )}
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}
