import { getScopedStorageKey } from './local-data-isolation';
import {
  ISLAMIC_KNOWLEDGE_BASE,
  type IslamicKnowledgeEntry,
} from '../data/islamicKnowledgeBase';
import { FULL_TAJWEED_LESSONS } from '../data/tajweedContent';
import {
  getOfficialSiteByUrl,
  isAllowedOfficialUrl,
  type TrustedOfficialSite,
} from '../data/trustedIslamicSources';
import {
  fetchAllCollectionHadiths,
  formatGradeAr,
  getHadithCollection,
  hasEmptyHadithRefMarker,
} from './hadith-loader';
import { loadVerifiedQuran } from './quran-loader';
import { fetchSurahTafsir, normalizeArabicSearch } from './tafsir-loader';

export interface VerifiedVerseEvidence {
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  text: string;
  sourceLabel: string;
  verifiedFromBundle: boolean;
  tafsirSnippet?: string;
  tafsirSourceName?: string;
}

export interface HadithEvidence {
  bookName: string;
  hadithNumber?: string | number;
  text: string;
  grade?: string;
  gradeSource?: string;
  hasEmptyRefMarker?: boolean;
  verifiedFromLibrary: boolean;
}

export interface ScholarSourceLink {
  title: string;
  url: string;
  siteName: string;
  note?: string;
}

export interface VerifiedYouTubeVideo {
  videoId: string;
  title: string;
  channelName: string;
  scholarLabel?: string;
  url: string;
  verifiedByOEmbed: boolean;
}

export interface LocalTajweedMatch {
  id: string;
  title: string;
  summary: string;
  keyPoints: string[];
  sourceRef: string;
}

export type AnswerConfidence = 'verified_local' | 'grounded_external' | 'insufficient' | 'personal_referral';

export interface ReligiousQaAnswer {
  question: string;
  shortAnswer: string;
  simpleExplanation: string;
  fiqhNote?: string;
  quranEvidence: VerifiedVerseEvidence[];
  hadithEvidence: HadithEvidence[];
  scholarViews: string[];
  tajweedMatches: LocalTajweedMatch[];
  sources: ScholarSourceLink[];
  videos: VerifiedYouTubeVideo[];
  confidence: AnswerConfidence;
  isPersonalComplex: boolean;
  externalSearchUsed: boolean;
  externalSearchNote?: string;
  disclaimer: string;
  answeredAtIso: string;
}

export interface AskReligionHistoryItem {
  id: string;
  question: string;
  answer: ReligiousQaAnswer;
}

const HISTORY_STORAGE_KEY = 'hifz-ask-religion-history-v1';
const MAX_HISTORY_ITEMS = 30;

/**
 * Short (2-letter) Islamic terms that must never be dropped by keyword extraction.
 * Stored normalized via `normalizeArabicSearch`.
 */
const PROTECTED_SHORT_TERMS = new Set(['بر', 'حج', 'اب', 'ام', 'رب', 'دم', 'صم', 'يد', 'اخ', 'شك']);

/**
 * Words whose root begins with letters resembling clitic prefixes (وال/بال/كال/فال/لل/ال).
 * Must never have their leading letters stripped.
 */
const PROTECTED_PREFIX_ROOTS = new Set([
  'والد',
  'والده',
  'والدي',
  'والدا',
  'والدك',
  'والدكم',
  'والداك',
  'والدان',
  'والدين',
  'والديه',
  'والديها',
  'والديك',
  'والديكم',
  'والي',
  'واليه',
  'بالغ',
  'باله',
  'فالح',
  'فالم',
  'كاله',
  'الله',
  'اله',
  'الهي',
  'الذي',
  'التي',
  'الذين',
  'اليه',
  'اليهم',
  'اليك',
  'الينا',
  'الام',
  'الاب',
  'الوان',
  'اليم',
]);

/**
 * Function words & interrogatives (normalized via `normalizeArabicSearch`).
 * Excluded completely from keyword extraction.
 */
const RAW_ARABIC_STOPWORDS = [
  'ما', 'هو', 'هي', 'هم', 'من', 'في', 'عن', 'على', 'إلى', 'مع', 'هل', 'كيف', 'لماذا', 'متى', 'أين',
  'كم', 'أي', 'ماهو', 'ماهي', 'إن', 'أن', 'كان', 'يكون', 'التي', 'الذي', 'الذين', 'هذا', 'هذه',
  'ذلك', 'تلك', 'بين', 'بعد', 'قبل', 'عند', 'لدى', 'أو', 'ثم', 'حتى', 'كل', 'بعض', 'غير', 'دون',
  'سؤال', 'أريد', 'أعرف', 'قول', 'معنى', 'تفسير', 'شرح', 'حول', 'لو', 'قد', 'لا', 'لن', 'لم',
  'لي', 'لك', 'له', 'لنا', 'فيه', 'فيها', 'عنه', 'عنها', 'منه', 'منها', 'إليها', 'إليه', 'يوجد',
  'هل', 'أحافظ', 'يعني', 'اسم', 'رقم', 'قصة', 'موضوع', 'تعريف', 'مسألة', 'أمر', 'شيء', 'كلها',
];
const ARABIC_STOPWORDS = new Set(RAW_ARABIC_STOPWORDS.map((w) => normalizeArabicSearch(w)));

/**
 * Broad/generic religious words that may refine ranking when paired with a real topical word,
 * but MUST NOT alone trigger or justify returning a verse, hadith, or lesson.
 */
const RAW_GENERIC_TERMS = [
  'فضل', 'فضائل', 'فوائد', 'فائدة', 'آية', 'آيات', 'سورة', 'سور', 'حكم', 'أحكام',
  'الإسلام', 'إسلام', 'دين', 'الدين', 'القرآن', 'قرآن', 'السنة', 'سنة', 'الحديث', 'حديث',
  'أحاديث', 'شريعة', 'شرع', 'يجوز', 'حلال', 'حرام', 'واجب', 'مستحب', 'مكروه', 'مباح',
  'جائز', 'أركان', 'شروط', 'أنواع', 'آداب', 'طريقة', 'كيفية', 'اليوم', 'عمل', 'خير', 'شر',
  'الله', 'الرسول', 'رسول', 'النبي', 'نبي', 'مسلم', 'مسلمين', 'الناس', 'إنسان', 'عام', 'عامة',
];
const GENERIC_NON_DECISIVE_TERMS = new Set(RAW_GENERIC_TERMS.map((w) => normalizeArabicSearch(w)));

/**
 * Domain terms explicitly indicating a Tajweed/recitation-rules question.
 */
const TAJWEED_DOMAIN_TERMS = new Set(
  [
    'تجويد', 'اظهار', 'ادغام', 'اخفاء', 'اقلاب', 'قلقله', 'مدود', 'نون', 'تنوين',
    'ميم', 'ساكنه', 'تفخيم', 'ترقيق', 'مخارج', 'صفات', 'غنه', 'وقف', 'ابتدا', 'ترتيل',
    'احكام الراء', 'الراء', 'اللام', 'المد',
  ].map((w) => normalizeArabicSearch(w)),
);

/**
 * Exact whole-word & Uthmani spelling equivalents (matching Tanzil Uthmani v1.1 normalized tokens).
 * Strictly used for exact token-set lookup — never substring matching and never mutating displayed text.
 */
const TOPIC_TERM_ALIASES: Record<string, string[]> = {
  والدين: ['والدين', 'ولدين', 'والديه', 'ولديه', 'والديك', 'والداك', 'والده', 'والد', 'والدان'],
  والد: ['والد', 'والده', 'والدين', 'ولدين', 'والديه', 'والدي'],
  بر: ['بر', 'بارا', 'ابرار', 'احسنا', 'احسانا', 'تحسنوا', 'احسان'],
  صدقه: ['صدقه', 'صدقت', 'صدقات', 'تصدق', 'تصدقوا', 'متصدقين', 'متصدقت', 'انفقوا', 'ينفقون'],
  صلاه: ['صلاه', 'صلوه', 'صلوات', 'صلاتهم', 'صلاتك', 'صلاته', 'صلاتكم', 'المصلين', 'صلوا', 'مصلين'],
  خشوع: ['خشوع', 'خشعون', 'خاشعون', 'خشعين', 'خاشعين', 'خاشعه', 'تخشع', 'خاشع'],
  صيام: ['صيام', 'صوم', 'صائمين', 'صائمت', 'يصوم', 'صام', 'تصوموا'],
  زكاه: ['زكاه', 'زكوه', 'مزكين'],
  حج: ['حج', 'حجج', 'يحج', 'حاج'],
  ميراث: ['ميراث', 'مواريث', 'يرث', 'يرثون', 'ورث', 'ورثه', 'وورثه', 'ورثته', 'تركه'],
  قتل: ['قتل', 'يقتل', 'مقتول', 'قاتل', 'قتلا', 'يقتلون', 'قتلتم'],
  عمد: ['عمد', 'متعمدا', 'متعمد', 'تعمد'],
  طلاق: ['طلاق', 'طلقتم', 'طلقهن', 'مطلقات', 'مطلقت', 'مطلقه'],
  فجر: ['فجر'],
  شمس: ['شمس'],
  طلوع: ['طلوع'],
  كرسي: ['كرسي', 'كرسيه', 'كرسيهم'],
  ايمان: ['ايمان', 'مؤمنين', 'مؤمنون', 'مؤمن', 'مؤمنه'],
  توبه: ['توبه', 'توبوا', 'يتوب', 'تائبون', 'تائبين'],
  دعاء: ['دعاء', 'ادعوني', 'ادعوا', 'الداع', 'دعوت'],
  ذكر: ['ذكر', 'اذكروني', 'اذكروا', 'ذكروا', 'الذاكرين', 'ذاكرين', 'ذاكرت'],
  صبر: ['صبر', 'اصبروا', 'صابرين', 'صابرون', 'يصبر'],
  ربا: ['ربا', 'ربوا'],
  تجويد: ['تجويد', 'ترتيل'],
};

