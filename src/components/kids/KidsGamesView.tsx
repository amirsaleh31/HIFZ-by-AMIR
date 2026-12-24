import { ArrowDown, ArrowRight, ArrowUp, CheckCircle2, Gamepad2, RotateCcw, Sparkles } from 'lucide-react';
import { useState } from 'react';
import {
  buildGameQuestions,
  COMPLETE_AYAH_REFS,
  getMatchPairsRound,
  getSalahOrderSteps,
  getTrueFalseRound,
  getWuduOrderSteps,
  KIDS_GAMES_LIST,
  shuffleDifferentOrder,
  type KidsGameDefinition,
  type KidsGameId,
  type MatchPair,
  type TrueFalseItem,
} from '../../data/kidsGamesData';
import { getAgeQuizLimit } from '../../lib/kids-progress';
import { loadVerifiedQuran } from '../../lib/quran-loader';
import type { KidsAgeGroup, KidsQuizAttemptRecord, KidsQuizQuestion } from '../../types/kids';

interface KidsGamesViewProps {
  ageGroup: KidsAgeGroup;
  onRecordQuiz: (attempt: Omit<KidsQuizAttemptRecord, 'id' | 'dateIso'>, pointsEarned: number) => void;
}

interface VerifiedAyahQuestion {
  id: string;
  surahLabel: string;
  prefix: string;
  missingWord: string;
  options: string[];
  correctIndex: number;
  fullText: string;
}

interface OrderItem {
  id: string;
  order: number;
  title: string;
}

