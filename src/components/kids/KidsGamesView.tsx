import { ArrowDown, ArrowRight, ArrowUp, CheckCircle2, Gamepad2, Lock, RotateCcw, Shield, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { AQIDAH_LESSONS, SALAH_STEPS, WORSHIP_PRACTICAL_QUIZ, WUDU_STEPS } from '../../data/kidsAqidahAndWorship';
import {
  buildGameQuestions,
  COMPLETE_AYAH_REFS,
  getGameAvailability,
  getMatchPairsRound,
  getSalahOrderSteps,
  getTrueFalseRound,
  getWuduOrderSteps,
  KIDS_GAMES_LIST,
  MATCH_QA_BANK,
  shuffleDifferentOrder,
  TRUE_FALSE_BANK,
  type KidsGameDefinition,
  type KidsGameId,
  type MatchPair,
  type TrueFalseItem,
} from '../../data/kidsGamesData';
import { MANNERS_LESSONS } from '../../data/kidsMannersAndAdhkar';
import { KIDS_SEERAH_STAGES, PROPHETS_STORIES } from '../../data/kidsProphetsAndSeerah';
import type { ContentReviewDecision } from '../../lib/content-governance';
import { getAgeQuizLimit } from '../../lib/kids-progress';
import { loadVerifiedQuran } from '../../lib/quran-loader';
import type { KidsAgeGroup, KidsQuizAttemptRecord, KidsQuizQuestion } from '../../types/kids';

interface KidsGamesViewProps {
  ageGroup: KidsAgeGroup;
  reviewDecisions: Record<string, ContentReviewDecision>;
  reviewsLoaded: boolean;
  adminPreview?: boolean;
  onRequestAdminPreview?: () => void;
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

export function KidsGamesView({
  ageGroup,
  reviewDecisions,
  reviewsLoaded,
  adminPreview = false,
  onRequestAdminPreview,
  onRecordQuiz,
}: KidsGamesViewProps) {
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

  /** Admin-only preview helper (strictly unreachable unless isAdmin && adminPreview is true). */
  const buildAdminPreviewQuestions = (gameId: KidsGameId, limitCount: number): KidsQuizQuestion[] => {
    const aqidahPool = AQIDAH_LESSONS.flatMap((l) => l.quiz);
    const mannersPool = MANNERS_LESSONS.flatMap((l) => l.quiz);
    const prophetsPool = PROPHETS_STORIES.flatMap((p) => p.quiz);
    const seerahPool = KIDS_SEERAH_STAGES.flatMap((s) => s.quiz);
    let pool: KidsQuizQuestion[] = [];
    if (gameId === 'mcq') pool = [...aqidahPool, ...WORSHIP_PRACTICAL_QUIZ, ...mannersPool];
    else if (gameId === 'prophets-quiz') pool = prophetsPool;
    else if (gameId === 'seerah-quiz') pool = seerahPool;
    else if (gameId === 'choose-manner') pool = mannersPool;
    else if (gameId === 'islamic-challenge') {
      pool = [...aqidahPool, ...WORSHIP_PRACTICAL_QUIZ, ...prophetsPool, ...seerahPool, ...mannersPool];
    }
    return [...pool].sort(() => Math.random() - 0.5).slice(0, Math.min(limitCount, pool.length));
  };

  const launchGame = async (game: KidsGameDefinition) => {
    const availability = getGameAvailability(game, reviewDecisions);
    if (!adminPreview && !availability.playable) {
      resetCommonState();
      setActiveGame(game);
      setGameError(availability.reasonAr ?? 'هذه اللعبة محمية وقيد المراجعة البشرية حاليًا.');
      return;
    }

    resetCommonState();
    setActiveGame(game);
    const limitCount = getAgeQuizLimit(ageGroup);

    if (game.id === 'true-false') {
      const round = adminPreview
        ? [...TRUE_FALSE_BANK].sort(() => Math.random() - 0.5).slice(0, Math.min(limitCount, TRUE_FALSE_BANK.length))
        : getTrueFalseRound(limitCount, reviewDecisions);
      if (round.length === 0) {
        setGameError('لا توجد عبارات معتمدة بشريًا بعد.');
        return;
      }
      setTfItems(round);
      return;
    }

    if (game.id === 'order-wudu') {
      const target = adminPreview
        ? WUDU_STEPS.map((s) => ({ id: s.id, order: s.order, title: s.title }))
        : getWuduOrderSteps(reviewDecisions);
      if (!adminPreview && target.length !== WUDU_STEPS.length) {
        setGameError('مغلقة لحين الاعتماد البشري الكامل لجميع خطوات الوضوء.');
        return;
      }
      setOrderTarget(target);
      setOrderCurrent(shuffleDifferentOrder(target));
      return;
    }

    if (game.id === 'order-salah') {
      const target = adminPreview
        ? SALAH_STEPS.map((s) => ({ id: s.id, order: s.order, title: s.title }))
        : getSalahOrderSteps(reviewDecisions);
      if (!adminPreview && target.length !== SALAH_STEPS.length) {
        setGameError('مغلقة لحين الاعتماد البشري الكامل لجميع خطوات الصلاة.');
        return;
      }
      setOrderTarget(target);
      setOrderCurrent(shuffleDifferentOrder(target));
      return;
    }

    if (game.id === 'match-qa') {
      const count = ageGroup === '4-6' ? 4 : ageGroup === '7-9' ? 5 : 6;
      const pairs = adminPreview
        ? [...MATCH_QA_BANK].sort(() => Math.random() - 0.5).slice(0, Math.min(count, MATCH_QA_BANK.length))
        : getMatchPairsRound(ageGroup, reviewDecisions);
      if (pairs.length < 2) {
        setGameError('يلزم اعتماد زوجين على الأقل بشريًا لبدء لعبة المطابقة.');
        return;
      }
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

    // Standard MCQ variants (fail-closed unless explicit adminPreview)
    const questions = adminPreview
      ? buildAdminPreviewQuestions(game.id, limitCount)
      : buildGameQuestions(game.id, ageGroup, limitCount, reviewDecisions);
    if (questions.length === 0) {
      setGameError('لا توجد أسئلة معتمدة بشريًا لهذه اللعبة بعد.');
      return;
    }
    setMcqQuestions(questions);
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
    const verifiedQuranGames = KIDS_GAMES_LIST.filter((g) => g.governanceMode === 'verified_quran');
    const governedReligiousGames = KIDS_GAMES_LIST.filter((g) => g.governanceMode === 'human_review_required');
    const playableReligiousCount = governedReligiousGames.filter(
      (g) => adminPreview || getGameAvailability(g, reviewDecisions).playable,
    ).length;

    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
          <h2 className="font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
            الألعاب والاختبارات التفاعلية ({KIDS_GAMES_LIST.length} ألعاب)
          </h2>
          <p className="mt-2 text-sm leading-7 text-[#3E5168] dark:text-[#B8C7DB]">
            جميع الألعاب العشر الحالية مرتبطة بمحتوى قرآني أو تعليمي ديني (لا توجد ألعاب ترفيهية صرفة منفصلة حاليًا).
            تُفصل لعبة القرآن الموثق (Tanzil v1.1) عن الألعاب التي تتضمن نصوصًا وأسئلة مؤلَّفة خاضعة للمراجعة البشرية.
            عدد الأسئلة يتكيف تلقائيًا مع فئتك العمرية ({getAgeQuizLimit(ageGroup)} أسئلة).
          </p>
        </div>

        {/* Section 1: Verified Quran Games */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
              ألعاب القرآن الموثق (Tanzil v1.1)
            </h3>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {verifiedQuranGames.map((game) => (
              <button
                key={game.id}
                type="button"
                onClick={() => void launchGame(game)}
                className="flex flex-col items-start justify-between rounded-xl border border-[#12694D]/35 bg-white p-5 text-right cursor-pointer transition-colors hover:border-[#12694D] hover:bg-[#FAFBF9] dark:border-[#5CC4A0]/40 dark:bg-[#0E1C31] dark:hover:border-[#5CC4A0] dark:hover:bg-[#1C2622]"
              >
                <div>
                  <div className="flex w-full items-center justify-between gap-2 text-xs text-[#12694D] dark:text-[#5CC4A0]">
                    <span>نص قرآني حرفي موثق</span>
                    <span className="tabular-nums">+{game.pointsReward} نقطة</span>
                  </div>
                  <h4 className="mt-2.5 flex items-center gap-2 text-base font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
                    <Gamepad2 className="h-4 w-4 shrink-0 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
                    <span>{game.title}</span>
                  </h4>
                  <p className="mt-2 text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">{game.description}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#12694D] dark:text-[#5CC4A0]">
                  <span>ابدأ اللعب</span>
                  <ArrowRight className="h-3.5 w-3.5 rotate-180" aria-hidden="true" />
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Section 2: Religious Educational Games gated by Human Review */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#9A6E1B] dark:text-[#E9CD8C]" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
                الألعاب التعليمية الخاضعة للمراجعة البشرية ({playableReligiousCount}/{governedReligiousGames.length} متاحة)
              </h3>
            </div>
            {onRequestAdminPreview && playableReligiousCount < governedReligiousGames.length && (
              <button
                type="button"
                onClick={onRequestAdminPreview}
                className="min-h-[34px] rounded-lg border border-[#9A6E1B] px-3 text-xs font-medium text-[#705320] cursor-pointer dark:text-[#E7CE98]"
              >
                معاينة العناصر قيد المراجعة (للمسؤول فقط)
              </button>
            )}
          </div>

          {!reviewsLoaded && (
            <p className="text-xs text-[#5A6E85] dark:text-[#8398B5]">جاري التحقق من حالات الاعتماد البشري...</p>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {governedReligiousGames.map((game) => {
              const availability = getGameAvailability(game, reviewDecisions);
              const canPlay = adminPreview || availability.playable;
              if (!canPlay) {
                return (
                  <div
                    key={game.id}
                    aria-disabled="true"
                    className="flex flex-col items-start justify-between rounded-xl border border-[#D9CFC0] bg-[#FAF7F2] p-5 text-right opacity-90 dark:border-[#3D3628] dark:bg-[#1E1C17]"
                  >
                    <div>
                      <div className="flex w-full items-center justify-between gap-2 text-xs text-[#7A5411] dark:text-[#E9CD8C]">
                        <span>{game.categoryLabel}</span>
                        <span className="inline-flex items-center gap-1">
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>قيد المراجعة</span>
                        </span>
                      </div>
                      <h4 className="mt-2.5 flex items-center gap-2 text-base font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
                        <Gamepad2 className="h-4 w-4 shrink-0 text-[#9A6E1B] dark:text-[#E9CD8C]" aria-hidden="true" />
                        <span>{game.title}</span>
                      </h4>
                      <p className="mt-2 text-xs leading-6 text-[#5A5346] dark:text-[#B3C2D6]">
                        {availability.reasonAr ?? 'محمية لحين المراجعة والاعتماد البشري.'}
                      </p>
                    </div>
                    <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#7A5411] dark:text-[#E9CD8C]">
                      <span>محفوظة — بانتظار الاعتماد البشري</span>
                    </span>
                  </div>
                );
              }

              return (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => void launchGame(game)}
                  className="flex flex-col items-start justify-between rounded-xl border border-[#DCE3EE] bg-white p-5 text-right cursor-pointer transition-colors hover:border-[#12694D] hover:bg-[#FAFBF9] dark:border-[#1F3350] dark:bg-[#0E1C31] dark:hover:border-[#5CC4A0] dark:hover:bg-[#1C2622]"
                >
                  <div>
                    <div className="flex w-full items-center justify-between gap-2 text-xs text-[#7A5411] dark:text-[#E9CD8C]">
                      <span>{game.categoryLabel}</span>
                      <span className="tabular-nums">+{game.pointsReward} نقطة</span>
                    </div>
                    <h4 className="mt-2.5 flex items-center gap-2 text-base font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
                      <Gamepad2 className="h-4 w-4 shrink-0 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
                      <span>{game.title}</span>
                    </h4>
                    <p className="mt-2 text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">{game.description}</p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#12694D] dark:text-[#5CC4A0]">
                    <span>{adminPreview && !availability.playable ? 'معاينة المسؤول' : 'ابدأ اللعب'}</span>
                    <ArrowRight className="h-3.5 w-3.5 rotate-180" aria-hidden="true" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#DCE3EE] bg-white p-5 sm:p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4EAF3] pb-4 dark:border-[#182942]">
        <div>
          <p className="text-xs text-[#7A5411] dark:text-[#E9CD8C]">{activeGame.categoryLabel}</p>
          <h2 className="text-xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">{activeGame.title}</h2>
        </div>
        <button
          type="button"
          onClick={() => setActiveGame(null)}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C5D0E0] px-3.5 text-xs font-medium text-[#2B3F56] cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:text-[#C5D3E4]"
        >
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span>العودة لقائمة الألعاب</span>
        </button>
      </div>

      {loadingGame && <p className="py-10 text-center text-sm text-[#52667D]">جارٍ تجهيز الأسئلة من المصدر الموثق...</p>}
      {gameError && <p className="py-8 text-center text-sm text-[#8C6D2F] dark:text-[#E9CD8C]">{gameError}</p>}

      {!loadingGame && !gameError && finished && (
        <div className="py-8 text-center">
          <Sparkles className="mx-auto h-10 w-10 text-[#9A6E1B] dark:text-[#E9CD8C]" aria-hidden="true" />
          <h3 className="mt-3 font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
            عمل رائع! أتممت اللعبة بنجاح
          </h3>
          <p className="mt-2 text-sm text-[#3E5168] dark:text-[#B8C7DB]">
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
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#12694D] px-5 text-sm font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>العب مرة أخرى</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveGame(null)}
              className="inline-flex min-h-[40px] items-center rounded-lg border border-[#C5D0E0] px-5 text-sm font-medium text-[#2B3F56] cursor-pointer dark:border-[#2B4469] dark:text-[#C5D3E4]"
            >
              اختيار لعبة أخرى
            </button>
          </div>
        </div>
      )}

      {/* 1. True / False game */}
      {!loadingGame && !gameError && !finished && activeGame.id === 'true-false' && tfItems[idx] && (
        <div className="pt-5">
          <p className="text-xs text-[#52667D] tabular-nums dark:text-[#94A9C4]">
            العبارة {idx + 1} من {tfItems.length}
          </p>
          <h3 className="mt-3 text-lg font-semibold leading-8 text-[#0D1B2E] dark:text-[#F1F5FA]">
            {tfItems[idx].statement}
          </h3>
          <div className="mt-5 grid grid-cols-2 gap-3">
            {[true, false].map((val) => {
              const isCorrect = val === tfItems[idx].answer;
              let cls =
                'border-[#C5D0E0] bg-[#F5F7FB] text-[#0D1B2E] hover:border-[#12694D] dark:border-[#2B4469] dark:bg-[#0B1728] dark:text-[#F1F5FA]';
              if (tfPicked !== null) {
                if (isCorrect) cls = 'border-[#12694D] bg-[#EAF4EF] text-[#0D523C] dark:border-[#5CC4A0] dark:bg-[#172B24] dark:text-[#A7DEC9]';
                else if (tfPicked === val) cls = 'border-[#9A6E1B] bg-[#FAF3E6] text-[#705320] dark:border-[#C7A667] dark:bg-[#282013] dark:text-[#E7CE98]';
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
              <p className="text-sm font-semibold text-[#12694D] dark:text-[#5CC4A0]">
                {tfPicked === tfItems[idx].answer ? 'أحسنت!' : 'نتعلم الصواب معًا:'}
              </p>
              <p className="mt-1 text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">{tfItems[idx].explanation}</p>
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
                className="mt-3 min-h-[38px] rounded-lg bg-[#12694D] px-4 text-xs font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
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
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52667D] dark:text-[#94A9C4]">
            <span>{ayahQuestions[idx].surahLabel} · نص موثق (Tanzil v1.1)</span>
            <span className="tabular-nums">
              آية {idx + 1} من {ayahQuestions.length}
            </span>
          </div>
          <div
            dir="rtl"
            className="mt-4 rounded-xl border border-[#DFD9CB] bg-[#FAF8F3] p-5 text-center font-quran text-2xl sm:text-3xl leading-[2.2] text-[#0D1B2E] dark:border-[#2C3A34] dark:bg-[#141D19] dark:text-[#F1F5FA]"
          >
            {ayahQuestions[idx].prefix}{' '}
            <span className="inline-block min-w-[90px] border-b-2 border-dashed border-[#9A6E1B] px-2 text-[#12694D] dark:text-[#5CC4A0]">
              {picked !== null ? ayahQuestions[idx].missingWord : '......'}
            </span>
          </div>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {ayahQuestions[idx].options.map((opt, optIdx) => {
              const isCorrect = optIdx === ayahQuestions[idx].correctIndex;
              let cls =
                'border-[#DCE3EE] bg-[#F5F7FB] text-[#0D1B2E] hover:border-[#12694D] dark:border-[#1F3350] dark:bg-[#0B1728] dark:text-[#F1F5FA]';
              if (picked !== null) {
                if (isCorrect) cls = 'border-[#12694D] bg-[#EAF4EF] text-[#0D523C] dark:border-[#5CC4A0] dark:bg-[#172B24] dark:text-[#A7DEC9]';
                else if (picked === optIdx) cls = 'border-[#9A6E1B] bg-[#FAF3E6] text-[#705320] dark:border-[#C7A667] dark:bg-[#282013] dark:text-[#E7CE98]';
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
              <p className="text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">
                الآية كاملة: <span className="font-quran text-lg text-[#0D1B2E] dark:text-[#F1F5FA]">{ayahQuestions[idx].fullText}</span>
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
                className="min-h-[38px] rounded-lg bg-[#12694D] px-4 text-xs font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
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
        (activeGame.id === 'order-wudu' || activeGame.id === 'order-salah') &&
        orderCurrent.length > 0 && (
          <div className="pt-5 space-y-4">
            <p className="text-sm text-[#3E5168] dark:text-[#B8C7DB]">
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
                        ? 'border-[#DCE3EE] bg-[#F5F7FB] dark:border-[#1F3350] dark:bg-[#0B1728]'
                        : isRightPos
                          ? 'border-[#12694D] bg-[#EAF4EF] dark:border-[#5CC4A0] dark:bg-[#172B24]'
                          : 'border-[#9A6E1B] bg-[#FAF3E6] dark:border-[#C7A667] dark:bg-[#282013]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-xs font-bold text-[#12694D] tabular-nums dark:bg-[#0E1C31] dark:text-[#5CC4A0]">
                        {i + 1}
                      </span>
                      <div>
                        <p className="text-sm font-medium text-[#0D1B2E] dark:text-[#F1F5FA]">{item.title}</p>
                        {orderChecked && !isRightPos && (
                          <p className="text-[11px] text-[#7A5411] dark:text-[#E9CD8C]">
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
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#C5D0E0] bg-white cursor-pointer disabled:opacity-40 dark:border-[#2B4469] dark:bg-[#0E1C31]"
                        >
                          <ArrowUp className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveOrderItem(i, 1)}
                          disabled={i === orderCurrent.length - 1}
                          aria-label="تحريك للأسفل"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#C5D0E0] bg-white cursor-pointer disabled:opacity-40 dark:border-[#2B4469] dark:bg-[#0E1C31]"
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
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#12694D] px-5 text-sm font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>تحقق من الترتيب</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DFD9CB] bg-[#FAF8F3] p-4 dark:border-[#2C3A34] dark:bg-[#141D19]">
                <p className="text-sm font-semibold text-[#12694D] dark:text-[#5CC4A0]">
                  أحسنت! وضعت {score} من {orderTarget.length} خطوات في مكانها الصحيح.
                </p>
                <button
                  type="button"
                  onClick={() => void launchGame(activeGame)}
                  className="min-h-[38px] rounded-lg bg-[#12694D] px-4 text-xs font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
                >
                  إعادة الترتيب
                </button>
              </div>
            )}
          </div>
        )}

      {/* 4. Match Q & A */}
      {!loadingGame && !gameError && !finished && activeGame.id === 'match-qa' && matchPairs.length > 0 && (
        <div className="pt-5 space-y-4">
          <p className="text-sm text-[#3E5168] dark:text-[#B8C7DB]">
            اختر سؤالًا من العمود الأول، ثم اختر إجابته الصحيحة من العمود الثاني. تم التوصيل:{' '}
            <strong className="tabular-nums">
              {matchedIds.length}/{matchPairs.length}
            </strong>
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[#52667D] dark:text-[#94A9C4]">الأسئلة</p>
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
                        ? 'border-[#12694D]/40 bg-[#EAF4EF] text-[#0D523C] dark:border-[#5CC4A0]/40 dark:bg-[#172B24] dark:text-[#A7DEC9]'
                        : isSelected
                          ? 'border-[#12694D] bg-[#EAF1F8] text-[#12694D] dark:border-[#5CC4A0] dark:bg-[#1E2E28] dark:text-[#5CC4A0]'
                          : 'border-[#DCE3EE] bg-[#F5F7FB] text-[#0D1B2E] dark:border-[#1F3350] dark:bg-[#0B1728] dark:text-[#F1F5FA]'
                    }`}
                  >
                    {pair.question}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[#52667D] dark:text-[#94A9C4]">الإجابات</p>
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
                        ? 'border-[#12694D]/40 bg-[#EAF4EF] text-[#0D523C] dark:border-[#5CC4A0]/40 dark:bg-[#172B24] dark:text-[#A7DEC9]'
                        : selectedQId
                          ? 'border-[#C5D0E0] bg-white text-[#0D1B2E] hover:border-[#9A6E1B] dark:border-[#2B4469] dark:bg-[#0E1C31] dark:text-[#F1F5FA]'
                          : 'border-[#DCE3EE] bg-[#F5F7FB]/70 text-[#5A6E85] dark:border-[#1F3350] dark:bg-[#0B1728]/70 dark:text-[#8398B5]'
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
            <p className="text-xs text-[#52667D] tabular-nums dark:text-[#94A9C4]">
              سؤال {idx + 1} من {mcqQuestions.length}
            </p>
            <h3 className="mt-3 text-lg font-semibold leading-8 text-[#0D1B2E] dark:text-[#F1F5FA]">
              {mcqQuestions[idx].question}
            </h3>
            <div className="mt-4 grid gap-2.5">
              {mcqQuestions[idx].options.map((opt, optIdx) => {
                const isCorrect = optIdx === mcqQuestions[idx].correctIndex;
                let cls =
                  'border-[#DCE3EE] bg-[#F5F7FB] text-[#0D1B2E] hover:border-[#12694D] dark:border-[#1F3350] dark:bg-[#0B1728] dark:text-[#F1F5FA]';
                if (picked !== null) {
                  if (isCorrect) cls = 'border-[#12694D] bg-[#EAF4EF] text-[#0D523C] dark:border-[#5CC4A0] dark:bg-[#172B24] dark:text-[#A7DEC9]';
                  else if (picked === optIdx) cls = 'border-[#9A6E1B] bg-[#FAF3E6] text-[#705320] dark:border-[#C7A667] dark:bg-[#282013] dark:text-[#E7CE98]';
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
                <p className="text-sm font-semibold text-[#12694D] dark:text-[#5CC4A0]">
                  {picked === mcqQuestions[idx].correctIndex ? 'أحسنت! إجابة صحيحة.' : 'محاولة طيبة! إليك الإجابة الصحيحة:'}
                </p>
                <p className="mt-1 text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">{mcqQuestions[idx].explanation}</p>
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
                  className="mt-3 min-h-[38px] rounded-lg bg-[#12694D] px-4 text-xs font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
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