/**
 * Colloquial Egyptian / conversational phrasing & singular-plural normalizations used
 * strictly for local topic matching (never mutates displayed question or scriptural texts).
 */
const COLLOQUIAL_REPLACEMENTS: Array<[RegExp, string]> = [
  [/(?:^|\s)(?:ازاي|ازي|ازى)(?=\s|$)/g, ' كيف '],
  [/(?:^|\s)(?:ايه|ايش)(?=\s|$)/g, ' ما '],
  [/(?:^|\s)(?:ليه|ليش)(?=\s|$)/g, ' لماذا '],
  [/(?:^|\s)كام(?=\s|$)/g, ' كم '],
  [/(?:^|\s)(?:قولي|قول لي|قلي|احكيلي|علمني|فهمني|اشرحلي|وريني|عرفني)(?=\s|$)/g, ' شرح '],
  [/(?:^|\s)(?:اتوضا|اتوضي|اتوضى|توضي)(?=\s|$)/g, ' وضوء '],
  [/(?:^|\s)(?:اصلي|اصلى|صلي)(?=\s|$)/g, ' صلاه '],
  [/(?:^|\s)(?:اصوم|صوم)(?=\s|$)/g, ' صيام '],
  [/(?:^|\s)(?:اغتسل|اتغسل)(?=\s|$)/g, ' غسل '],
  [/(?:^|\s)(?:اتيمم|يتيمم)(?=\s|$)/g, ' تيمم '],
  [/(?:^|\s)(?:اخشع|يخشع)(?=\s|$)/g, ' خشوع '],
  [/(?:^|\s)(?:اتوب|يتوب)(?=\s|$)/g, ' توبه '],
  [/(?:^|\s)(?:يبوظ|بيبوظ|بيبطل|يفسد|يتنقض|بيتنقض)(?=\s|$)/g, ' يبطل '],
  [/(?:^|\s)(?:العشا)(?=\s|$)/g, ' العشاء '],
  [/(?:^|\s)(?:اللي)(?=\s|$)/g, ' الذي '],
  [/(?:^|\s)(?:ايه هي|هي ايه)(?=\s|$)/g, ' ما هي '],
  [/(?:^|\s)(?:اواظب|المواظبه)(?=\s|$)/g, ' محافظه '],
  [/(?:^|\s)(?:بسرح|ابطل سرحان)(?=\s|$)/g, ' سرحان '],
];

const SINGULAR_PLURAL_EQUIVALENTS: Record<string, string[]> = {
  ركن: ['ركن', 'اركان'],
  اركان: ['اركان', 'ركن'],
  فرض: ['فرض', 'فرائض', 'فروض'],
  فرائض: ['فرائض', 'فرض', 'فروض'],
  شرط: ['شرط', 'شروط'],
  شروط: ['شروط', 'شرط'],
  واجب: ['واجب', 'واجبات'],
  واجبات: ['واجبات', 'واجب'],
  سنه: ['سنه', 'سنن'],
  سنن: ['سنن', 'سنه'],
  ناقض: ['ناقض', 'نواقض'],
  نواقض: ['نواقض', 'ناقض', 'مبطلات', 'يبطل', 'ينقض'],
  مبطل: ['مبطل', 'مبطلات', 'يبطل', 'تبطل', 'نواقض'],
  مبطلات: ['مبطلات', 'مبطل', 'يبطل', 'تبطل', 'نواقض'],
  ملاك: ['ملاك', 'ملائكه'],
  ملائكه: ['ملائكه', 'ملاك'],
  كتاب: ['كتاب', 'كتب'],
  كتب: ['كتب', 'كتاب'],
  رسول: ['رسول', 'رسل'],
  رسل: ['رسل', 'رسول', 'انبياء'],
  نبي: ['نبي', 'انبياء', 'رسل'],
  انبياء: ['انبياء', 'نبي', 'رسل'],
  ركعه: ['ركعه', 'ركعات'],
  ركعات: ['ركعات', 'ركعه'],
  ذكر: ['ذكر', 'اذكار'],
  اذكار: ['اذكار', 'ذكر'],
  خلق: ['خلق', 'اخلاق'],
  اخلاق: ['اخلاق', 'خلق'],
  والد: ['والد', 'والدين', 'الوالدين'],
  والدين: ['والدين', 'الوالدين', 'والد'],
};

export function normalizeQuestionForMatching(rawQuestion: string): string {
  let norm = normalizeArabicSearch(rawQuestion);
  if (!norm) return '';
  for (const [re, replacement] of COLLOQUIAL_REPLACEMENTS) {
    norm = norm.replace(re, replacement);
  }
  return norm.replace(/\s+/g, ' ').trim();
}

export interface KnowledgeMatchResult {
  entry: IslamicKnowledgeEntry;
  score: number;
  matchedByPhrase: boolean;
  matchedKeywords: string[];
}

/**
 * Matches a question against the verified local Islamic knowledge base with strict relevance scoring.
 * Strictly ignores any `pending_review` entry, honors `excludeIfPhrases`, and rejects weak/accidental overlaps.
 */
export function matchIslamicKnowledgeBase(rawQuestion: string): KnowledgeMatchResult[] {
  const rawNorm = normalizeArabicSearch(rawQuestion);
  const matchNorm = normalizeQuestionForMatching(rawQuestion);
  if (!matchNorm) return [];

  // Never hijack concrete personal fatwa cases (divorce oath, estate division, etc.)
  if (isComplexPersonalQuestion(rawQuestion)) return [];

  const words = buildNormalizedWordSet(matchNorm);
  // Expand words with safe singular/plural equivalents
  const expandedWords = new Set<string>(words);
  for (const w of words) {
    const eqs = SINGULAR_PLURAL_EQUIVALENTS[w];
    if (eqs) {
      for (const e of eqs) expandedWords.add(e);
    }
  }

  const results: KnowledgeMatchResult[] = [];

  for (const entry of ISLAMIC_KNOWLEDGE_BASE) {
    if (entry.reviewStatus !== 'verified_source') continue;

    // Exclude entry if question explicitly asks about a conflicting/specialized case
    if (
      entry.excludeIfPhrases?.some(
        (ex) => hasArabicPhrase(rawNorm, ex) || hasArabicPhrase(matchNorm, ex),
      )
    ) {
      continue;
    }

    let score = 0;
    let matchedByPhrase = false;

    for (const phrase of entry.phrases) {
      if (hasArabicPhrase(rawNorm, phrase) || hasArabicPhrase(matchNorm, phrase)) {
        const wordCount = normalizeArabicSearch(phrase).split(/\s+/).filter(Boolean).length;
        score += wordCount >= 3 ? 28 : wordCount === 2 ? 22 : 12;
        matchedByPhrase = true;
      }
    }

    if (entry.colloquialPhrases) {
      for (const cp of entry.colloquialPhrases) {
        if (hasArabicPhrase(rawNorm, cp) || hasArabicPhrase(matchNorm, cp)) {
          score += 26;
          matchedByPhrase = true;
        }
      }
    }

    const matchedKeywords: string[] = [];
    const matchedStems = new Set<string>();
    for (const kw of entry.keywords) {
      const kwNorm = normalizeArabicSearch(kw);
      const kwBare = stripSafeArabicPrefix(kwNorm);
      if (matchedStems.has(kwBare)) continue;
      if (
        expandedWords.has(kwNorm) ||
        expandedWords.has(kwBare)
      ) {
        matchedStems.add(kwBare);
        matchedKeywords.push(kwNorm);
        score += 5;
      }
    }

    // Strict relevance gate:
    // - Either matched a real multi-word topical/colloquial phrase, OR
    // - Matched at least 2 distinct topical keywords (never a single generic word!)
    const passed = matchedByPhrase || matchedKeywords.length >= 2;
    if (!passed || score < 10) continue;

    results.push({
      entry,
      score: score + (entry.priority ?? 0) * 0.1,
      matchedByPhrase,
      matchedKeywords,
    });
  }

  results.sort((a, b) => b.score - a.score);
  return results;
}