export function KidsGamesView({ ageGroup, onRecordQuiz }: KidsGamesViewProps) {
  const [activeGame, setActiveGame] = useState<KidsGameDefinition | null>(null);
  const [loadingGame, setLoadingGame] = useState(false);
  const [gameError, setGameError] = useState<string | null>(null);

  // Standard MCQ / Prophets / Seerah / Manner / Challenge state
  const [mcqQuestions, setMcqQuestions] = useState<KidsQuizQuestion[]>([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  // True/False state
  const [tfItems, setTfItems] = useState<TrueFalseItem[]>([]);
  const [tfPicked, setTfPicked] = useState<boolean | null>(null);

  // Complete Ayah (verbatim Tanzil v1.1) state
  const [ayahQuestions, setAyahQuestions] = useState<VerifiedAyahQuestion[]>([]);

  // Ordering game state
  const [orderTarget, setOrderTarget] = useState<OrderItem[]>([]);
  const [orderCurrent, setOrderCurrent] = useState<OrderItem[]>([]);
  const [orderChecked, setOrderChecked] = useState(false);

  // Matching game state
  const [matchPairs, setMatchPairs] = useState<MatchPair[]>([]);
  const [matchAnswers, setMatchAnswers] = useState<MatchPair[]>([]);
  const [selectedQId, setSelectedQId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [matchMistakes, setMatchMistakes] = useState(0);

  const resetCommonState = () => {
    setIdx(0);
    setPicked(null);
    setTfPicked(null);
    setScore(0);
    setFinished(false);
    setOrderChecked(false);
    setSelectedQId(null);
    setMatchedIds([]);
    setMatchMistakes(0);
    setGameError(null);
  };

  const launchGame = async (game: KidsGameDefinition) => {
    resetCommonState();
    setActiveGame(game);
    const limitCount = getAgeQuizLimit(ageGroup);

    if (game.id === 'true-false') {
      setTfItems(getTrueFalseRound(limitCount));
      return;
    }

    if (game.id === 'order-wudu') {
      const target = getWuduOrderSteps();
      setOrderTarget(target);
      setOrderCurrent(shuffleDifferentOrder(target));
      return;
    }

    if (game.id === 'order-salah') {
      const target = getSalahOrderSteps();
      setOrderTarget(target);
      setOrderCurrent(shuffleDifferentOrder(target));
      return;
    }

    if (game.id === 'match-qa') {
      const pairs = getMatchPairsRound(ageGroup);
      setMatchPairs(pairs);
      setMatchAnswers(shuffleDifferentOrder(pairs));
      return;
    }

    if (game.id === 'complete-ayah') {
      setLoadingGame(true);
      try {
        const verified = await loadVerifiedQuran();
        const loaded: Array<{ id: string; surahLabel: string; fullText: string; words: string[] }> = [];
        for (const ref of COMPLETE_AYAH_REFS) {
          const surah = verified.bundle.surahs.find((s) => s.number === ref.surah);
          const ayah = surah?.ayahs.find((a) => a.number === ref.ayah);
          if (ayah) {
            const words = ayah.text.trim().split(/\s+/);
            if (words.length >= 2) {
              loaded.push({ id: ref.id, surahLabel: ref.surahLabel, fullText: ayah.text, words });
            }
          }
        }
        if (loaded.length < 4) {
          setGameError('تعذر تجهيز آيات اللعبة من النسخة الموثقة حاليًا.');
          setLoadingGame(false);
          return;
        }
        const allEndings = Array.from(new Set(loaded.map((l) => l.words[l.words.length - 1])));
        const pool = [...loaded].sort(() => Math.random() - 0.5).slice(0, Math.min(limitCount, loaded.length));
        const built: VerifiedAyahQuestion[] = pool.map((entry) => {
          const missingWord = entry.words[entry.words.length - 1];
          const prefix = entry.words.slice(0, -1).join(' ');
          const distractors = allEndings
            .filter((w) => w !== missingWord)
            .sort(() => Math.random() - 0.5)
            .slice(0, 3);
          const options = [missingWord, ...distractors].sort(() => Math.random() - 0.5);
          return {
            id: entry.id,
            surahLabel: entry.surahLabel,
            prefix,
            missingWord,
            options,
            correctIndex: options.indexOf(missingWord),
            fullText: entry.fullText,
          };
        });
        setAyahQuestions(built);
      } catch {
        setGameError('تعذر تحميل ملف القرآن الموثق (Tanzil v1.1) للعبة أكمل الآية.');
      } finally {
        setLoadingGame(false);
      }
      return;
    }

    // Standard MCQ variants
    setMcqQuestions(buildGameQuestions(game.id as KidsGameId, ageGroup, limitCount));
  };

  const finishAndRecord = (finalScore: number, total: number, bonusCap?: number) => {
    if (!activeGame) return;
    setFinished(true);
    const reward = Math.max(
      6,
      Math.round(((bonusCap ?? activeGame.pointsReward) * Math.max(1, finalScore)) / Math.max(1, total)),
    );
    onRecordQuiz(
      {
        topicId: `game-${activeGame.id}`,
        topicTitle: activeGame.title,
        category: 'الألعاب التعليمية',
        score: finalScore,
        total,
      },
      reward,
    );
  };

  const moveOrderItem = (index: number, delta: -1 | 1) => {
    if (orderChecked) return;
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= orderCurrent.length) return;
    const copy = [...orderCurrent];
    [copy[index], copy[nextIdx]] = [copy[nextIdx], copy[index]];
    setOrderCurrent(copy);
  };

  const checkOrder = () => {
    const correctPositions = orderCurrent.filter((item, i) => item.id === orderTarget[i]?.id).length;
    setOrderChecked(true);
    setScore(correctPositions);
    if (activeGame) {
      onRecordQuiz(
        {
          topicId: `game-${activeGame.id}`,
          topicTitle: activeGame.title,
          category: 'الألعاب التعليمية',
          score: correctPositions,
          total: orderTarget.length,
        },
        Math.max(8, Math.round((activeGame.pointsReward * correctPositions) / orderTarget.length)),
      );
    }
  };

  const handleSelectAnswerInMatch = (answerPairId: string) => {
    if (!selectedQId || matchedIds.includes(answerPairId)) return;
    if (selectedQId === answerPairId) {
      const nextMatched = [...matchedIds, answerPairId];
      setMatchedIds(nextMatched);
      setSelectedQId(null);
      if (nextMatched.length === matchPairs.length) {
        const computedScore = Math.max(1, matchPairs.length - Math.min(matchPairs.length - 1, matchMistakes));
        setScore(computedScore);
        finishAndRecord(computedScore, matchPairs.length);
      }
    } else {
      setMatchMistakes((prev) => prev + 1);
      setSelectedQId(null);
    }
  };

  if (!activeGame) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-[#E5E2DA] bg-white p-5 dark:border-[#28332F] dark:bg-[#18201D]">
          <h2 className="font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
            الألعاب والاختبارات التفاعلية (١٠ ألعاب)
          </h2>
          <p className="mt-2 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
            ألعاب هادئة وممتعة تساعدك على المراجعة وتثبيت المعلومات دون ضغط أو مؤقتات مخيفة. عدد الأسئلة يتكيف
            تلقائيًا مع فئتك العمرية المختارة ({getAgeQuizLimit(ageGroup)} أسئلة).
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {KIDS_GAMES_LIST.map((game) => (
            <button
              key={game.id}
              type="button"
              onClick={() => void launchGame(game)}
              className="flex flex-col items-start justify-between rounded-xl border border-[#E5E2DA] bg-white p-5 text-right cursor-pointer transition-colors hover:border-[#1B5E4A] hover:bg-[#FAFBF9] dark:border-[#28332F] dark:bg-[#18201D] dark:hover:border-[#4DA88A] dark:hover:bg-[#1C2622]"
            >
              <div>
                <div className="flex w-full items-center justify-between gap-2 text-xs text-[#7D602B] dark:text-[#DEC388]">
                  <span>{game.categoryLabel}</span>
                  <span className="tabular-nums">+{game.pointsReward} نقطة</span>
                </div>
                <h3 className="mt-2.5 flex items-center gap-2 text-base font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
                  <Gamepad2 className="h-4 w-4 shrink-0 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
                  <span>{game.title}</span>
                </h3>
                <p className="mt-2 text-xs leading-6 text-[#4C5550] dark:text-[#A3B0A9]">{game.description}</p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#1B5E4A] dark:text-[#4DA88A]">
                <span>ابدأ اللعب</span>
                <ArrowRight className="h-3.5 w-3.5 rotate-180" aria-hidden="true" />
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#E5E2DA] bg-white p-5 sm:p-6 dark:border-[#28332F] dark:bg-[#18201D]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE7DF] pb-4 dark:border-[#25302C]">
        <div>
          <p className="text-xs text-[#7D602B] dark:text-[#DEC388]">{activeGame.categoryLabel}</p>
          <h2 className="text-xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">{activeGame.title}</h2>
        </div>
        <button
          type="button"
          onClick={() => setActiveGame(null)}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4CFC3] px-3.5 text-xs font-medium text-[#3E4742] cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:text-[#C5CFC9]"
        >
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span>العودة لقائمة الألعاب</span>
        </button>
      </div>

      {loadingGame && <p className="py-10 text-center text-sm text-[#5A635E]">جارٍ تجهيز الأسئلة من المصدر الموثق...</p>}
      {gameError && <p className="py-8 text-center text-sm text-[#8C6D2F] dark:text-[#DEC388]">{gameError}</p>}

      {!loadingGame && !gameError && finished && (
        <div className="py-8 text-center">
          <Sparkles className="mx-auto h-10 w-10 text-[#9C7A3C] dark:text-[#DEC388]" aria-hidden="true" />
          <h3 className="mt-3 font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
            عمل رائع! أتممت اللعبة بنجاح
          </h3>
          <p className="mt-2 text-sm text-[#4C5550] dark:text-[#A3B0A9]">
            نتيجتك: <strong className="tabular-nums">{score}</strong>
            {activeGame.id === 'true-false' && ` من ${tfItems.length}`}
            {activeGame.id === 'complete-ayah' && ` من ${ayahQuestions.length}`}
            {activeGame.id === 'match-qa' && ` من ${matchPairs.length} (محاولات غير مطابقة: ${matchMistakes})`}
            {['mcq', 'prophets-quiz', 'seerah-quiz', 'choose-manner', 'islamic-challenge'].includes(activeGame.id) &&
              ` من ${mcqQuestions.length}`}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => void launchGame(activeGame)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#1B5E4A] px-5 text-sm font-medium text-white cursor-pointer dark:bg-[#2F7D63]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>العب مرة أخرى</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveGame(null)}
              className="inline-flex min-h-[40px] items-center rounded-lg border border-[#D4CFC3] px-5 text-sm font-medium text-[#3E4742] cursor-pointer dark:border-[#2E3B36] dark:text-[#C5CFC9]"
            >
              اختيار لعبة أخرى
            </button>
          </div>
        </div>
      )}

      {/* 1. True / False game */}
      {!loadingGame && !gameError && !finished && activeGame.id === 'true-false' && tfItems[idx] && (
        <div className="pt-5">
          <p className="text-xs text-[#5A635E] tabular-nums dark:text-[#9BA8A1]">
            العبارة {idx + 1} من {tfItems.length}
          </p>
          <h3 className="mt-3 text-lg font-semibold leading-8 text-[#1E2421] dark:text-[#EDF1EE]">
            {tfItems[idx].statement}
          </h3>
          <div className="mt-5 grid grid-cols-2 gap-3">
            {[true, false].map((val) => {
              const isCorrect = val === tfItems[idx].answer;
              let cls =
                'border-[#D4CFC3] bg-[#F7F6F2] text-[#1E2421] hover:border-[#1B5E4A] dark:border-[#2E3B36] dark:bg-[#131917] dark:text-[#EDF1EE]';
              if (tfPicked !== null) {
                if (isCorrect) cls = 'border-[#1B5E4A] bg-[#EAF4EF] text-[#144838] dark:border-[#4DA88A] dark:bg-[#172B24] dark:text-[#A7DEC9]';
                else if (tfPicked === val) cls = 'border-[#9C7A3C] bg-[#FAF3E6] text-[#705320] dark:border-[#C7A667] dark:bg-[#282013] dark:text-[#E7CE98]';
              }
              return (
                <button
                  key={String(val)}
                  type="button"
                  disabled={tfPicked !== null}
                  onClick={() => {
                    setTfPicked(val);
                    if (val === tfItems[idx].answer) setScore((s) => s + 1);
                  }}
                  className={`min-h-[54px] rounded-xl border text-base font-semibold cursor-pointer disabled:cursor-default ${cls}`}
                >
                  {val ? 'صح' : 'خطأ'}
                </button>
              );
            })}
          </div>
          {tfPicked !== null && (
            <div className="mt-4 rounded-xl border border-[#DFD9CB] bg-[#FAF8F3] p-4 dark:border-[#2C3A34] dark:bg-[#141D19]">
              <p className="text-sm font-semibold text-[#1B5E4A] dark:text-[#4DA88A]">
                {tfPicked === tfItems[idx].answer ? 'أحسنت!' : 'نتعلم الصواب معًا:'}
              </p>
              <p className="mt-1 text-xs leading-6 text-[#4C5550] dark:text-[#A3B0A9]">{tfItems[idx].explanation}</p>
              <button
                type="button"
                onClick={() => {
                  if (idx + 1 < tfItems.length) {
                    setIdx((i) => i + 1);
                    setTfPicked(null);
                  } else {
                    finishAndRecord(score, tfItems.length);
                  }
                }}
                className="mt-3 min-h-[38px] rounded-lg bg-[#1B5E4A] px-4 text-xs font-medium text-white cursor-pointer dark:bg-[#2F7D63]"
              >
                {idx + 1 < tfItems.length ? 'العبارة التالية' : 'عرض النتيجة'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* 2. Complete the Ayah (Verified Tanzil v1.1) */}
      {!loadingGame && !gameError && !finished && activeGame.id === 'complete-ayah' && ayahQuestions[idx] && (
        <div className="pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5A635E] dark:text-[#9BA8A1]">
            <span>{ayahQuestions[idx].surahLabel} · نص موثق (Tanzil v1.1)</span>
            <span className="tabular-nums">
              آية {idx + 1} من {ayahQuestions.length}
            </span>
          </div>
          <div
            dir="rtl"
            className="mt-4 rounded-xl border border-[#DFD9CB] bg-[#FAF8F3] p-5 text-center font-quran text-2xl sm:text-3xl leading-[2.2] text-[#1E2421] dark:border-[#2C3A34] dark:bg-[#141D19] dark:text-[#EDF1EE]"
          >
            {ayahQuestions[idx].prefix}{' '}
            <span className="inline-block min-w-[90px] border-b-2 border-dashed border-[#9C7A3C] px-2 text-[#1B5E4A] dark:text-[#4DA88A]">
              {picked !== null ? ayahQuestions[idx].missingWord : '......'}
            </span>
          </div>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {ayahQuestions[idx].options.map((opt, optIdx) => {
              const isCorrect = optIdx === ayahQuestions[idx].correctIndex;
              let cls =
                'border-[#E5E2DA] bg-[#F7F6F2] text-[#1E2421] hover:border-[#1B5E4A] dark:border-[#28332F] dark:bg-[#131917] dark:text-[#EDF1EE]';
              if (picked !== null) {
                if (isCorrect) cls = 'border-[#1B5E4A] bg-[#EAF4EF] text-[#144838] dark:border-[#4DA88A] dark:bg-[#172B24] dark:text-[#A7DEC9]';
                else if (picked === optIdx) cls = 'border-[#9C7A3C] bg-[#FAF3E6] text-[#705320] dark:border-[#C7A667] dark:bg-[#282013] dark:text-[#E7CE98]';
              }
              return (
                <button
                  key={`${ayahQuestions[idx].id}-${optIdx}`}
                  type="button"
                  disabled={picked !== null}
                  onClick={() => {
                    setPicked(optIdx);
                    if (isCorrect) setScore((s) => s + 1);
                  }}
                  className={`min-h-[50px] rounded-xl border px-4 py-2 font-quran text-2xl cursor-pointer disabled:cursor-default ${cls}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {picked !== null && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DFD9CB] bg-[#FAF8F3] p-4 dark:border-[#2C3A34] dark:bg-[#141D19]">
              <p className="text-xs leading-6 text-[#4C5550] dark:text-[#A3B0A9]">
                الآية كاملة: <span className="font-quran text-lg text-[#1E2421] dark:text-[#EDF1EE]">{ayahQuestions[idx].fullText}</span>
              </p>
              <button
                type="button"
                onClick={() => {
                  if (idx + 1 < ayahQuestions.length) {
                    setIdx((i) => i + 1);
                    setPicked(null);
                  } else {
                    finishAndRecord(score, ayahQuestions.length);
                  }
                }}
                className="min-h-[38px] rounded-lg bg-[#1B5E4A] px-4 text-xs font-medium text-white cursor-pointer dark:bg-[#2F7D63]"
              >
                {idx + 1 < ayahQuestions.length ? 'الآية التالية' : 'عرض النتيجة'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* 3. Order Wudu / Salah steps */}
      {!loadingGame &&
        !gameError &&
        (activeGame.id === 'order-wudu' || activeGame.id === 'order-salah') && (
          <div className="pt-5 space-y-4">
            <p className="text-sm text-[#4C5550] dark:text-[#A3B0A9]">
              استخدم السهمين لتقديم الخطوة أو تأخيرها حتى تصبح الخطوات بالترتيب الصحيح من الأعلى إلى الأسفل.
            </p>
            <div className="space-y-2.5">
              {orderCurrent.map((item, i) => {
                const isRightPos = orderChecked && item.id === orderTarget[i]?.id;
                return (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                      !orderChecked
                        ? 'border-[#E5E2DA] bg-[#F7F6F2] dark:border-[#28332F] dark:bg-[#131917]'
                        : isRightPos
                          ? 'border-[#1B5E4A] bg-[#EAF4EF] dark:border-[#4DA88A] dark:bg-[#172B24]'
                          : 'border-[#9C7A3C] bg-[#FAF3E6] dark:border-[#C7A667] dark:bg-[#282013]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-xs font-bold text-[#1B5E4A] tabular-nums dark:bg-[#18201D] dark:text-[#4DA88A]">
                        {i + 1}
                      </span>
                      <div>
                        <p className="text-sm font-medium text-[#1E2421] dark:text-[#EDF1EE]">{item.title}</p>
                        {orderChecked && !isRightPos && (
                          <p className="text-[11px] text-[#7D602B] dark:text-[#DEC388]">
                            ترتيبها الصحيح هو رقم {item.order}
                          </p>
                        )}
                      </div>
                    </div>
                    {!orderChecked && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveOrderItem(i, -1)}
                          disabled={i === 0}
                          aria-label="تحريك للأعلى"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D4CFC3] bg-white cursor-pointer disabled:opacity-40 dark:border-[#2E3B36] dark:bg-[#18201D]"
                        >
                          <ArrowUp className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveOrderItem(i, 1)}
                          disabled={i === orderCurrent.length - 1}
                          aria-label="تحريك للأسفل"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D4CFC3] bg-white cursor-pointer disabled:opacity-40 dark:border-[#2E3B36] dark:bg-[#18201D]"
                        >
                          <ArrowDown className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {!orderChecked ? (
              <button
                type="button"
                onClick={checkOrder}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#1B5E4A] px-5 text-sm font-medium text-white cursor-pointer dark:bg-[#2F7D63]"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>تحقق من الترتيب</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DFD9CB] bg-[#FAF8F3] p-4 dark:border-[#2C3A34] dark:bg-[#141D19]">
                <p className="text-sm font-semibold text-[#1B5E4A] dark:text-[#4DA88A]">
                  أحسنت! وضعت {score} من {orderTarget.length} خطوات في مكانها الصحيح.
                </p>
                <button
                  type="button"
                  onClick={() => void launchGame(activeGame)}
                  className="min-h-[38px] rounded-lg bg-[#1B5E4A] px-4 text-xs font-medium text-white cursor-pointer dark:bg-[#2F7D63]"
                >
                  إعادة الترتيب
                </button>
              </div>
            )}
          </div>
        )}

      {/* 4. Match Q & A */}
      {!loadingGame && !gameError && !finished && activeGame.id === 'match-qa' && (
        <div className="pt-5 space-y-4">
          <p className="text-sm text-[#4C5550] dark:text-[#A3B0A9]">
            اختر سؤالًا من العمود الأول، ثم اختر إجابته الصحيحة من العمود الثاني. تم التوصيل:{' '}
            <strong className="tabular-nums">
              {matchedIds.length}/{matchPairs.length}
            </strong>
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[#5A635E] dark:text-[#9BA8A1]">الأسئلة</p>
              {matchPairs.map((pair) => {
                const isDone = matchedIds.includes(pair.id);
                const isSelected = selectedQId === pair.id;
                return (
                  <button
                    key={pair.id}
                    type="button"
                    disabled={isDone}
                    onClick={() => setSelectedQId(pair.id)}
                    className={`w-full min-h-[48px] rounded-xl border px-4 py-3 text-right text-sm font-medium transition-colors cursor-pointer disabled:cursor-default ${
                      isDone
                        ? 'border-[#1B5E4A]/40 bg-[#EAF4EF] text-[#144838] dark:border-[#4DA88A]/40 dark:bg-[#172B24] dark:text-[#A7DEC9]'
                        : isSelected
                          ? 'border-[#1B5E4A] bg-[#EEF4F1] text-[#1B5E4A] dark:border-[#4DA88A] dark:bg-[#1E2E28] dark:text-[#4DA88A]'
                          : 'border-[#E5E2DA] bg-[#F7F6F2] text-[#1E2421] dark:border-[#28332F] dark:bg-[#131917] dark:text-[#EDF1EE]'
                    }`}
                  >
                    {pair.question}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[#5A635E] dark:text-[#9BA8A1]">الإجابات</p>
              {matchAnswers.map((ans) => {
                const isDone = matchedIds.includes(ans.id);
                return (
                  <button
                    key={`ans-${ans.id}`}
                    type="button"
                    disabled={isDone || !selectedQId}
                    onClick={() => handleSelectAnswerInMatch(ans.id)}
                    className={`w-full min-h-[48px] rounded-xl border px-4 py-3 text-right text-sm font-medium transition-colors cursor-pointer disabled:cursor-default ${
                      isDone
                        ? 'border-[#1B5E4A]/40 bg-[#EAF4EF] text-[#144838] dark:border-[#4DA88A]/40 dark:bg-[#172B24] dark:text-[#A7DEC9]'
                        : selectedQId
                          ? 'border-[#D4CFC3] bg-white text-[#1E2421] hover:border-[#9C7A3C] dark:border-[#2E3B36] dark:bg-[#18201D] dark:text-[#EDF1EE]'
                          : 'border-[#E5E2DA] bg-[#F7F6F2]/70 text-[#6B746F] dark:border-[#28332F] dark:bg-[#131917]/70 dark:text-[#8A9890]'
                    }`}
                  >
                    {ans.answer}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 5. Standard MCQ variants */}
      {!loadingGame &&
        !gameError &&
        !finished &&
        ['mcq', 'prophets-quiz', 'seerah-quiz', 'choose-manner', 'islamic-challenge'].includes(activeGame.id) &&
        mcqQuestions[idx] && (
          <div className="pt-5">
            <p className="text-xs text-[#5A635E] tabular-nums dark:text-[#9BA8A1]">
              سؤال {idx + 1} من {mcqQuestions.length}
            </p>
            <h3 className="mt-3 text-lg font-semibold leading-8 text-[#1E2421] dark:text-[#EDF1EE]">
              {mcqQuestions[idx].question}
            </h3>
            <div className="mt-4 grid gap-2.5">
              {mcqQuestions[idx].options.map((opt, optIdx) => {
                const isCorrect = optIdx === mcqQuestions[idx].correctIndex;
                let cls =
                  'border-[#E5E2DA] bg-[#F7F6F2] text-[#1E2421] hover:border-[#1B5E4A] dark:border-[#28332F] dark:bg-[#131917] dark:text-[#EDF1EE]';
                if (picked !== null) {
                  if (isCorrect) cls = 'border-[#1B5E4A] bg-[#EAF4EF] text-[#144838] dark:border-[#4DA88A] dark:bg-[#172B24] dark:text-[#A7DEC9]';
                  else if (picked === optIdx) cls = 'border-[#9C7A3C] bg-[#FAF3E6] text-[#705320] dark:border-[#C7A667] dark:bg-[#282013] dark:text-[#E7CE98]';
                }
                return (
                  <button
                    key={`${mcqQuestions[idx].id}-${optIdx}`}
                    type="button"
                    disabled={picked !== null}
                    onClick={() => {
                      setPicked(optIdx);
                      if (isCorrect) setScore((s) => s + 1);
                    }}
                    className={`min-h-[46px] rounded-xl border px-4 py-3 text-right text-sm font-medium cursor-pointer disabled:cursor-default ${cls}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {picked !== null && (
              <div className="mt-4 rounded-xl border border-[#DFD9CB] bg-[#FAF8F3] p-4 dark:border-[#2C3A34] dark:bg-[#141D19]">
                <p className="text-sm font-semibold text-[#1B5E4A] dark:text-[#4DA88A]">
                  {picked === mcqQuestions[idx].correctIndex ? 'أحسنت! إجابة صحيحة.' : 'محاولة طيبة! إليك الإجابة الصحيحة:'}
                </p>
                <p className="mt-1 text-xs leading-6 text-[#4C5550] dark:text-[#A3B0A9]">{mcqQuestions[idx].explanation}</p>
                <button
                  type="button"
                  onClick={() => {
                    if (idx + 1 < mcqQuestions.length) {
                      setIdx((i) => i + 1);
                      setPicked(null);
                    } else {
                      finishAndRecord(score, mcqQuestions.length);
                    }
                  }}
                  className="mt-3 min-h-[38px] rounded-lg bg-[#1B5E4A] px-4 text-xs font-medium text-white cursor-pointer dark:bg-[#2F7D63]"
                >
                  {idx + 1 < mcqQuestions.length ? 'السؤال التالي' : 'عرض النتيجة'}
                </button>
              </div>
            )}
          </div>
        )}
    </div>
  );
}
