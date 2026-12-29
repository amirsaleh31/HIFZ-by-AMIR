import { AQIDAH_LESSONS, SALAH_STEPS, WORSHIP_PRACTICAL_QUIZ, WUDU_STEPS } from './kidsAqidahAndWorship';
import { MANNERS_LESSONS } from './kidsMannersAndAdhkar';
import { KIDS_SEERAH_STAGES, PROPHETS_STORIES } from './kidsProphetsAndSeerah';
import { filterApprovedContent, type ContentReviewDecision } from '../lib/content-governance';
import type { KidsAgeGroup, KidsQuizQuestion, ReviewStatus } from '../types/kids';

export type KidsGameId =
  | 'mcq'
  | 'true-false'
  | 'complete-ayah'
  | 'order-wudu'
  | 'order-salah'
  | 'prophets-quiz'
  | 'seerah-quiz'
  | 'match-qa'
  | 'choose-manner'
  | 'islamic-challenge';

/**
 * Honest classification of all 10 existing kids games:
 * - 'verified_quran': verbatim verses loaded directly from SHA-256 verified Tanzil v1.1 (no authored unreviewed text)
 * - 'human_review_required': authored religious questions/steps/banks requiring human approval before display
 * Note: None of the 10 existing games is purely secular/recreational.
 */
export type KidsGameGovernanceMode = 'verified_quran' | 'human_review_required';

export interface KidsGameDefinition {
  id: KidsGameId;
  title: string;
  description: string;
  categoryLabel: string;
  pointsReward: number;
  governanceMode: KidsGameGovernanceMode;
}

export const KIDS_GAMES_LIST: KidsGameDefinition[] = [
  {
    id: 'mcq',
    title: 'اختر الإجابة الصحيحة',
    description: 'أسئلة متنوعة من العقيدة والعبادات والأخلاق تناسب عمرك.',
    categoryLabel: 'عام',
    pointsReward: 15,
    governanceMode: 'human_review_required',
  },
  {
    id: 'true-false',
    title: 'صح أم خطأ',
    description: 'اقرأ العبارة الهادئة وقرر هل هي صحيحة أم خاطئة مع شرح السبب.',
    categoryLabel: 'مراجعة سريعة',
    pointsReward: 12,
    governanceMode: 'human_review_required',
  },
  {
    id: 'complete-ayah',
    title: 'أكمل الآية الكريمة',
    description: 'تُحمَّل الآيات حرفيًا من النص الموثق (Tanzil v1.1) لاختيار الكلمة الأخيرة الصحيحة.',
    categoryLabel: 'قرآن موثق',
    pointsReward: 20,
    governanceMode: 'verified_quran',
  },
  {
    id: 'order-wudu',
    title: 'رتب خطوات الوضوء',
    description: 'أعد ترتيب خطوات الوضوء بالترتيب الصحيح باستخدام أزرار التقديم والتأخير.',
    categoryLabel: 'العبادات',
    pointsReward: 20,
    governanceMode: 'human_review_required',
  },
  {
    id: 'order-salah',
    title: 'رتب خطوات الصلاة',
    description: 'رتب أفعال الصلاة الأساسية من تكبيرة الإحرام حتى التسليم.',
    categoryLabel: 'العبادات',
    pointsReward: 20,
    governanceMode: 'human_review_required',
  },
  {
    id: 'prophets-quiz',
    title: 'اختبر معلوماتك عن الأنبياء',
    description: 'أسئلة من قصص أنبياء الله الـ ٢٥ المذكورين في القرآن الكريم.',
    categoryLabel: 'الأنبياء',
    pointsReward: 18,
    governanceMode: 'human_review_required',
  },
  {
    id: 'seerah-quiz',
    title: 'اختبر معلوماتك عن السيرة',
    description: 'محطات مشوقة من رحلة النبي محمد ﷺ ومواقفه العظيمة.',
    categoryLabel: 'السيرة النبوية',
    pointsReward: 18,
    governanceMode: 'human_review_required',
  },
  {
    id: 'match-qa',
    title: 'طابق السؤال بالإجابة',
    description: 'اختر السؤال ثم اختر الإجابة الإسلامية الصحيحة المطابقة له.',
    categoryLabel: 'تركيز وذكاء',
    pointsReward: 20,
    governanceMode: 'human_review_required',
  },
  {
    id: 'choose-manner',
    title: 'اختر الخلق الصحيح في الموقف',
    description: 'مواقف يومية في البيت والمدرسة والمسجد لتختار التصرف الإسلامي الجميل.',
    categoryLabel: 'الآداب والأخلاق',
    pointsReward: 15,
    governanceMode: 'human_review_required',
  },
  {
    id: 'islamic-challenge',
    title: 'تحدي المعلومات الإسلامية',
    description: 'تحدٍ متدرج حسب الفئة العمرية يجمع بين العقيدة والعبادات والأنبياء والسيرة.',
    categoryLabel: 'تحدٍ شامل',
    pointsReward: 25,
    governanceMode: 'human_review_required',
  },
];