/**
 * Unicode-safe Arabic whole-word / phrase matcher.
 * IMPORTANT: JavaScript `\b` only treats ASCII `[A-Za-z0-9_]` as word chars and FAILS on Arabic text.
 */
function hasArabicPhrase(normText: string, phrase: string): boolean {
  const escaped = normalizeArabicSearch(phrase).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (!escaped) return false;
  return new RegExp(`(?:^|\\s)${escaped}(?:\\s|$)`).test(normText);
}

function hasAnyArabicPhrase(normText: string, phrases: string[]): boolean {
  return phrases.some((p) => hasArabicPhrase(normText, p));
}

/**
 * Strongly personal / concrete case phrases that MUST always be referred to a qualified mufti.
 * Stored/checked via normalized Arabic substring/phrase matching (no `\b`!).
 */
const DEFINITE_PERSONAL_PHRASES = [
  'حلفت بالطلاق',
  'طلقني',
  'طلقت زوجتي',
  'طلقتها',
  'كم طلقه وقعت',
  'يقع طلاقي',
  'يمين الطلاق',
  'كيف اقسم التركه',
  'كيف اقسم تركه',
  'كيف اقسم الميراث',
  'كيف اقسم ميراث',
  'تقسيم التركه',
  'تقسيم تركه',
  'تقسيم الميراث',
  'تقسيم ميراث',
  'قسمه التركه',
  'كم نصيبي',
  'نزاع مالي',
  'خلاف مع زوج',
  'خلاف مع زوجتي',
  'خلاف مع زوجي',
  'خلاف مع ابي',
  'خلاف مع امي',
  'خلاف مع والدي',
  'خلاف مع اخي',
  'خلاف مع شريكي',
  'حالتي الشخصيه',
  'اريد فتوي لحالتي',
  'مساله شخصيه',
  'مساله فقهيه شخصيه',
  'سؤال شخصي معقد',
];

const SENSITIVE_FATWA_WORDS = [
  'طلاق', 'الطلاق', 'خلع', 'رجعه', 'ظهار', 'ميراث', 'الميراث', 'مواريث', 'المواريث',
  'تركه', 'التركه', 'ورثه', 'الورثه', 'وصيه', 'رضاع', 'ديه', 'قصاص', 'اجهاض',
  'زواج عرفي', 'نكاح سري', 'قرض', 'تمويل عقاري', 'فائده بنكيه', 'بورصه', 'عملات رقميه',
  'اسهم', 'كفاره', 'قتل', 'القتل',
];

const PERSONAL_CASE_MARKER_PHRASES = [
  'زوجتي', 'زوجي', 'ابي', 'امي', 'والدي', 'والدتي', 'اخي', 'اختي', 'ابني', 'بنتي',
  'شريكي', 'خطيبي', 'خطيبتي', 'عندي', 'لدي', 'معي', 'انا', 'حلفت', 'طلقت', 'اقترضت',
  'اخذت', 'فعلت', 'وقعت', 'مات', 'توفي', 'نصيبي', 'حالتي', 'مشكلتي', 'راتبي', 'شقتي',
  'كيف اقسم', 'تقسيم', 'كم يستحق', 'نذرت',
];

const EDUCATIONAL_GENERAL_PHRASES = [
  'معني ايه', 'معني الايه', 'معني سوره', 'معني كلمه',
  'تفسير ايه', 'تفسير الايه', 'تفسير سوره',
  'في القران', 'في السنه', 'ما تعريف', 'شرح ايه', 'شرح الايه', 'قصه', 'درس عن', 'عموما', 'بشكل عام',
];

const AMBIGUOUS_PERSONAL_CASE_PHRASES = [
  'زواج عرفي', 'نكاح سري', 'قرض', 'تمويل عقاري', 'فائده بنكيه', 'بورصه', 'عملات رقميه', 'اسهم', 'كفاره',
];

const FIQH_RULING_WORDS = [
  'حكم', 'يجوز', 'حلال', 'حرام', 'واجب', 'فرض', 'مبطل', 'مفسد', 'قضاء', 'كفاره', 'اعاده', 'تجوز',
];

/**
 * Safely strips common Arabic clitic prefixes (وال/بال/كال/فال/لل/ال and simple leading و)
 * without corrupting root words such as والد/والدين/والدة or shortening non-protected words below 3 chars.
 */
function stripSafeArabicPrefix(rawNormalizedWord: string): string {
  const word = rawNormalizedWord.trim();
  if (!word || PROTECTED_PREFIX_ROOTS.has(word)) return word;

  for (const prefix of ['وال', 'بال', 'كال', 'فال']) {
    if (word.startsWith(prefix)) {
      const rest = word.slice(prefix.length);
      if (rest.length >= 3 || PROTECTED_SHORT_TERMS.has(rest)) return rest;
      return word;
    }
  }
  if (word.startsWith('لل')) {
    const rest = word.slice(2);
    if (rest.length >= 3 || PROTECTED_SHORT_TERMS.has(rest)) return rest;
    return word;
  }
  if (word.startsWith('ال')) {
    const rest = word.slice(2);
    if (rest.length >= 3 || PROTECTED_SHORT_TERMS.has(rest)) return rest;
    return word;
  }
  if (word.startsWith('و') && !word.startsWith('والد') && !word.startsWith('ولد')) {
    const rest = word.slice(1);
    if (PROTECTED_SHORT_TERMS.has(rest) || (rest.length >= 3 && (rest in TOPIC_TERM_ALIASES || rest.startsWith('صدقه') || rest.startsWith('زكاه') || rest.startsWith('صلاه') || rest.startsWith('صيام') || rest.startsWith('ميراث') || rest.startsWith('خشوع')))) {
      return rest;
    }
  }
  return word;
}

/**
 * Tokenizes normalized text into a Set of exact whole words and their safe prefix-stripped forms.
 * Prevents substring matches inside unrelated words (e.g. `بر` never matches `وبرحمته`).
 */
export function buildNormalizedWordSet(text: string): Set<string> {
  const norm = normalizeArabicSearch(text);
  const tokens = norm.split(/\s+/).filter(Boolean);
  const set = new Set<string>();
  for (const tok of tokens) {
    set.add(tok);
    const stripped = stripSafeArabicPrefix(tok);
    if (stripped !== tok) set.add(stripped);
    // Also strip leading conjunction `و`/`ف`/`ب`/`ل` + `ال` safely for Uthmani forms (e.g. `وبالولدين` -> `ولدين`, `والصلوه` -> `صلوه`)
    if (tok.startsWith('وبال') || tok.startsWith('وفال') || tok.startsWith('وكال')) {
      const inner = tok.slice(4);
      if (inner.length >= 3 || PROTECTED_SHORT_TERMS.has(inner)) set.add(inner);
    } else if (tok.startsWith('فب')) {
      const inner = tok.slice(2);
      if (inner.length >= 3 || PROTECTED_SHORT_TERMS.has(inner)) set.add(inner);
    } else if (tok.startsWith('ب') && tok.length >= 4 && !PROTECTED_PREFIX_ROOTS.has(tok)) {
      const inner = tok.slice(1);
      if (inner.startsWith('ال')) {
        const innerBare = inner.slice(2);
        if (innerBare.length >= 3 || PROTECTED_SHORT_TERMS.has(innerBare)) set.add(innerBare);
      } else if (inner in TOPIC_TERM_ALIASES || inner === 'ولدين' || inner === 'صلاه' || inner === 'صلوه' || inner === 'صدقه') {
        set.add(inner);
      }
    }
  }
  return set;
}

function termMatchesWordSet(term: string, wordSet: Set<string>): boolean {
  if (wordSet.has(term)) return true;
  const aliases = TOPIC_TERM_ALIASES[term];
  if (!aliases) return false;
  return aliases.some((alias) => wordSet.has(alias));
}

/**
 * Detects personal, legal, or high-stakes fatwa queries that MUST be referred to a qualified mufti.
 * Carefully distinguishes general educational/Quranic questions (e.g. "ما معنى آية الميراث؟",
 * "ما حكم القتل العمد في القرآن؟") from personal real-life cases ("حلفت بالطلاق على زوجتي",
 * "كيف أقسم تركة والدي؟").
 */
