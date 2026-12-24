import { AQIDAH_LESSONS, SALAH_STEPS, WORSHIP_PRACTICAL_QUIZ, WUDU_STEPS } from './kidsAqidahAndWorship';
import { MANNERS_LESSONS } from './kidsMannersAndAdhkar';
import { KIDS_SEERAH_STAGES, PROPHETS_STORIES } from './kidsProphetsAndSeerah';
import type { KidsAgeGroup, KidsQuizQuestion } from '../types/kids';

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

export interface KidsGameDefinition {
  id: KidsGameId;
  title: string;
  description: string;
  categoryLabel: string;
  pointsReward: number;
}

export const KIDS_GAMES_LIST: KidsGameDefinition[] = [
  {
    id: 'mcq',
    title: 'اختر الإجابة الصحيحة',
    description: 'أسئلة متنوعة من العقيدة والعبادات والأخلاق تناسب عمرك.',
    categoryLabel: 'عام',
    pointsReward: 15,
  },
  {
    id: 'true-false',
    title: 'صح أم خطأ',
    description: 'اقرأ العبارة الهادئة وقرر هل هي صحيحة أم خاطئة مع شرح السبب.',
    categoryLabel: 'مراجعة سريعة',
    pointsReward: 12,
  },
  {
    id: 'complete-ayah',
    title: 'أكمل الآية الكريمة',
    description: 'تُحمَّل الآيات حرفيًا من النص الموثق (Tanzil v1.1) لاختيار الكلمة الأخيرة الصحيحة.',
    categoryLabel: 'قرآن موثق',
    pointsReward: 20,
  },
  {
    id: 'order-wudu',
    title: 'رتب خطوات الوضوء',
    description: 'أعد ترتيب خطوات الوضوء بالترتيب الصحيح باستخدام أزرار التقديم والتأخير.',
    categoryLabel: 'العبادات',
    pointsReward: 20,
  },
  {
    id: 'order-salah',
    title: 'رتب خطوات الصلاة',
    description: 'رتب أفعال الصلاة الأساسية من تكبيرة الإحرام حتى التسليم.',
    categoryLabel: 'العبادات',
    pointsReward: 20,
  },
  {
    id: 'prophets-quiz',
    title: 'اختبر معلوماتك عن الأنبياء',
    description: 'أسئلة من قصص أنبياء الله الـ ٢٥ المذكورين في القرآن الكريم.',
    categoryLabel: 'الأنبياء',
    pointsReward: 18,
  },
  {
    id: 'seerah-quiz',
    title: 'اختبر معلوماتك عن السيرة',
    description: 'محطات مشوقة من رحلة النبي محمد ﷺ ومواقفه العظيمة.',
    categoryLabel: 'السيرة النبوية',
    pointsReward: 18,
  },
  {
    id: 'match-qa',
    title: 'طابق السؤال بالإجابة',
    description: 'اختر السؤال ثم اختر الإجابة الإسلامية الصحيحة المطابقة له.',
    categoryLabel: 'تركيز وذكاء',
    pointsReward: 20,
  },
  {
    id: 'choose-manner',
    title: 'اختر الخلق الصحيح في الموقف',
    description: 'مواقف يومية في البيت والمدرسة والمسجد لتختار التصرف الإسلامي الجميل.',
    categoryLabel: 'الآداب والأخلاق',
    pointsReward: 15,
  },
  {
    id: 'islamic-challenge',
    title: 'تحدي المعلومات الإسلامية',
    description: 'تحدٍ متدرج حسب الفئة العمرية يجمع بين العقيدة والعبادات والأنبياء والسيرة.',
    categoryLabel: 'تحدٍ شامل',
    pointsReward: 25,
  },
];

export interface TrueFalseItem {
  id: string;
  statement: string;
  answer: boolean;
  explanation: string;
}