export interface TrueFalseItem {
  id: string;
  statement: string;
  answer: boolean;
  explanation: string;
  sourceRef: string;
  reviewStatus: ReviewStatus;
}

export const TRUE_FALSE_BANK: TrueFalseItem[] = [
  {
    id: 'tf-1',
    statement: 'أركان الإسلام خمسة، وأولها الشهادتان.',
    answer: true,
    explanation: 'نعم، أول أركان الإسلام شهادة أن لا إله إلا الله وأن محمدًا رسول الله.',
    sourceRef: 'بنك أسئلة براعم الإيمان (العقيدة) — يتطلب توثيقًا واعتمادًا بشريًا قبل النشر.',
    reviewStatus: 'pending_review',
  },
  {
    id: 'tf-2',
    statement: 'النية في الوضوء والصلاة يجب التلفظ بها بصوت عالٍ.',
    answer: false,
    explanation: 'خطأ، النية محلها القلب ولا يُشترط الجهر بها.',
    sourceRef: 'صحيح البخاري (١: إنما الأعمال بالنيات) — يتطلب مراجعة بشرية قبل النشر.',
    reviewStatus: 'pending_review',
  },
  {
    id: 'tf-3',
    statement: 'عدد الأنبياء والرسل المذكورين بالاسم في القرآن الكريم ٢٥ نبيًا ورسولًا.',
    answer: true,
    explanation: 'نعم، ذُكر في القرآن الكريم ٢٥ نبيًا ورسولًا بأسمائهم عليهم السلام.',
    sourceRef: 'بنك أسئلة براعم الإيمان (قصص الأنبياء) — يتطلب مراجعة بشرية قبل النشر.',
    reviewStatus: 'pending_review',
  },
  {
    id: 'tf-4',
    statement: 'صلاة المغرب ثلاث ركعات وصلاة الفجر ركعتان.',
    answer: true,
    explanation: 'صحيح! الفجر ركعتان والمغرب ثلاث ركعات والظهر والعصر والعشاء أربع ركعات.',
    sourceRef: 'صحيح البخاري (٧٥٧) وصحيح مسلم (٣٩٧) — يتطلب مراجعة بشرية قبل النشر.',
    reviewStatus: 'pending_review',
  },
  {
    id: 'tf-5',
    statement: 'الإسراف في ماء الوضوء أمر مستحب في الإسلام.',
    answer: false,
    explanation: 'خطأ، يُنهى عن الإسراف في الماء ولو كان المتوضئ على نهر جارٍ.',
    sourceRef: 'بنك أسئلة براعم الإيمان (آداب الوضوء) — يتطلب توثيقًا واعتمادًا بشريًا قبل النشر.',
    reviewStatus: 'pending_review',
  },
  {
    id: 'tf-6',
    statement: 'المؤمن لا يغش في الاختبار أو البيع حتى لو لم يره أحد.',
    answer: true,
    explanation: 'صحيح، لأن الله يرانا دائمًا والصدق والأمانة من أخلاق المسلم.',
    sourceRef: 'بنك أسئلة براعم الإيمان (الأخلاق) — يتطلب توثيقًا واعتمادًا بشريًا قبل النشر.',
    reviewStatus: 'pending_review',
  },
  {
    id: 'tf-7',
    statement: 'وُلد النبي محمد ﷺ في المدينة المنورة.',
    answer: false,
    explanation: 'خطأ، وُلد النبي ﷺ في مكة المكرمة ثم هاجر إلى المدينة المنورة.',
    sourceRef: 'بنك أسئلة براعم الإيمان (السيرة) — يتطلب توثيقًا واعتمادًا بشريًا قبل النشر.',
    reviewStatus: 'pending_review',
  },
  {
    id: 'tf-8',
    statement: 'الدعاء والذكر بعد الوضوء والصلاة سبب لمزيد من الأجر والسكينة.',
    answer: true,
    explanation: 'صحيح، الأذكار المأثورة تملأ القلب طمأنينة وأجرًا.',
    sourceRef: 'صحيح مسلم (٢٣٤) — يتطلب مراجعة بشرية قبل النشر.',
    reviewStatus: 'pending_review',
  },
  {
    id: 'tf-9',
    statement: 'السخرية من الآخرين والمناداة بألقاب سيئة من المزاح المقبول.',
    answer: false,
    explanation: 'خطأ، نهى القرآن الكريم عن السخرية والتنابز بالألقاب.',
    sourceRef: 'بنك أسئلة براعم الإيمان (الآداب) — يتطلب توثيقًا واعتمادًا بشريًا قبل النشر.',
    reviewStatus: 'pending_review',
  },
  {
    id: 'tf-10',
    statement: 'القرآن الكريم هو كلام الله الذي أنزله على النبي محمد ﷺ بواسطة جبريل عليه السلام.',
    answer: true,
    explanation: 'صحيح، وقد تكفّل الله بحفظ القرآن الكريم من التغيير.',
    sourceRef: 'بنك أسئلة براعم الإيمان (العقيدة) — يتطلب توثيقًا واعتمادًا بشريًا قبل النشر.',
    reviewStatus: 'pending_review',
  },
];