export function isComplexPersonalQuestion(rawQuestion: string): boolean {
  const norm = normalizeArabicSearch(rawQuestion);
  if (!norm) return false;

  if (hasAnyArabicPhrase(norm, DEFINITE_PERSONAL_PHRASES)) {
    return true;
  }
  if (/(?:توفي|مات).*(?:وترك|ترك)/.test(norm) || /نذرت.*ولم/.test(norm)) {
    return true;
  }

  const wordSet = buildNormalizedWordSet(rawQuestion);
  const hasSensitiveTopic =
    hasAnyArabicPhrase(norm, SENSITIVE_FATWA_WORDS) ||
    SENSITIVE_FATWA_WORDS.some((w) => wordSet.has(w));
  if (!hasSensitiveTopic) return false;

  const hasPersonalMarker = hasAnyArabicPhrase(norm, PERSONAL_CASE_MARKER_PHRASES);
  if (hasPersonalMarker) return true;

  const hasEducationalMarker = hasAnyArabicPhrase(norm, EDUCATIONAL_GENERAL_PHRASES);
  if (hasEducationalMarker) return false;

  return hasAnyArabicPhrase(norm, AMBIGUOUS_PERSONAL_CASE_PHRASES);
}

export function extractArabicSearchKeywords(rawQuestion: string): string[] {
  const norm = normalizeArabicSearch(rawQuestion);
  if (!norm) return [];
  const rawTokens = norm.split(/\s+/).filter(Boolean);
  const kept: string[] = [];

  for (const rawTok of rawTokens) {
    if (ARABIC_STOPWORDS.has(rawTok)) continue;
    const stripped = stripSafeArabicPrefix(rawTok);
    if (ARABIC_STOPWORDS.has(stripped)) continue;
    if (stripped.length < 3 && !PROTECTED_SHORT_TERMS.has(stripped)) continue;
    // Skip pure generic words inside extracted list if we want clean keywords,
    // except keep them available only via extractTopicKeywords separation.
    if (GENERIC_NON_DECISIVE_TERMS.has(stripped) || GENERIC_NON_DECISIVE_TERMS.has(rawTok)) continue;
    kept.push(stripped);
  }

  return Array.from(new Set(kept)).slice(0, 8);
}

/**
 * Parses an explicit coordinate like "2:255" or "٢:٢٥٥" if present inside a question.
 */
export function parseVerseRefInQuestion(rawQuestion: string): { surah: number; ayah: number } | null {
  const normalizedDigits = rawQuestion.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  const m = normalizedDigits.match(/(?:^|\s|[^\d])(\d{1,3})\s*[:：]\s*(\d{1,3})(?:\s|$|[^\d])/);
  if (!m) return null;
  const surah = Number(m[1]);
  const ayah = Number(m[2]);
  if (surah < 1 || surah > 114 || ayah < 1 || ayah > 286) return null;
  return { surah, ayah };
}

interface KnownNamedQuranRef {
  phrases: string[];
  refs: Array<{ surah: number; ayah: number }>;
  noteAr: string;
}

/**
 * Well-known named verses and paired surahs recognized verbatim from the local Tanzil v1.1 bundle.
 * Checked via Unicode-safe `hasArabicPhrase` (no JS `\b`).
 */
const KNOWN_NAMED_QURAN_REFS: KnownNamedQuranRef[] = [
  {
    phrases: ['ايه الكرسي'],
    refs: [{ surah: 2, ayah: 255 }],
    noteAr: 'آية الكرسي (سورة البقرة: الآية 255)',
  },
  {
    phrases: ['ايه الدين'],
    refs: [{ surah: 2, ayah: 282 }],
    noteAr: 'آية الدَّين (سورة البقرة: الآية 282)',
  },
  {
    phrases: ['ايه الميراث', 'ايات المواريث', 'ايه المواريث', 'ايات الميراث'],
    refs: [
      { surah: 4, ayah: 11 },
      { surah: 4, ayah: 12 },
    ],
    noteAr: 'آيات المواريث (سورة النساء: الآيتان 11–12)',
  },
  {
    phrases: ['ايه النور'],
    refs: [{ surah: 24, ayah: 35 }],
    noteAr: 'آية النور (سورة النور: الآية 35)',
  },
  {
    phrases: ['ايه البر'],
    refs: [{ surah: 2, ayah: 177 }],
    noteAr: 'آية البر (سورة البقرة: الآية 177)',
  },
  {
    phrases: ['خواتيم سوره البقره', 'خواتيم البقره', 'امن الرسول'],
    refs: [
      { surah: 2, ayah: 285 },
      { surah: 2, ayah: 286 },
    ],
    noteAr: 'خواتيم سورة البقرة (الآيتان 285–286)',
  },
  {
    phrases: ['المعوذتين', 'المعوذتان'],
    refs: [
      { surah: 113, ayah: 1 },
      { surah: 114, ayah: 1 },
    ],
    noteAr: 'المعوذتان (سورة الفلق وسورة الناس)',
  },
];

export function resolveNamedQuranRefs(
  rawQuestion: string,
  surahs?: Array<{ number: number; name: string; englishName?: string; ayahs: Array<{ number: number }> }>,
): { refs: Array<{ surah: number; ayah: number }>; noteAr?: string } {
  const norm = normalizeArabicSearch(rawQuestion);
  if (!norm) return { refs: [] };

  // 1) Famous named verses (آية الكرسي، آية الميراث، المعوذتان...)
  for (const item of KNOWN_NAMED_QURAN_REFS) {
    if (hasAnyArabicPhrase(norm, item.phrases)) {
      return { refs: item.refs, noteAr: item.noteAr };
    }
  }

  // 2) Exact coordinate 2:255 or ٢:٢٥٥
  const directCoord = parseVerseRefInQuestion(rawQuestion);
  if (directCoord) {
    return { refs: [directCoord] };
  }

  // 3) Surah name lookup against the verified Tanzil surah list (e.g. "سورة الإخلاص", "الفاتحة", "سورة البقرة آية 255")
  if (surahs && surahs.length > 0) {
    const ayahNumMatch = norm.match(/(?:^|\s)(?:ايه|رقم)\s+(\d{1,3})(?:\s|$)/);
    const explicitAyahNum = ayahNumMatch ? Number(ayahNumMatch[1]) : null;
    const mentionsSurahWord = hasArabicPhrase(norm, 'سوره');

    const famousStandaloneSurahs = new Set([
      'الفاتحه', 'الاخلاص', 'الفلق', 'الناس', 'الكهف', 'الملك', 'يس', 'الرحمن', 'الواقعه',
      'الكوثر', 'العصر', 'القدر', 'الضحي', 'الشرح', 'التين', 'البقره', 'ال عمران',
    ]);

    for (const s of surahs) {
      const cleanSurahName = normalizeArabicSearch(s.name).replace(/^سوره\s+/, '').trim();
      if (!cleanSurahName) continue;
      const bareSurahName = cleanSurahName.replace(/^ال/, '');
      const hasFullMatch =
        hasArabicPhrase(norm, `سوره ${cleanSurahName}`) ||
        hasArabicPhrase(norm, `سوره ${bareSurahName}`) ||
        (famousStandaloneSurahs.has(cleanSurahName) && hasArabicPhrase(norm, cleanSurahName));

      if (!hasFullMatch) continue;
      if (!mentionsSurahWord && !famousStandaloneSurahs.has(cleanSurahName)) continue;

      if (explicitAyahNum && s.ayahs.some((a) => a.number === explicitAyahNum)) {
        return { refs: [{ surah: s.number, ayah: explicitAyahNum }], noteAr: `${s.name} — الآية ${explicitAyahNum}` };
      }

      const count = s.ayahs.length <= 7 ? s.ayahs.length : 1;
      const refs = s.ayahs.slice(0, count).map((a) => ({ surah: s.number, ayah: a.number }));
      return { refs, noteAr: `${s.name}` };
    }
  }

  return { refs: [] };
}

export interface LocalLibrarySearchResult {
  verses: VerifiedVerseEvidence[];
  hadiths: HadithEvidence[];
  tajweed: LocalTajweedMatch[];
  knowledgeMatch?: IslamicKnowledgeEntry;
  knowledgeScore?: number;
  usedOnlineCache: boolean;
  /** True only when at least one result passed the strict topical relevance gate. */
  passedRelevanceGate: boolean;
  /** True when the question directly named a verified surah/ayah/verse coordinate or matched a Tajweed unit directly. */
  hasDirectReference: boolean;
  /** True when the verified local library already provides a complete standalone answer without needing external search. */
  hasCompleteLocalAnswer?: boolean;
  /** Optional description of a matched named reference (e.g. آية الكرسي). */
  directReferenceNote?: string;
  /** True when the question asks for a fiqh ruling that requires an authoritative fatwa source. */
  isFiqhRulingQuestion: boolean;
}

