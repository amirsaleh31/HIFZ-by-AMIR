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
        <p className="text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">
          قسم تعلم التجويد · مصادر كلاسيكية موثقة
        </p>
        <h1 className="mt-2 pt-1 font-editorial text-3xl font-bold leading-[1.5] text-[#1E2421] sm:text-4xl dark:text-[#EDF1EE]">
          دروس التجويد والاختبارات
        </h1>
        <p className="mt-3 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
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
                    ? 'border-[#1B5E4A] bg-white text-[#1E2421] dark:border-[#4DA88A] dark:bg-[#18201D] dark:text-[#EDF1EE]'
                    : 'border-transparent text-[#4C5550] hover:bg-[#ECEAE3] dark:text-[#A3B0A9] dark:hover:bg-[#18201D]'
                }`}
              >
                <span className="font-editorial text-sm font-bold text-[#9C7A3C] tabular-nums dark:text-[#C5A059]">
                  {unit.index}
                </span>
                <span className="text-sm font-medium">{unit.title}</span>
              </button>
            );
          })}
        </div>

        <div className="rounded-xl border border-[#E5E2DA] bg-white p-6 sm:p-8 lg:col-span-8 dark:border-[#28332F] dark:bg-[#18201D]">
          <p className="font-editorial text-sm font-bold text-[#9C7A3C] tabular-nums dark:text-[#C5A059]">
            الوحدة {active.index}
          </p>
          <h2 className="mt-1.5 font-editorial text-2xl font-bold sm:text-3xl">{active.title}</h2>
          <p className="mt-2 text-xs text-[#6B746F] dark:text-[#86948C]">المصدر: {active.sourceRef}</p>
          <p className="mt-4 text-sm leading-8 text-[#333B37] dark:text-[#CBD4CE]">{active.summary}</p>

          <ul className="mt-6 space-y-2.5 border-t border-[#E5E2DA] pt-5 text-sm leading-7 text-[#4C5550] dark:border-[#28332F] dark:text-[#A3B0A9]">
            {active.keyPoints.map((pt) => (
              <li key={pt}>• {pt}</li>
            ))}
          </ul>

          {/* Quiz */}
          <div className="mt-8 border-t border-[#E5E2DA] pt-6 dark:border-[#28332F]">
            <h3 className="text-base font-semibold">اختبار فهم الدرس</h3>
            <div className="mt-4 space-y-5">
              {active.quiz.map((q) => {
                const chosen = answers[q.id];
                return (
                  <div key={q.id} className="rounded-lg border border-[#EAE7DF] p-4 dark:border-[#25302C]">
                    <p className="text-sm font-medium">{q.question}</p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {q.options.map((opt, idx) => {
                        const activeOpt = chosen === idx;
                        const isRight = idx === q.correctIndex;
                        let cls =
                          'border-[#D4CFC3] text-[#333B37] hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:text-[#CBD4CE]';
                        if (isSubmitted) {
                          if (isRight) cls = 'border-[#1B5E4A] bg-[#EEF4F1] text-[#144838] dark:border-[#4DA88A] dark:bg-[#192822] dark:text-[#A3DCC7]';
                          else if (activeOpt) cls = 'border-red-400 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/30 dark:text-red-300';
                        } else if (activeOpt) {
                          cls = 'border-[#1B5E4A] bg-[#EEF4F1] text-[#1B5E4A] dark:border-[#4DA88A] dark:bg-[#192822] dark:text-[#4DA88A]';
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
                      <p className="mt-3 text-xs text-[#5A635E] dark:text-[#9BA8A1]">{q.explanation}</p>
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
                  className="inline-flex min-h-[42px] items-center rounded-lg bg-[#1B5E4A] px-5 text-sm font-medium text-white cursor-pointer disabled:opacity-50 dark:bg-[#2F7D63]"
                >
                  تحقق من الإجابات
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <span className="font-semibold text-[#1B5E4A] tabular-nums dark:text-[#4DA88A]">
                    النتيجة: {currentScore} / {active.quiz.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitted((p) => ({ ...p, [active.id]: false }));
                      setSaveMsg(null);
                    }}
                    className="text-xs underline cursor-pointer text-[#5A635E]"
                  >
                    إعادة الاختبار
                  </button>
                </div>
              )}
              {saveMsg && <p className="text-xs text-[#1B5E4A] dark:text-[#4DA88A]">{saveMsg}</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