export interface MatchPair {
  id: string;
  question: string;
  answer: string;
  sourceRef: string;
  reviewStatus: ReviewStatus;
}

export const MATCH_QA_BANK: MatchPair[] = [
  {
    id: 'm1',
    question: 'من أول الأنبياء؟',
    answer: 'آدم عليه السلام',
    sourceRef: 'بنك مطابقة براعم الإيمان (الأنبياء) — يتطلب مراجعة بشرية قبل النشر.',
    reviewStatus: 'pending_review',
  },
  {
    id: 'm2',
    question: 'كم عدد ركعات صلاة المغرب؟',
    answer: 'ثلاث ركعات',
    sourceRef: 'بنك مطابقة براعم الإيمان (العبادات) — يتطلب مراجعة بشرية قبل النشر.',
    reviewStatus: 'pending_review',
  },
  {
    id: 'm3',
    question: 'ما هو الكتاب المنزل على داود عليه السلام؟',
    answer: 'الزبور',
    sourceRef: 'بنك مطابقة براعم الإيمان (العقيدة) — يتطلب مراجعة بشرية قبل النشر.',
    reviewStatus: 'pending_review',
  },
  {
    id: 'm4',
    question: 'ما اسم الملك الموكّل بالوحي؟',
    answer: 'جبريل عليه السلام',
    sourceRef: 'بنك مطابقة براعم الإيمان (العقيدة) — يتطلب مراجعة بشرية قبل النشر.',
    reviewStatus: 'pending_review',
  },
  {
    id: 'm5',
    question: 'أين وُلد النبي محمد ﷺ؟',
    answer: 'مكة المكرمة',
    sourceRef: 'بنك مطابقة براعم الإيمان (السيرة) — يتطلب مراجعة بشرية قبل النشر.',
    reviewStatus: 'pending_review',
  },
  {
    id: 'm6',
    question: 'ما أول عمل نبدأ به الوضوء بعد النية؟',
    answer: 'التسمية (بسم الله)',
    sourceRef: 'صحيح البخاري (١)؛ سنن أبي داود (١٠١) — يتطلب مراجعة بشرية قبل النشر.',
    reviewStatus: 'pending_review',
  },
  {
    id: 'm7',
    question: 'ما معنى الصدق؟',
    answer: 'قول الحق وموافقة الكلام للواقع',
    sourceRef: 'بنك مطابقة براعم الإيمان (الأخلاق) — يتطلب مراجعة بشرية قبل النشر.',
    reviewStatus: 'pending_review',
  },
  {
    id: 'm8',
    question: 'من النبي الذي بنى السفينة بأمر الله؟',
    answer: 'نوح عليه السلام',
    sourceRef: 'بنك مطابقة براعم الإيمان (الأنبياء) — يتطلب مراجعة بشرية قبل النشر.',
    reviewStatus: 'pending_review',
  },
  {
    id: 'm9',
    question: 'ما الركن الثاني من أركان الإسلام؟',
    answer: 'إقام الصلاة',
    sourceRef: 'بنك مطابقة براعم الإيمان (العقيدة) — يتطلب مراجعة بشرية قبل النشر.',
    reviewStatus: 'pending_review',
  },
  {
    id: 'm10',
    question: 'من الملقّب بالصادق الأمين قبل البعثة؟',
    answer: 'النبي محمد ﷺ',
    sourceRef: 'بنك مطابقة براعم الإيمان (السيرة) — يتطلب مراجعة بشرية قبل النشر.',
    reviewStatus: 'pending_review',
  },
];