/**
 * Searches the verified local library FIRST with a strict Relevance Gate:
 * 1) Direct named Quran references (آية الكرسي, سورة الإخلاص, الفاتحة, 2:255...)
 * 2) Local verified Tajweed lessons — ONLY when explicit Tajweed terms appear
 * 3) SHA-256 verified Tanzil Uthmani v1.1 Quran bundle (exact whole-word + Uthmani alias match)
 * 4) Optional Muyassar Tafsir snippet for matched verses when online/cached
 * 5) Optional single-section Hadith collections (Nawawi & Qudsi) with whole-word match when online/cached
 *
 * Strictly ignores `pending_review` kids items and NEVER returns unrelated substring matches.
 */
export async function searchLocalIslamicLibrary(
  rawQuestion: string,
  options?: { isOnline?: boolean },
): Promise<LocalLibrarySearchResult> {
  const normQuestion = normalizeArabicSearch(rawQuestion);
  const topicKeywords = extractArabicSearchKeywords(rawQuestion);
  const isFiqhRulingQuestion = hasAnyArabicPhrase(normQuestion, FIQH_RULING_WORDS);
  const isOnline = options?.isOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true);

  const verses: VerifiedVerseEvidence[] = [];
  const hadiths: HadithEvidence[] = [];
  const tajweed: LocalTajweedMatch[] = [];
  let usedOnlineCache = false;
  let hasDirectReference = false;
  let hasCompleteLocalAnswer = false;
  let directReferenceNote: string | undefined;
  let knowledgeMatch: IslamicKnowledgeEntry | undefined;
  let knowledgeScore = 0;

  const questionWordSet = buildNormalizedWordSet(normalizeQuestionForMatching(rawQuestion));
  const isTajweedQuestion =
    hasAnyArabicPhrase(normQuestion, [
      'تجويد', 'اظهار', 'ادغام', 'اخفاء', 'اقلاب', 'قلقله', 'مدود',
      'نون ساكنه', 'تنوين', 'ميم ساكنه', 'تفخيم', 'ترقيق', 'مخارج',
      'صفات الحروف', 'غنه', 'احكام الراء', 'احكام النون', 'احكام الميم',
    ]) || Array.from(TAJWEED_DOMAIN_TERMS).some((term) => term.length >= 4 && questionWordSet.has(term));

  // 0) Structured verified Islamic knowledge base (basic core topics: Pillars, Iman, Wudu, Prayer, Essentials)
  // Suppress if explicitly asking about Tajweed rules or a named specific Quran verse (like آية الكرسي)
  const kbMatches = isTajweedQuestion ? [] : matchIslamicKnowledgeBase(rawQuestion);
  const topKb = kbMatches[0];
  if (topKb) {
    knowledgeMatch = topKb.entry;
    knowledgeScore = topKb.score;
    hasDirectReference = true;
    hasCompleteLocalAnswer = true;
    directReferenceNote = topKb.entry.titleAr;

    for (const h of topKb.entry.hadithRefs) {
      hadiths.push({
        bookName: h.bookName,
        hadithNumber: h.hadithNumber,
        text: h.text,
        grade: h.grade,
        gradeSource: h.gradeSource,
        verifiedFromLibrary: true,
      });
    }
  }

  // 1) Local Tajweed lessons — ONLY for explicit Tajweed questions (prevents hijacking fiqh/ibadah questions!)
  if (isTajweedQuestion && topicKeywords.length > 0) {
    const scoredLessons = FULL_TAJWEED_LESSONS.map((lesson) => {
      const lessonWords = buildNormalizedWordSet(`${lesson.title} ${lesson.summary} ${lesson.keyPoints.join(' ')}`);
      const titleWords = buildNormalizedWordSet(lesson.title);
      let score = 0;
      let matchedCount = 0;
      for (const kw of topicKeywords) {
        if (titleWords.has(kw)) {
          score += 4;
          matchedCount += 1;
        } else if (lessonWords.has(kw)) {
          score += 1;
          matchedCount += 1;
        }
      }
      return { lesson, score, matchedCount };
    })
      .filter((x) => (x.matchedCount >= 2 && x.score >= 4) || (topicKeywords.length === 1 && x.score >= 4))
      .sort((a, b) => b.score - a.score)
      .slice(0, 2);

    for (const s of scoredLessons) {
      tajweed.push({
        id: s.lesson.id,
        title: s.lesson.title,
        summary: s.lesson.summary,
        keyPoints: s.lesson.keyPoints,
        sourceRef: s.lesson.sourceRef,
      });
    }
    if (tajweed.length > 0) {
      hasDirectReference = true;
      hasCompleteLocalAnswer = true;
    }
  }

  // 2) SHA-256 verified Tanzil Uthmani v1.1 Quran bundle (exact verbatim verses)
  try {
    const quran = await loadVerifiedQuran();
    const namedMatch = resolveNamedQuranRefs(rawQuestion, quran.bundle.surahs);

    // If a knowledge base entry matched, hydrate its exact Quran references verbatim from Tanzil
    if (knowledgeMatch && knowledgeMatch.quranRefs.length > 0) {
      for (const ref of knowledgeMatch.quranRefs) {
        const surah = quran.bundle.surahs.find((s) => s.number === ref.surah);
        const ayah = surah?.ayahs.find((a) => a.number === ref.ayah);
        if (surah && ayah && !verses.some((v) => v.surahNumber === surah.number && v.ayahNumber === ayah.number)) {
          verses.push({
            surahNumber: surah.number,
            surahName: surah.name,
            ayahNumber: ayah.number,
            text: ayah.text,
            sourceLabel: `${quran.manifest.sourceName} v${quran.manifest.version} (${quran.manifest.narration})`,
            verifiedFromBundle: true,
          });
        }
      }
    } else if (namedMatch.refs.length > 0) {
      hasDirectReference = true;
      directReferenceNote = namedMatch.noteAr;
      for (const ref of namedMatch.refs) {
        const surah = quran.bundle.surahs.find((s) => s.number === ref.surah);
        const ayah = surah?.ayahs.find((a) => a.number === ref.ayah);
        if (surah && ayah && !verses.some((v) => v.surahNumber === surah.number && v.ayahNumber === ayah.number)) {
          verses.push({
            surahNumber: surah.number,
            surahName: surah.name,
            ayahNumber: ayah.number,
            text: ayah.text,
            sourceLabel: `${quran.manifest.sourceName} v${quran.manifest.version} (${quran.manifest.narration})`,
            verifiedFromBundle: true,
          });
        }
      }
    }

    // Whole-word keyword search ONLY when no direct named verse or knowledge entry already matched
    // AND there is at least one real non-generic topic keyword.
    if (!knowledgeMatch && verses.length === 0 && topicKeywords.length > 0) {
      const matches: Array<{
        surahNumber: number;
        surahName: string;
        ayahNumber: number;
        text: string;
        matchedTopics: number;
        score: number;
      }> = [];

      const minTopicMatches = topicKeywords.length >= 2 ? 2 : 1;

      for (const surah of quran.bundle.surahs) {
        for (const ayah of surah.ayahs) {
          const ayahWords = buildNormalizedWordSet(ayah.text);
          let matchedTopics = 0;
          let exactBonus = 0;
          for (const kw of topicKeywords) {
            if (termMatchesWordSet(kw, ayahWords)) {
              matchedTopics += 1;
              if (ayahWords.has(kw)) exactBonus += 1;
            }
          }
          if (matchedTopics >= minTopicMatches) {
            let contextBonus = 0;
            // Disambiguate intentional killing of a believer (4:93) ahead of hunting game in Ihram (5:95)
            if (topicKeywords.includes('قتل') && topicKeywords.includes('عمد')) {
              if (ayahWords.has('مؤمنا') || ayahWords.has('نفسا')) contextBonus += 8;
              if (ayahWords.has('صيد')) contextBonus -= 10;
            }
            matches.push({
              surahNumber: surah.number,
              surahName: surah.name,
              ayahNumber: ayah.number,
              text: ayah.text,
              matchedTopics,
              score: matchedTopics * 10 + exactBonus + contextBonus,
            });
          }
        }
      }

      matches.sort((a, b) => b.score - a.score || a.surahNumber - b.surahNumber || a.ayahNumber - b.ayahNumber);

      for (const m of matches.slice(0, topicKeywords.includes('صدقه') ? 2 : 3)) {
        if (verses.some((v) => v.surahNumber === m.surahNumber && v.ayahNumber === m.ayahNumber)) continue;
        verses.push({
          surahNumber: m.surahNumber,
          surahName: m.surahName,
          ayahNumber: m.ayahNumber,
          text: m.text,
          sourceLabel: `${quran.manifest.sourceName} v${quran.manifest.version} (${quran.manifest.narration})`,
          verifiedFromBundle: true,
        });
      }

      // If the user explicitly asked about charity alongside honoring parents (dual topic),
      // include one direct charity verse (e.g. 2:271) so both halves of the question are addressed.
      if (verses.length > 0 && verses.length < 3 && topicKeywords.includes('صدقه')) {
        for (const surah of quran.bundle.surahs) {
          for (const ayah of surah.ayahs) {
            if (verses.some((v) => v.surahNumber === surah.number && v.ayahNumber === ayah.number)) continue;
            const ayahWords = buildNormalizedWordSet(ayah.text);
            if (termMatchesWordSet('صدقه', ayahWords) && ayahWords.has('خير')) {
              verses.push({
                surahNumber: surah.number,
                surahName: surah.name,
                ayahNumber: ayah.number,
                text: ayah.text,
                sourceLabel: `${quran.manifest.sourceName} v${quran.manifest.version} (${quran.manifest.narration})`,
                verifiedFromBundle: true,
              });
              break;
            }
          }
          if (verses.length >= 3) break;
        }
      }
    }

    // Optional Tafsir snippet for top verse (only if online or already cached by SW)
    if (verses.length > 0 && isOnline && !knowledgeMatch) {
      const top = verses[0];
      try {
        const tafsir = await fetchSurahTafsir('ar-tafsir-muyassar', top.surahNumber);
        const entry = tafsir.entries[top.ayahNumber];
        if (entry) {
          top.tafsirSnippet = entry;
          top.tafsirSourceName = 'التفسير الميسر (مجمع الملك فهد)';
          usedOnlineCache = true;
        }
      } catch {
        // Offline or unreachable — keep verbatim verse without failing
      }
    }
  } catch {
    // Quran loader handles integrity errors strictly elsewhere
  }

  // 3) Single-section Hadith collections (Nawawi & Qudsi) — strict whole-word relevance matching
  if (topicKeywords.length > 0 && isOnline && !hasDirectReference) {
    const minHadithTopics = topicKeywords.length >= 2 ? 2 : 1;
    for (const colId of ['nawawi', 'qudsi']) {
      const col = getHadithCollection(colId);
      if (!col || !col.singleSection) continue;
      try {
        const items = await fetchAllCollectionHadiths(col);
        usedOnlineCache = true;
        const scored = items
          .map((item) => {
            const words = buildNormalizedWordSet(item.text);
            let score = 0;
            for (const kw of topicKeywords) {
              if (termMatchesWordSet(kw, words)) score += 1;
            }
            return { item, score };
          })
          .filter((x) => x.score >= minHadithTopics)
          .sort((a, b) => b.score - a.score)
          .slice(0, colId === 'nawawi' ? 2 : 1);

        for (const s of scored) {
          const gradesFormatted = s.item.grades?.length
            ? s.item.grades.map((g) => formatGradeAr(g)).join(' · ')
            : undefined;
          hadiths.push({
            bookName: col.nameAr,
            hadithNumber: s.item.hadithnumber,
            text: s.item.text,
            grade: gradesFormatted,
            gradeSource: gradesFormatted ? 'كما ورد في المصدر المعتمد' : undefined,
            hasEmptyRefMarker: hasEmptyHadithRefMarker(s.item.text),
            verifiedFromLibrary: true,
          });
        }
      } catch {
        // Skip silently when offline/unreachable
      }
    }
  }

  const passedRelevanceGate =
    hasDirectReference || Boolean(knowledgeMatch) || verses.length > 0 || hadiths.length > 0 || tajweed.length > 0;

  return {
    verses,
    hadiths,
    tajweed,
    knowledgeMatch,
    knowledgeScore,
    usedOnlineCache,
    passedRelevanceGate,
    hasDirectReference,
    hasCompleteLocalAnswer,
    directReferenceNote,
    isFiqhRulingQuestion,
  };
}

