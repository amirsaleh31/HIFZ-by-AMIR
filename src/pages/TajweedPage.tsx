import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { FULL_TAJWEED_LESSONS } from '../data/tajweedContent';
import { db } from '../lib/firebase';
import { OperationType, handleFirestoreError } from '../lib/firestore-errors';

export function TajweedPage() {
  const { user } = useAuth();
  const [activeId, setActiveId] = useState<string>(FULL_TAJWEED_LESSONS[0].id);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState<Record<string, boolean>>({});
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const active = FULL_TAJWEED_LESSONS.find((u) => u.id === activeId) ?? FULL_TAJWEED_LESSONS[0];
  const isSubmitted = Boolean(submitted[active.id]);

  const handleSubmitQuiz = async () => {
    setSubmitted((p) => ({ ...p, [active.id]: true }));
    setSaveMsg(null);
    const total = active.quiz.length;
    const score = active.quiz.reduce(
      (acc, q) => (answers[q.id] === q.correctIndex ? acc + 1 : acc),
      0,
    );
    if (user && user.emailVerified) {
      try {
        await addDoc(collection(db, 'quiz_attempts'), {
          ownerId: user.uid,
          lessonId: active.id,
          score,
          totalQuestions: total,
          createdAt: serverTimestamp(),
        });
        setSaveMsg(`تم حفظ نتيجتك (${score}/${total}) في سجل تقدمك.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'quiz_attempts');
      }
    }
  };

  const currentScore = active.quiz.reduce(
    (acc, q) => (answers[q.id] === q.correctIndex ? acc + 1 : acc),
    0,
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="max-w-2xl">
        <p className="text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">
          قسم تعلم التجويد · مصادر كلاسيكية موثقة
        </p>
        <h1 className="mt-2 pt-1 font-editorial text-3xl font-bold leading-[1.5] text-[#0D1B2E] sm:text-4xl dark:text-[#F1F5FA]">
          دروس التجويد والاختبارات
        </h1>
        <p className="mt-3 text-sm leading-7 text-[#3E5168] dark:text-[#B8C7DB]">
          تستند الملخصات إلى متون التجويد المعتمدة (تحفة الأطفال والمقدمة الجزرية). ولإتقان النطق الفعلي ومخارج الحروف
          يُنصح دائمًا بالمشافهة مع معلم مجاز.
        </p>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-12">
        <div className="space-y-1.5 lg:col-span-4" role="tablist" aria-label="وحدات التجويد">
          {FULL_TAJWEED_LESSONS.map((unit) => {
            const selected = unit.id === active.id;
            return (
              <button
                key={unit.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setActiveId(unit.id);
                  setSaveMsg(null);
                }}
                className={`flex min-h-[50px] w-full items-center gap-3 rounded-lg border px-4 py-3 text-right cursor-pointer transition-colors ${
                  selected
                    ? 'border-[#12694D] bg-white text-[#0D1B2E] dark:border-[#5CC4A0] dark:bg-[#0E1C31] dark:text-[#F1F5FA]'
                    : 'border-transparent text-[#3E5168] hover:bg-[#ECEAE3] dark:text-[#B8C7DB] dark:hover:bg-[#0E1C31]'
                }`}
              >
                <span className="font-editorial text-sm font-bold text-[#9A6E1B] tabular-nums dark:text-[#E0BC6D]">
                  {unit.index}
                </span>
                <span className="text-sm font-medium">{unit.title}</span>
              </button>
            );
          })}
        </div>

        <div className="rounded-xl border border-[#DCE3EE] bg-white p-6 sm:p-8 lg:col-span-8 dark:border-[#1F3350] dark:bg-[#0E1C31]">
          <p className="font-editorial text-sm font-bold text-[#9A6E1B] tabular-nums dark:text-[#E0BC6D]">
            الوحدة {active.index}
          </p>
          <h2 className="mt-1.5 font-editorial text-2xl font-bold sm:text-3xl">{active.title}</h2>
          <p className="mt-2 text-xs text-[#5A6E85] dark:text-[#8398B5]">المصدر: {active.sourceRef}</p>
          <p className="mt-4 text-sm leading-8 text-[#333B37] dark:text-[#D2DCE9]">{active.summary}</p>

          <ul className="mt-6 space-y-2.5 border-t border-[#DCE3EE] pt-5 text-sm leading-7 text-[#3E5168] dark:border-[#1F3350] dark:text-[#B8C7DB]">
            {active.keyPoints.map((pt) => (
              <li key={pt}>• {pt}</li>
            ))}
          </ul>

          {/* Quiz */}
          <div className="mt-8 border-t border-[#DCE3EE] pt-6 dark:border-[#1F3350]">
            <h3 className="text-base font-semibold">اختبار فهم الدرس</h3>
            <div className="mt-4 space-y-5">
              {active.quiz.map((q) => {
                const chosen = answers[q.id];
                return (
                  <div key={q.id} className="rounded-lg border border-[#E4EAF3] p-4 dark:border-[#182942]">
                    <p className="text-sm font-medium">{q.question}</p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {q.options.map((opt, idx) => {
                        const activeOpt = chosen === idx;
                        const isRight = idx === q.correctIndex;
                        let cls =
                          'border-[#C5D0E0] text-[#333B37] hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:text-[#D2DCE9]';
                        if (isSubmitted) {
                          if (isRight) cls = 'border-[#12694D] bg-[#EAF1F8] text-[#0D523C] dark:border-[#5CC4A0] dark:bg-[#132540] dark:text-[#A3DCC7]';
                          else if (activeOpt) cls = 'border-red-400 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/30 dark:text-red-300';
                        } else if (activeOpt) {
                          cls = 'border-[#12694D] bg-[#EAF1F8] text-[#12694D] dark:border-[#5CC4A0] dark:bg-[#132540] dark:text-[#5CC4A0]';
                        }
                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={isSubmitted}
                            onClick={() => setAnswers((p) => ({ ...p, [q.id]: idx }))}
                            className={`min-h-[40px] rounded-lg border px-3 py-2 text-right text-xs font-medium cursor-pointer transition-colors ${cls}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {isSubmitted && (
                      <p className="mt-3 text-xs text-[#52667D] dark:text-[#94A9C4]">{q.explanation}</p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-4">
              {!isSubmitted ? (
                <button
                  type="button"
                  disabled={active.quiz.some((q) => answers[q.id] === undefined)}
                  onClick={handleSubmitQuiz}
                  className="inline-flex min-h-[42px] items-center rounded-lg bg-[#12694D] px-5 text-sm font-medium text-white cursor-pointer disabled:opacity-50 dark:bg-[#1B7D5D]"
                >
                  تحقق من الإجابات
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <span className="font-semibold text-[#12694D] tabular-nums dark:text-[#5CC4A0]">
                    النتيجة: {currentScore} / {active.quiz.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitted((p) => ({ ...p, [active.id]: false }));
                      setSaveMsg(null);
                    }}
                    className="text-xs underline cursor-pointer text-[#52667D]"
                  >
                    إعادة الاختبار
                  </button>
                </div>
              )}
              {saveMsg && <p className="text-xs text-[#12694D] dark:text-[#5CC4A0]">{saveMsg}</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