export interface CompleteAyahRef {
  id: string;
  surah: number;
  ayah: number;
  surahLabel: string;
}

/**
 * Short, well-known verses whose exact Uthmani text is loaded verbatim at runtime
 * from the SHA-256 verified Tanzil v1.1 bundle. Never hardcoded!
 */
export const COMPLETE_AYAH_REFS: CompleteAyahRef[] = [
  { id: 'ca-1', surah: 112, ayah: 1, surahLabel: 'سورة الإخلاص · ١' },
  { id: 'ca-2', surah: 112, ayah: 2, surahLabel: 'سورة الإخلاص · ٢' },
  { id: 'ca-3', surah: 112, ayah: 3, surahLabel: 'سورة الإخلاص · ٣' },
  { id: 'ca-4', surah: 1, ayah: 2, surahLabel: 'سورة الفاتحة · ٢' },
  { id: 'ca-5', surah: 1, ayah: 4, surahLabel: 'سورة الفاتحة · ٤' },
  { id: 'ca-6', surah: 1, ayah: 6, surahLabel: 'سورة الفاتحة · ٦' },
  { id: 'ca-7', surah: 113, ayah: 1, surahLabel: 'سورة الفلق · ١' },
  { id: 'ca-8', surah: 114, ayah: 1, surahLabel: 'سورة الناس · ١' },
  { id: 'ca-9', surah: 108, ayah: 1, surahLabel: 'سورة الكوثر · ١' },
  { id: 'ca-10', surah: 103, ayah: 2, surahLabel: 'سورة العصر · ٢' },
  { id: 'ca-11', surah: 94, ayah: 6, surahLabel: 'سورة الشرح · ٦' },
  { id: 'ca-12', surah: 110, ayah: 1, surahLabel: 'سورة النصر · ١' },
];

/**
 * Strictly fail-closed: returns ONLY human-approved Wudu steps.
 * Defaults to empty decisions map ({}), hiding everything unless reviewed & approved by a human.
 */
export function getWuduOrderSteps(reviewDecisions: Record<string, ContentReviewDecision> = {}) {
  return filterApprovedContent(WUDU_STEPS, reviewDecisions).map((s) => ({
    id: s.id,
    order: s.order,
    title: s.title,
  }));
}

/**
 * Strictly fail-closed: returns ONLY human-approved Salah steps.
 */