/**
 * Filters and normalizes source links so ONLY valid allowed official URLs are shown as trusted sources.
 */
export function filterTrustedScholarLinks(links: ScholarSourceLink[]): ScholarSourceLink[] {
  const seen = new Set<string>();
  const clean: ScholarSourceLink[] = [];
  for (const link of links) {
    if (!link?.url || !isAllowedOfficialUrl(link.url)) continue;
    if (seen.has(link.url)) continue;
    seen.add(link.url);
    const site = getOfficialSiteByUrl(link.url);
    clean.push({
      title: link.title?.trim() || site?.nameAr || 'مصدر رسمي موثوق',
      url: link.url,
      siteName: link.siteName?.trim() || site?.nameAr || 'مصدر إسلامي رسمي',
      note: link.note?.trim() || undefined,
    });
  }
  return clean;
}

export const RELIGIOUS_QA_DISCLAIMER =
  'هذا العرض إرشاد تعليمي وبحثي يجمع النصوص من المصادر الموثقة المذكورة أعلاه، وليس فتوى شرعية مستقلة. في المسائل الشخصية والمعقدة يُرجى الرجوع إلى دار الإفتاء أو عالم مؤهل.';

/**
 * Builds an honest local-only fallback answer when offline or when external search is unavailable.
 * Never upgrades confidence to `verified_local` unless the Relevance Gate truly passed AND the evidence
 * genuinely answers the question type (never presenting a bare keyword hit as a fiqh fatwa).
 */
export function buildLocalFallbackAnswer(
  question: string,
  local: LocalLibrarySearchResult,
  reasonMessage?: string,
): ReligiousQaAnswer {
  const personal = isComplexPersonalQuestion(question);
  const normQ = normalizeArabicSearch(question);
  const mentionsExplicitQuranRef = hasArabicPhrase(normQ, 'في القران');
  const isUnansweredFiqhRuling =
    !personal &&
    !local.knowledgeMatch &&
    local.isFiqhRulingQuestion &&
    !mentionsExplicitQuranRef &&
    !(local.tajweed.length > 0 && local.hasDirectReference) &&
    !local.hasDirectReference;

  let shortAnswer = '';
  let simpleExplanation = '';
  let fiqhNote: string | undefined;
  let scholarViews: string[] = [];
  let confidence: AnswerConfidence = 'insufficient';

  if (personal) {
    confidence = 'personal_referral';
    shortAnswer =
      'هذا السؤال يتعلق بمسألة شخصية أو فقهية دقيقة لا يجوز الجزم بحكمها آليًا، وتحتاج إلى استفتاء عالم مؤهل أو جهة إفتاء رسمية.';
    simpleExplanation =
      'نعرض لك أدناه ما تيسّر من النصوص ذات الصلة في المكتبة الموثقة (إن وجدت)، مع روابط مباشرة لجهات الإفتاء الرسمية لتقديم سؤالك بتفاصيله الكاملة.';
  } else if (local.knowledgeMatch) {
    const kb = local.knowledgeMatch;
    confidence = 'verified_local';
    shortAnswer = kb.shortAnswer;
    const pointsBlock = kb.keyPoints.length > 0 ? `\n\nنقاط أساسية:\n${kb.keyPoints.map((p) => `• ${p}`).join('\n')}` : '';
    simpleExplanation = `${kb.simpleExplanation}${pointsBlock}`;
    fiqhNote = kb.fiqhNote;
    scholarViews = kb.sourceRefs.length > 0 ? kb.sourceRefs : [];
  } else if (local.tajweed.length > 0 && local.hasDirectReference) {
    confidence = 'verified_local';
    shortAnswer = local.tajweed[0].summary;
    simpleExplanation = `وُجدت مطابقة مباشرة في دروس التجويد الموثقة داخل المنصة (${local.tajweed[0].title}). يمكنك الاطلاع على النقاط الأساسية أدناه ومراجعة المصدر المذكور.`;
  } else if (local.hasDirectReference && local.verses.length > 0) {
    confidence = 'verified_local';
    const refLabel = local.directReferenceNote || `${local.verses[0].surahName} — الآية ${local.verses[0].ayahNumber}`;
    const asksVirtue = hasAnyArabicPhrase(normQ, ['فضل', 'فضائل']);
    shortAnswer = asksVirtue
      ? `تم العثور على النص الأصلي الموثق لـ ${refLabel} من مصحف Tanzil المعتمد، ولم يتوفر حاليًا مصدر خارجي متحقَّق منه لنقل أحاديث الفضائل المرتبطة بها.`
      : `تم العثور على النص الأصلي الموثق لـ ${refLabel} من مصحف Tanzil المعتمد${local.verses[0].tafsirSnippet ? ' مع تفسيرها الميسر' : ''}.`;
    simpleExplanation = asksVirtue
      ? 'نعرض لك الآية بنصها الأصلي الموثق أدناه (وتفسيرها إن توفر)، دون اختراع أو نقل أي حديث عن الفضائل دون مصدر موثق.'
      : 'تُعرض الآيات بنصوصها الأصلية الموثقة أدناه ويمكنك فتح التفسير التفصيلي من الرابط المباشر أسفل الآية.';
  } else if (isUnansweredFiqhRuling) {
    confidence = 'insufficient';
    shortAnswer =
      'لم يتم العثور محليًا على فتوى موثقة تجيب بدقة عن هذا الحكم الفقهي.';
    simpleExplanation =
      'حرصًا على الأمانة العلمية، لا نستنبط أحكامًا فقهية خاصة أو نعرض نصوصًا عامة على أنها فتوى مؤكدة. يمكنك مراجعة المصادر الرسمية المعتمدة بالأسفل للوصول إلى الفتوى الدقيقة.';
  } else if (local.passedRelevanceGate && (local.verses.length > 0 || local.hadiths.length > 0)) {
    confidence = 'verified_local';
    shortAnswer = mentionsExplicitQuranRef
      ? 'تم العثور على آية قرآنية ذات صلة مباشرة بسؤالك بنصها الأصلي الموثق.'
      : 'عُثر على نصوص قرآنية أو أحاديث مرتبطة مباشرة بموضوع سؤالك داخل المكتبة المعتمدة.';
    simpleExplanation =
      'نعرض لك الأدلة المرتبطة أدناه بنصوصها الأصلية ومصادرها، مع إتاحة روابط الجهات الرسمية للتوسع أو الاستفتاء التفصيلي.';
  } else {
    confidence = 'insufficient';
    shortAnswer =
      'لم نجد حاليًا مصدرًا موثوقًا مرتبطًا مباشرة بسؤالك.';
    simpleExplanation =
      'حرصًا على الأمانة العلمية، لا نعرض إجابة تخمينية أو نصوصًا غير مرتبطة بموضوع السؤال. يمكنك إعادة صياغة السؤال بكلمات أوضح (مثل ذكر اسم السورة أو العبادة المحددة)، أو البحث مباشرة في المصادر الرسمية المعتمدة بالأسفل.';
  }

  const showEvidence = local.passedRelevanceGate && !isUnansweredFiqhRuling;

  return {
    question: question.trim(),
    shortAnswer,
    simpleExplanation,
    fiqhNote,
    quranEvidence: showEvidence ? local.verses : [],
    hadithEvidence: showEvidence ? local.hadiths : [],
    scholarViews,
    tajweedMatches: showEvidence ? local.tajweed : [],
    sources: [],
    videos: [],
    confidence,
    isPersonalComplex: personal,
    externalSearchUsed: false,
    externalSearchNote: reasonMessage,
    disclaimer: RELIGIOUS_QA_DISCLAIMER,
    answeredAtIso: new Date().toISOString(),
  };
}