export const TRUE_FALSE_BANK: TrueFalseItem[] = [
  {
    id: 'tf-1',
    statement: 'أركان الإسلام خمسة، وأولها الشهادتان.',
    answer: true,
    explanation: 'نعم، أول أركان الإسلام شهادة أن لا إله إلا الله وأن محمدًا رسول الله.',
  },
  {
    id: 'tf-2',
    statement: 'النية في الوضوء والصلاة يجب التلفظ بها بصوت عالٍ.',
    answer: false,
    explanation: 'خطأ، النية محلها القلب ولا يُشترط الجهر بها.',
  },
  {
    id: 'tf-3',
    statement: 'عدد الأنبياء والرسل المذكورين بالاسم في القرآن الكريم ٢٥ نبيًا ورسولًا.',
    answer: true,
    explanation: 'نعم، ذُكر في القرآن الكريم ٢٥ نبيًا ورسولًا بأسمائهم عليهم السلام.',
  },
  {
    id: 'tf-4',
    statement: 'صلاة المغرب ثلاث ركعات وصلاة الفجر ركعتان.',
    answer: true,
    explanation: 'صحيح! الفجر ركعتان والمغرب ثلاث ركعات والظهر والعصر والعشاء أربع ركعات.',
  },
  {
    id: 'tf-5',
    statement: 'الإسراف في ماء الوضوء أمر مستحب في الإسلام.',
    answer: false,
    explanation: 'خطأ، يُنهى عن الإسراف في الماء ولو كان المتوضئ على نهر جارٍ.',
  },
  {
    id: 'tf-6',
    statement: 'المؤمن لا يغش في الاختبار أو البيع حتى لو لم يره أحد.',
    answer: true,
    explanation: 'صحيح، لأن الله يرانا دائمًا والصدق والأمانة من أخلاق المسلم.',
  },
  {
    id: 'tf-7',
    statement: 'وُلد النبي محمد ﷺ في المدينة المنورة.',
    answer: false,
    explanation: 'خطأ، وُلد النبي ﷺ في مكة المكرمة ثم هاجر إلى المدينة المنورة.',
  },
  {
    id: 'tf-8',
    statement: 'الدعاء والذكر بعد الوضوء والصلاة سبب لمزيد من الأجر والسكينة.',
    answer: true,
    explanation: 'صحيح، الأذكار المأثورة تملأ القلب طمأنينة وأجرًا.',
  },
  {
    id: 'tf-9',
    statement: 'السخرية من الآخرين والمناداة بألقاب سيئة من المزاح المقبول.',
    answer: false,
    explanation: 'خطأ، نهى القرآن الكريم عن السخرية والتنابز بالألقاب.',
  },
  {
    id: 'tf-10',
    statement: 'القرآن الكريم هو كلام الله الذي أنزله على النبي محمد ﷺ بواسطة جبريل عليه السلام.',
    answer: true,
    explanation: 'صحيح، وقد تكفّل الله بحفظ القرآن الكريم من التغيير.',
  },
];

export interface MatchPair {
  id: string;
  question: string;
  answer: string;
}

export const MATCH_QA_BANK: MatchPair[] = [
  { id: 'm1', question: 'من أول الأنبياء؟', answer: 'آدم عليه السلام' },
  { id: 'm2', question: 'كم عدد ركعات صلاة المغرب؟', answer: 'ثلاث ركعات' },
  { id: 'm3', question: 'ما هو الكتاب المنزل على داود عليه السلام؟', answer: 'الزبور' },
  { id: 'm4', question: 'ما اسم الملك الموكّل بالوحي؟', answer: 'جبريل عليه السلام' },
  { id: 'm5', question: 'أين وُلد النبي محمد ﷺ؟', answer: 'مكة المكرمة' },
  { id: 'm6', question: 'ما أول عمل نبدأ به الوضوء بعد النية؟', answer: 'التسمية (بسم الله)' },
  { id: 'm7', question: 'ما معنى الصدق؟', answer: 'قول الحق وموافقة الكلام للواقع' },
  { id: 'm8', question: 'من النبي الذي بنى السفينة بأمر الله؟', answer: 'نوح عليه السلام' },
  { id: 'm9', question: 'ما الركن الثاني من أركان الإسلام؟', answer: 'إقام الصلاة' },
  { id: 'm10', question: 'من الملقّب بالصادق الأمين قبل البعثة؟', answer: 'النبي محمد ﷺ' },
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

export function getWuduOrderSteps() {
  return WUDU_STEPS.map((s) => ({ id: s.id, order: s.order, title: s.title }));
}

export function getSalahOrderSteps() {
  return SALAH_STEPS.map((s) => ({ id: s.id, order: s.order, title: s.title }));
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

export function buildGameQuestions(gameId: KidsGameId, ageGroup: KidsAgeGroup, limitCount: number): KidsQuizQuestion[] {
  const aqidahPool = AQIDAH_LESSONS.flatMap((l) => l.quiz);
  const mannersPool = MANNERS_LESSONS.flatMap((l) => l.quiz);
  const prophetsPool = PROPHETS_STORIES.flatMap((p) => p.quiz);
  const seerahPool = KIDS_SEERAH_STAGES.flatMap((s) => s.quiz);

  const filterByAge = (list: KidsQuizQuestion[]) => {
    if (ageGroup === '4-6') {
      const simple = list.filter((q) => !q.minAge || q.minAge === '4-6' || q.minAge === '7-9');
      return simple.length >= limitCount ? simple : list;
    }
    return list;
  };

  let pool: KidsQuizQuestion[] = [];
  if (gameId === 'mcq') {
    pool = [...aqidahPool, ...WORSHIP_PRACTICAL_QUIZ, ...mannersPool];
  } else if (gameId === 'prophets-quiz') {
    pool = prophetsPool;
  } else if (gameId === 'seerah-quiz') {
    pool = seerahPool;
  } else if (gameId === 'choose-manner') {
    pool = mannersPool;
  } else if (gameId === 'islamic-challenge') {
    pool = [...aqidahPool, ...WORSHIP_PRACTICAL_QUIZ, ...prophetsPool, ...seerahPool, ...mannersPool];
  }

  return shuffle(filterByAge(pool)).slice(0, Math.min(limitCount, pool.length));
}

export function getTrueFalseRound(limitCount: number): TrueFalseItem[] {
  return shuffle(TRUE_FALSE_BANK).slice(0, Math.min(limitCount, TRUE_FALSE_BANK.length));
}

export function getMatchPairsRound(ageGroup: KidsAgeGroup): MatchPair[] {
  const count = ageGroup === '4-6' ? 4 : ageGroup === '7-9' ? 5 : 6;
  return shuffle(MATCH_QA_BANK).slice(0, count);
}