export function getSalahOrderSteps(reviewDecisions: Record<string, ContentReviewDecision> = {}) {
  return filterApprovedContent(SALAH_STEPS, reviewDecisions).map((s) => ({
    id: s.id,
    order: s.order,
    title: s.title,
  }));
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function shuffleDifferentOrder<T extends { id: string }>(ordered: T[]): T[] {
  let attempt = shuffle(ordered);
  if (ordered.length > 1 && attempt.every((item, idx) => item.id === ordered[idx].id)) {
    attempt = [...attempt.slice(1), attempt[0]];
  }
  return attempt;
}

/**
 * Strictly fail-closed MCQ builder: filters every source lesson/question array through
 * filterApprovedContent before building the quiz pool so zero unapproved content can leak into games.
 */
export function buildGameQuestions(
  gameId: KidsGameId,
  ageGroup: KidsAgeGroup,
  limitCount: number,
  reviewDecisions: Record<string, ContentReviewDecision> = {},
): KidsQuizQuestion[] {
  const aqidahPool = filterApprovedContent(AQIDAH_LESSONS, reviewDecisions).flatMap((l) => l.quiz);
  const worshipQuizPool = filterApprovedContent(WORSHIP_PRACTICAL_QUIZ, reviewDecisions);
  const mannersPool = filterApprovedContent(MANNERS_LESSONS, reviewDecisions).flatMap((l) => l.quiz);
  const prophetsPool = filterApprovedContent(PROPHETS_STORIES, reviewDecisions).flatMap((p) => p.quiz);
  const seerahPool = filterApprovedContent(KIDS_SEERAH_STAGES, reviewDecisions).flatMap((s) => s.quiz);

  const filterByAge = (list: KidsQuizQuestion[]) => {
    if (ageGroup === '4-6') {
      const simple = list.filter((q) => !q.minAge || q.minAge === '4-6' || q.minAge === '7-9');
      return simple.length >= limitCount ? simple : list;
    }
    return list;
  };

  let pool: KidsQuizQuestion[] = [];
  if (gameId === 'mcq') {
    pool = [...aqidahPool, ...worshipQuizPool, ...mannersPool];
  } else if (gameId === 'prophets-quiz') {
    pool = prophetsPool;
  } else if (gameId === 'seerah-quiz') {
    pool = seerahPool;
  } else if (gameId === 'choose-manner') {
    pool = mannersPool;
  } else if (gameId === 'islamic-challenge') {
    pool = [...aqidahPool, ...worshipQuizPool, ...prophetsPool, ...seerahPool, ...mannersPool];
  }

  return shuffle(filterByAge(pool)).slice(0, Math.min(limitCount, pool.length));
}

export function getTrueFalseRound(
  limitCount: number,
  reviewDecisions: Record<string, ContentReviewDecision> = {},
): TrueFalseItem[] {
  const approved = filterApprovedContent(TRUE_FALSE_BANK, reviewDecisions);
  return shuffle(approved).slice(0, Math.min(limitCount, approved.length));
}

export function getMatchPairsRound(
  ageGroup: KidsAgeGroup,
  reviewDecisions: Record<string, ContentReviewDecision> = {},
): MatchPair[] {
  const approved = filterApprovedContent(MATCH_QA_BANK, reviewDecisions);
  const count = ageGroup === '4-6' ? 4 : ageGroup === '7-9' ? 5 : 6;
  return shuffle(approved).slice(0, Math.min(count, approved.length));
}

export interface GameAvailability {
  playable: boolean;
  approvedCount: number;
  requiredCount: number;
  reasonAr?: string;
}

/**
 * Fail-closed availability check for each game.
 * - complete-ayah uses verbatim SHA-256 verified Tanzil v1.1 Quran verses only.
 * - order-wudu & order-salah require ALL steps approved so children never learn an incomplete sequence.
 * - match-qa requires at least 2 approved pairs.
 * - all other religious games require at least 1 human-approved item/question.
 */
export function getGameAvailability(
  game: KidsGameDefinition,
  reviewDecisions: Record<string, ContentReviewDecision> = {},
): GameAvailability {
  if (game.governanceMode === 'verified_quran') {
    return {
      playable: true,
      approvedCount: COMPLETE_AYAH_REFS.length,
      requiredCount: 4,
    };
  }

  if (game.id === 'order-wudu') {
    const approved = getWuduOrderSteps(reviewDecisions).length;
    const required = WUDU_STEPS.length;
    return {
      playable: approved === required,
      approvedCount: approved,
      requiredCount: required,
      reasonAr:
        approved === required
          ? undefined
          : `مغلقة لحين الاعتماد البشري الكامل لخطوات الوضوء (${approved}/${required}) حتى لا يُعرض ترتيب ناقص.`,
    };
  }

  if (game.id === 'order-salah') {
    const approved = getSalahOrderSteps(reviewDecisions).length;
    const required = SALAH_STEPS.length;
    return {
      playable: approved === required,
      approvedCount: approved,
      requiredCount: required,
      reasonAr:
        approved === required
          ? undefined
          : `مغلقة لحين الاعتماد البشري الكامل لخطوات الصلاة (${approved}/${required}) حتى لا يُعرض ترتيب ناقص.`,
    };
  }

  if (game.id === 'true-false') {
    const approved = filterApprovedContent(TRUE_FALSE_BANK, reviewDecisions).length;
    return {
      playable: approved >= 1,
      approvedCount: approved,
      requiredCount: 1,
      reasonAr: approved >= 1 ? undefined : 'تنتظر اعتماد عبارة واحدة على الأقل بشريًا من بنك «صح أم خطأ».',
    };
  }

  if (game.id === 'match-qa') {
    const approved = filterApprovedContent(MATCH_QA_BANK, reviewDecisions).length;
    return {
      playable: approved >= 2,
      approvedCount: approved,
      requiredCount: 2,
      reasonAr: approved >= 2 ? undefined : 'تنتظر اعتماد زوجين على الأقل بشريًا من بنك المطابقة.',
    };
  }

  const approvedCount = buildGameQuestions(game.id, '13+', 999, reviewDecisions).length;
  return {
    playable: approvedCount >= 1,
    approvedCount,
    requiredCount: 1,
    reasonAr: approvedCount >= 1 ? undefined : 'تنتظر اعتماد الدروس والأسئلة المرتبطة بها بشريًا قبل إتاحتها.',
  };
}