const ASK_CLIENT_TIMEOUT_MS = 17_000;
const ASK_DEFAULT_429_COOLDOWN_MS = 2 * 60_000;
const ASK_HISTORY_MAX_AGE_MS = 7 * 24 * 60 * 60_000;
let askClientCooldownUntil = 0;

export function getAskExternalCooldownRemainingMs(now = Date.now()): number {
  return Math.max(0, askClientCooldownUntil - now);
}

export function resetAskExternalCooldown(): void {
  askClientCooldownUntil = 0;
}

/**
 * Sends question to the dedicated server endpoint `POST /api/ask-religion` when available.
 * Never touches `/api/assistant`. Always falls back safely to local verified library on error/offline.
 * Never upgrades `insufficient` server replies to `verified_local` without real relevance verification.
 */
export async function askReligiousQuestion(
  rawQuestion: string,
  options?: { isOnline?: boolean; timeoutMs?: number },
): Promise<ReligiousQaAnswer> {
  const question = rawQuestion.trim();
  const isOnline = options?.isOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true);
  const timeoutMs = options?.timeoutMs ?? ASK_CLIENT_TIMEOUT_MS;
  const local = await searchLocalIslamicLibrary(question, { isOnline });
  const personal = isComplexPersonalQuestion(question);

  // 1 & 2: If the verified local library already provides a complete direct answer
  // (e.g., Pillars of Islam/Iman, Wudu, Prayer, Tajweed lesson, core essentials),
  // return it immediately WITHOUT calling external search and WITHOUT any failure banner.
  if (!personal && local.hasCompleteLocalAnswer) {
    return buildLocalFallbackAnswer(question, local, undefined);
  }

  if (!isOnline) {
    return buildLocalFallbackAnswer(
      question,
      local,
      'لا يوجد اتصال بالإنترنت حاليًا؛ تم البحث في المكتبة المحلية الموثقة فقط وتعذّر البحث الخارجي.',
    );
  }

  // Client-side cooldown after a recent HTTP 429 so repeated questions fall back immediately
  if (Date.now() < askClientCooldownUntil) {
    return buildLocalFallbackAnswer(
      question,
      local,
      'خدمة البحث الخارجي غير متاحة مؤقتًا بسبب تجاوز الحصة المجانية؛ تم عرض الأدلة المحلية الموثقة المرتبطة بسؤالك فقط.',
    );
  }

  try {
    const controller = new AbortController();
    const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
    let res: Response;
    try {
      res = await fetch('/api/ask-religion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          question,
          isPersonalComplex: personal,
          localVerses: local.passedRelevanceGate
            ? local.verses.map((v) => ({
                surahNumber: v.surahNumber,
                ayahNumber: v.ayahNumber,
              }))
            : [],
        }),
      });
    } finally {
      globalThis.clearTimeout(timer);
    }

    if (res.status === 404 || res.status === 405) {
      return buildLocalFallbackAnswer(
        question,
        local,
        'البحث الخارجي المباشر غير مفعّل في هذا الرابط حاليًا. تم عرض نتائج المكتبة الموثقة مع روابط مباشرة لجهات الإفتاء الرسمية.',
      );
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return buildLocalFallbackAnswer(
        question,
        local,
        'تعذّر الوصول لخدمة البحث الخارجي حاليًا. تم عرض نتائج المكتبة الموثقة مع روابط مباشرة للجهات الرسمية.',
      );
    }

    const data = (await res.json()) as Partial<ReligiousQaAnswer> & {
      error?: string;
      retryAfterSeconds?: number;
      code?: string;
    };

    if (res.status === 429) {
      const retrySec = Number(data.retryAfterSeconds);
      const cooldownMs =
        Number.isFinite(retrySec) && retrySec > 0
          ? Math.min(5 * 60_000, Math.max(10_000, retrySec * 1000))
          : ASK_DEFAULT_429_COOLDOWN_MS;
      askClientCooldownUntil = Date.now() + cooldownMs;
      return buildLocalFallbackAnswer(
        question,
        local,
        data.error ||
          'خدمة البحث الخارجي غير متاحة مؤقتًا بسبب تجاوز الحصة المجانية؛ تم عرض الأدلة المحلية الموثقة المرتبطة بسؤالك فقط.',
      );
    }

    if (!res.ok) {
      return buildLocalFallbackAnswer(
        question,
        local,
        data.error || 'تعذّر إتمام البحث الخارجي مؤقتًا؛ تم عرض الأدلة المحلية الموثقة المتاحة.',
      );
    }

    const trustedSources = filterTrustedScholarLinks(Array.isArray(data.sources) ? data.sources : []);
    const verifiedVideos = (Array.isArray(data.videos) ? data.videos : []).filter(
      (vid) => vid && vid.verifiedByOEmbed && vid.url && vid.title && vid.channelName,
    );

    // If server returned `insufficient` without any verified external sources,
    // use the strict Phase 1 local fallback evaluator so unrelated/fiqh hits never slip through.
    if (!personal && data.confidence === 'insufficient' && trustedSources.length === 0) {
      return buildLocalFallbackAnswer(
        question,
        local,
        typeof data.externalSearchNote === 'string' && data.externalSearchNote.trim()
          ? data.externalSearchNote.trim()
          : 'لم تتوفر نتائج موثقة كافية من المصادر الرسمية لهذا السؤال؛ تم التحقق من المكتبة المحلية فقط.',
      );
    }

    // Merge server-verified verbatim Quran verses with relevant local hits ONLY (deduped by surah:ayah)
    const verseMap = new Map<string, VerifiedVerseEvidence>();
    if (local.passedRelevanceGate) {
      for (const v of local.verses) {
        verseMap.set(`${v.surahNumber}:${v.ayahNumber}`, v);
      }
    }
    if (Array.isArray(data.quranEvidence)) {
      for (const v of data.quranEvidence) {
        if (!v || !v.verifiedFromBundle || !v.text) continue;
        const key = `${v.surahNumber}:${v.ayahNumber}`;
        const existing = verseMap.get(key);
        verseMap.set(key, existing ? { ...v, tafsirSnippet: existing.tafsirSnippet, tafsirSourceName: existing.tafsirSourceName } : v);
      }
    }

    // Merge Hadith evidence (library first only when relevant, then externally cited)
    const hadithSeen = new Set<string>();
    const mergedHadiths: HadithEvidence[] = [];
    const candidateHadiths = [
      ...(local.passedRelevanceGate ? local.hadiths : []),
      ...(Array.isArray(data.hadithEvidence) ? data.hadithEvidence : []),
    ];
    for (const h of candidateHadiths) {
      if (!h?.text || !h?.bookName) continue;
      const sig = `${h.bookName}:${h.hadithNumber ?? ''}:${h.text.slice(0, 40)}`;
      if (hadithSeen.has(sig)) continue;
      hadithSeen.add(sig);
      mergedHadiths.push(h);
    }

    // Strict confidence resolution: NEVER auto-upgrade server `insufficient` to `verified_local`
    // unless local search genuinely passed the Relevance Gate with direct/relevant non-fatwa evidence.
    let finalConfidence: AnswerConfidence = 'insufficient';
    if (personal || data.confidence === 'personal_referral') {
      finalConfidence = 'personal_referral';
    } else if (data.confidence === 'grounded_external' && trustedSources.length > 0) {
      finalConfidence = 'grounded_external';
    } else if (
      local.passedRelevanceGate &&
      (local.hasDirectReference || (!local.isFiqhRulingQuestion && (local.verses.length > 0 || local.hadiths.length > 0)))
    ) {
      finalConfidence = 'verified_local';
    } else {
      finalConfidence = 'insufficient';
    }

    return {
      question,
      shortAnswer:
        typeof data.shortAnswer === 'string' && data.shortAnswer.trim()
          ? data.shortAnswer.trim()
          : 'لم نجد حاليًا مصدرًا موثوقًا مرتبطًا مباشرة بسؤالك.',
      simpleExplanation:
        typeof data.simpleExplanation === 'string' && data.simpleExplanation.trim()
          ? data.simpleExplanation.trim()
          : '',
      fiqhNote: typeof data.fiqhNote === 'string' && data.fiqhNote.trim() ? data.fiqhNote.trim() : undefined,
      quranEvidence: Array.from(verseMap.values()),
      hadithEvidence: mergedHadiths,
      scholarViews: Array.isArray(data.scholarViews)
        ? data.scholarViews.filter((s) => typeof s === 'string' && s.trim().length > 0)
        : [],
      tajweedMatches: local.passedRelevanceGate ? local.tajweed : [],
      sources: trustedSources,
      videos: verifiedVideos,
      confidence: finalConfidence,
      isPersonalComplex: personal || Boolean(data.isPersonalComplex),
      externalSearchUsed: true,
      externalSearchNote:
        typeof data.externalSearchNote === 'string' && data.externalSearchNote.trim()
          ? data.externalSearchNote.trim()
          : undefined,
      disclaimer: RELIGIOUS_QA_DISCLAIMER,
      answeredAtIso: new Date().toISOString(),
    };
  } catch (err: unknown) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    return buildLocalFallbackAnswer(
      question,
      local,
      isTimeout
        ? 'انتهت مهلة البحث الخارجي المباشر؛ تم عرض الأدلة المحلية الموثقة المتوفرة فقط دون انتظار أطول.'
        : 'تعذّر إتمام البحث الخارجي حاليًا؛ تم عرض نتائج المكتبة الموثقة المتاحة مع روابط الجهات الرسمية.',
    );
  }
}

function isTrustworthyHistoryEntry(item: AskReligionHistoryItem, now = Date.now()): boolean {
  if (!item || typeof item !== 'object') return false;
  if (typeof item.id !== 'string' || !item.question || !item.answer) return false;
  // Never store or re-display failed / insufficient answers as cached results
  if (item.answer.confidence === 'insufficient') return false;
  if (item.answer.confidence === 'grounded_external' && (!Array.isArray(item.answer.sources) || item.answer.sources.length === 0)) {
    return false;
  }
  const ts = Date.parse(item.answer.answeredAtIso || '');
  if (!Number.isFinite(ts) || now - ts > ASK_HISTORY_MAX_AGE_MS) return false;
  return true;
}

export function loadAskHistory(uid?: string | null): AskReligionHistoryItem[] {
  try {
    const storage = (globalThis as { localStorage?: Storage }).localStorage;
    if (!storage) return [];
    const raw = storage.getItem(getScopedStorageKey(HISTORY_STORAGE_KEY, uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is AskReligionHistoryItem => isTrustworthyHistoryEntry(x as AskReligionHistoryItem))
      .slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

export function saveAskHistoryItem(
  question: string,
  answer: ReligiousQaAnswer,
  uid?: string | null,
): AskReligionHistoryItem[] {
  const existing = loadAskHistory(uid);
  const cleanQuestion = question.trim();
  const storage = (globalThis as { localStorage?: Storage }).localStorage;
  const key = getScopedStorageKey(HISTORY_STORAGE_KEY, uid);

  // Never persist `insufficient` or failed/unverified answers into localStorage cache/history
  const item: AskReligionHistoryItem = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    question: cleanQuestion,
    answer,
  };
  if (!isTrustworthyHistoryEntry(item)) {
    const cleaned = existing.filter((x) => x.question !== cleanQuestion);
    if (cleaned.length !== existing.length) {
      try {
        storage?.setItem(key, JSON.stringify(cleaned));
      } catch {
        // Ignore storage quota issues safely
      }
    }
    return cleaned;
  }

  const deduped = existing.filter((x) => x.question !== cleanQuestion);
  const next = [item, ...deduped].slice(0, MAX_HISTORY_ITEMS);
  try {
    storage?.setItem(key, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues safely
  }
  return next;
}

export function clearAskHistory(uid?: string | null): void {
  try {
    window.localStorage.removeItem(getScopedStorageKey(HISTORY_STORAGE_KEY, uid));
  } catch {
    // Ignore storage errors
  }
}

export function formatAnswerAsPlainText(answer: ReligiousQaAnswer, referralSites: TrustedOfficialSite[] = []): string {
  const parts: string[] = [];
  parts.push(`السؤال: ${answer.question}`);
  parts.push('');
  parts.push(`الإجابة المختصرة:\n${answer.shortAnswer}`);
  if (answer.simpleExplanation) {
    parts.push('');
    parts.push(`الشرح المبسط:\n${answer.simpleExplanation}`);
  }
  if (answer.fiqhNote) {
    parts.push('');
    parts.push(`تنويه فقهي:\n${answer.fiqhNote}`);
  }
  if (answer.quranEvidence.length > 0) {
    parts.push('');
    parts.push('الأدلة من القرآن الكريم:');
    for (const v of answer.quranEvidence) {
      parts.push(`- ﴿${v.text}﴾ [${v.surahName}: ${v.ayahNumber}] (${v.sourceLabel})`);
    }
  }
  if (answer.hadithEvidence.length > 0) {
    parts.push('');
    parts.push('الأدلة من السنة النبوية:');
    for (const h of answer.hadithEvidence) {
      const ref = h.hadithNumber ? `رقم ${h.hadithNumber}` : 'رقم غير محدد';
      const grade = h.grade ? ` · الدرجة: ${h.grade}` : ' · الدرجة: غير مرفقة في المصدر';
      parts.push(`- «${h.text}» [${h.bookName}، ${ref}${grade}]`);
    }
  }
  if (answer.scholarViews.length > 0) {
    parts.push('');
    parts.push('أقوال العلماء:');
    for (const s of answer.scholarViews) {
      parts.push(`- ${s}`);
    }
  }
  if (answer.sources.length > 0) {
    parts.push('');
    parts.push('المصادر والمراجع:');
    for (const src of answer.sources) {
      parts.push(`- ${src.title} (${src.siteName}): ${src.url}`);
    }
  } else if (referralSites.length > 0) {
    parts.push('');
    parts.push('روابط البحث الرسمية:');
    for (const site of referralSites.slice(0, 3)) {
      parts.push(`- ${site.nameAr}: ${site.homepageUrl}`);
    }
  }
  if (answer.videos.length > 0) {
    parts.push('');
    parts.push('فيديوهات موثقة ذات صلة:');
    for (const vid of answer.videos) {
      parts.push(`- ${vid.title} — ${vid.channelName}: ${vid.url}`);
    }
  }
  parts.push('');
  parts.push(`تنويه: ${answer.disclaimer}`);
  return parts.join('\n');
}
