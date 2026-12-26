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

const ARABIC_STOPWORDS = new Set([
  'ما', 'هو', 'هي', 'هم', 'من', 'في', 'عن', 'على', 'إلى', 'الى', 'مع', 'هل', 'كيف', 'لماذا', 'متى', 'أين', 'اين',
  'كم', 'أي', 'اي', 'حكم', 'ماهو', 'ماهي', 'ان', 'أن', 'إن', 'كان', 'يكون', 'التي', 'الذي', 'الذين', 'هذا',
  'هذه', 'ذلك', 'تلك', 'بين', 'بعد', 'قبل', 'عند', 'لدى', 'أو', 'او', 'ثم', 'حتى', 'كل', 'بعض', 'غير', 'دون',
  'الاسلام', 'الإسلام', 'دين', 'الدين', 'سؤال', 'أريد', 'اريد', 'اعرف', 'أعرف', 'قول', 'القران', 'القرآن',
  'السنة', 'سنة', 'الحديث', 'حديث', 'شريعة', 'شرع', 'معنى', 'تفسير', 'يجوز', 'حلال', 'حرام',
]);

const COMPLEX_PERSONAL_PATTERNS: RegExp[] = [
  /طلاق|طلقت|خلع|عدة\s+الطلاق|رجعة|يمين\s+الطلاق|ظهار/,
  /ميراث|تركة|ورثة|وصية|تقسيم\s+الميراث|قسمة\s+التركة/,
  /رضاع|أخوة\s+في\s+الرضاعة|محارم\s+بالرضاع/,
  /قتل|دية|قصاص|إسقاط\s+الجنين|إجهاض|اجهاض/,
  /زواج\s+عرفي|نكاح\s+سري|ولي\s+المرأة|عقد\s+زواج|مهر.*خلاف/,
  /قرض.*بنك|فائدة\s+بنكية|تمويل\s+عقاري|بورصة|عملات\s+رقمية|أسهم\s+شركة/,
  /نذر.*لم|كفارة.*يمين|كفارة\s+الظهار/,
  /شراكة|نزاع\s+مالي|خلاف\s+مع\s+(زوج|زوجة|أب|أم|أخ)/,
];

/**
 * Detects personal, legal, or high-stakes fatwa queries that MUST be referred to a qualified mufti.
 */
export function isComplexPersonalQuestion(rawQuestion: string): boolean {
  const norm = normalizeArabicSearch(rawQuestion);
  return COMPLEX_PERSONAL_PATTERNS.some((re) => re.test(norm) || re.test(rawQuestion));
}

export function extractArabicSearchKeywords(rawQuestion: string): string[] {
  const norm = normalizeArabicSearch(rawQuestion);
  const tokens = norm
    .split(/\s+/)
    .map((t) => t.replace(/^(وال|بال|كال|فال|لل|ال)/, '').trim())
    .filter((t) => t.length >= 3 && !ARABIC_STOPWORDS.has(t) && !ARABIC_STOPWORDS.has(`ال${t}`));
  return Array.from(new Set(tokens)).slice(0, 6);
}

/**
 * Parses an explicit coordinate like "2:255" or "٢:٢٥٥" if present inside a question.
 */
export function parseVerseRefInQuestion(rawQuestion: string): { surah: number; ayah: number } | null {
  const normalizedDigits = rawQuestion.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  const m = normalizedDigits.match(/(?:^|\s)(\d{1,3})\s*[:：]\s*(\d{1,3})(?:\s|$|[؟.,])/);
  if (!m) return null;
  const surah = Number(m[1]);
  const ayah = Number(m[2]);
  if (surah < 1 || surah > 114 || ayah < 1 || ayah > 286) return null;
  return { surah, ayah };
}

export interface LocalLibrarySearchResult {
  verses: VerifiedVerseEvidence[];
  hadiths: HadithEvidence[];
  tajweed: LocalTajweedMatch[];
  usedOnlineCache: boolean;
}

/**
 * Searches the verified local library FIRST:
 * 1) SHA-256 verified Tanzil Uthmani v1.1 Quran bundle (exact verbatim text)
 * 2) Local verified Tajweed lessons (8 units)
 * 3) Optional single-section Hadith collections (Nawawi & Qudsi) if online/cached
 * 4) Optional Muyassar Tafsir snippet for matched verses if online/cached
 *
 * Strictly ignores `pending_review` kids items.
 */
export async function searchLocalIslamicLibrary(
  rawQuestion: string,
  options?: { isOnline?: boolean },
): Promise<LocalLibrarySearchResult> {
  const keywords = extractArabicSearchKeywords(rawQuestion);
  const directCoord = parseVerseRefInQuestion(rawQuestion);
  const normQuestion = normalizeArabicSearch(rawQuestion);
  const isOnline = options?.isOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true);

  const verses: VerifiedVerseEvidence[] = [];
  const hadiths: HadithEvidence[] = [];
  const tajweed: LocalTajweedMatch[] = [];
  let usedOnlineCache = false;

  // 1) Local Tajweed lessons (always offline)
  const isTajweedLike = /تجويد|إظهار|اظهار|إدغام|ادغام|إخفاء|اخفاء|إقلاب|اقلاب|قلقلة|قلقله|مد\s|مدود|نون\s+ساكنة|تنوين|ميم\s+ساكنة|تفخيم|ترقيق|مخارج|صفات\s+الحروف|غنة|راء/.test(
    rawQuestion,
  );
  if (isTajweedLike || keywords.length > 0) {
    const scoredLessons = FULL_TAJWEED_LESSONS.map((lesson) => {
      const hay = normalizeArabicSearch(`${lesson.title} ${lesson.summary} ${lesson.keyPoints.join(' ')}`);
      let score = 0;
      for (const kw of keywords) {
        if (hay.includes(kw)) score += 2;
      }
      if (isTajweedLike && score > 0) score += 1;
      return { lesson, score };
    })
      .filter((x) => x.score >= (isTajweedLike ? 2 : 4))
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
  }

  // 2) SHA-256 verified Tanzil Uthmani v1.1 Quran bundle (exact verbatim verses)
  try {
    const quran = await loadVerifiedQuran();
    if (directCoord) {
      const surah = quran.bundle.surahs.find((s) => s.number === directCoord.surah);
      const ayah = surah?.ayahs.find((a) => a.number === directCoord.ayah);
      if (surah && ayah) {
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

    if (verses.length < 3 && keywords.length > 0) {
      const matches: Array<{
        surahNumber: number;
        surahName: string;
        ayahNumber: number;
        text: string;
        score: number;
      }> = [];

      for (const surah of quran.bundle.surahs) {
        for (const ayah of surah.ayahs) {
          const normAyah = normalizeArabicSearch(ayah.text);
          let score = 0;
          for (const kw of keywords) {
            if (normAyah.includes(kw)) score += 1;
          }
          const minNeeded = keywords.length >= 2 ? 2 : 1;
          if (score >= minNeeded) {
            matches.push({
              surahNumber: surah.number,
              surahName: surah.name,
              ayahNumber: ayah.number,
              text: ayah.text,
              score: score + (normQuestion.length >= 6 && normAyah.includes(normQuestion) ? 2 : 0),
            });
          }
        }
      }

      matches.sort((a, b) => b.score - a.score || a.surahNumber - b.surahNumber);
      for (const m of matches.slice(0, 3)) {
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
    }

    // Optional Tafsir snippet for top verse (only if online or already cached by SW)
    if (verses.length > 0 && isOnline) {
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

  // 3) Single-section Hadith collections (Nawawi & Qudsi) — fast & safe when online/cached
  if (keywords.length > 0 && isOnline) {
    for (const colId of ['nawawi', 'qudsi']) {
      const col = getHadithCollection(colId);
      if (!col || !col.singleSection) continue;
      try {
        const items = await fetchAllCollectionHadiths(col);
        usedOnlineCache = true;
        const scored = items
          .map((item) => {
            const normText = normalizeArabicSearch(item.text);
            let score = 0;
            for (const kw of keywords) {
              if (normText.includes(kw)) score += 1;
            }
            return { item, score };
          })
          .filter((x) => x.score >= (keywords.length >= 2 ? 2 : 1))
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

  return { verses, hadiths, tajweed, usedOnlineCache };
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
 */
export function buildLocalFallbackAnswer(
  question: string,
  local: LocalLibrarySearchResult,
  reasonMessage: string,
): ReligiousQaAnswer {
  const personal = isComplexPersonalQuestion(question);
  const hasAnyEvidence =
    local.verses.length > 0 || local.hadiths.length > 0 || local.tajweed.length > 0;

  let shortAnswer = '';
  let simpleExplanation = '';
  let confidence: AnswerConfidence = hasAnyEvidence ? 'verified_local' : 'insufficient';

  if (personal) {
    confidence = 'personal_referral';
    shortAnswer =
      'هذا السؤال يتعلق بمسألة شخصية أو فقهية دقيقة لا يجوز الجزم بحكمها آليًا، وتحتاج إلى استفتاء عالم مؤهل أو جهة إفتاء رسمية.';
    simpleExplanation =
      'نعرض لك أدناه ما تيسّر من النصوص ذات الصلة في المكتبة الموثقة (إن وجدت)، مع روابط مباشرة لجهات الإفتاء الرسمية لتقديم سؤالك بتفاصيله الكاملة.';
  } else if (local.tajweed.length > 0) {
    shortAnswer = local.tajweed[0].summary;
    simpleExplanation = `وُجدت مطابقة مباشرة في دروس التجويد الموثقة داخل المنصة (${local.tajweed[0].title}). يمكنك الاطلاع على النقاط الأساسية أدناه ومراجعة المصدر المذكور.`;
  } else if (hasAnyEvidence) {
    shortAnswer =
      'عُثر على آيات أو أحاديث أو شروح ذات صلة داخل المكتبة الموثقة بالمنصة، ونعرضها لك بنصوصها الأصلية ومراجعها أدناه.';
    simpleExplanation =
      'لم يتوفر التحقق الخارجي المباشر حاليًا لجمع فتوى تفصيلية موثقة؛ لذا نكتفي بعرض الأدلة الأصلية الموجودة لدينا دون إضافة أو تخمين أي حكم غير موثق.';
  } else {
    shortAnswer = 'لا يتوفر حاليًا دليل كافٍ للتحقق من إجابة موثقة لهذا السؤال داخل المكتبة المحلية.';
    simpleExplanation =
      'حرصًا على الأمانة العلمية، لا تخمّن المنصة إجابة دينية دون مصدر موثوق. يمكنك البحث مباشرة في المصادر الرسمية المذكورة بالأسفل.';
  }

  return {
    question: question.trim(),
    shortAnswer,
    simpleExplanation,
    quranEvidence: local.verses,
    hadithEvidence: local.hadiths,
    scholarViews: [],
    tajweedMatches: local.tajweed,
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

/**
 * Sends question to the dedicated server endpoint `POST /api/ask-religion` when available.
 * Never touches `/api/assistant`. Always falls back safely to local verified library on error/offline.
 */
export async function askReligiousQuestion(
  rawQuestion: string,
  options?: { isOnline?: boolean },
): Promise<ReligiousQaAnswer> {
  const question = rawQuestion.trim();
  const isOnline = options?.isOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true);
  const local = await searchLocalIslamicLibrary(question, { isOnline });
  const personal = isComplexPersonalQuestion(question);

  if (!isOnline) {
    return buildLocalFallbackAnswer(
      question,
      local,
      'لا يوجد اتصال بالإنترنت حاليًا؛ تم البحث في المكتبة المحلية الموثقة فقط وتعذّر البحث الخارجي.',
    );
  }

  try {
    const controller = new AbortController();
    const timer = globalThis.setTimeout(() => controller.abort(), 35000);
    let res: Response;
    try {
      res = await fetch('/api/ask-religion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          question,
          isPersonalComplex: personal,
          localVerses: local.verses.map((v) => ({
            surahNumber: v.surahNumber,
            ayahNumber: v.ayahNumber,
          })),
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

    const data = (await res.json()) as Partial<ReligiousQaAnswer> & { error?: string };
    if (!res.ok) {
      return buildLocalFallbackAnswer(
        question,
        local,
        data.error || 'تعذّر إتمام البحث الخارجي مؤقتًا؛ تم عرض نتائج المكتبة الموثقة المتاحة.',
      );
    }

    // Merge server-verified verbatim Quran verses with local hits (deduped by surah:ayah)
    const verseMap = new Map<string, VerifiedVerseEvidence>();
    for (const v of local.verses) {
      verseMap.set(`${v.surahNumber}:${v.ayahNumber}`, v);
    }
    if (Array.isArray(data.quranEvidence)) {
      for (const v of data.quranEvidence) {
        if (!v || !v.verifiedFromBundle || !v.text) continue;
        const key = `${v.surahNumber}:${v.ayahNumber}`;
        const existing = verseMap.get(key);
        verseMap.set(key, existing ? { ...v, tafsirSnippet: existing.tafsirSnippet, tafsirSourceName: existing.tafsirSourceName } : v);
      }
    }

    // Merge Hadith evidence (library first, then cited)
    const hadithSeen = new Set<string>();
    const mergedHadiths: HadithEvidence[] = [];
    for (const h of [...local.hadiths, ...(Array.isArray(data.hadithEvidence) ? data.hadithEvidence : [])]) {
      if (!h?.text || !h?.bookName) continue;
      const sig = `${h.bookName}:${h.hadithNumber ?? ''}:${h.text.slice(0, 40)}`;
      if (hadithSeen.has(sig)) continue;
      hadithSeen.add(sig);
      mergedHadiths.push(h);
    }

    const trustedSources = filterTrustedScholarLinks(Array.isArray(data.sources) ? data.sources : []);
    const verifiedVideos = (Array.isArray(data.videos) ? data.videos : []).filter(
      (vid) => vid && vid.verifiedByOEmbed && vid.url && vid.title && vid.channelName,
    );

    return {
      question,
      shortAnswer:
        typeof data.shortAnswer === 'string' && data.shortAnswer.trim()
          ? data.shortAnswer.trim()
          : 'لم يتوفر ملخص موثق كافٍ لهذا السؤال.',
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
      tajweedMatches: local.tajweed,
      sources: trustedSources,
      videos: verifiedVideos,
      confidence: personal
        ? 'personal_referral'
        : data.confidence === 'grounded_external' && trustedSources.length > 0
          ? 'grounded_external'
          : data.confidence === 'verified_local' && (verseMap.size > 0 || mergedHadiths.length > 0)
            ? 'verified_local'
            : verseMap.size > 0 || mergedHadiths.length > 0 || local.tajweed.length > 0
              ? 'verified_local'
              : 'insufficient',
      isPersonalComplex: personal || Boolean(data.isPersonalComplex),
      externalSearchUsed: true,
      externalSearchNote:
        typeof data.externalSearchNote === 'string' && data.externalSearchNote.trim()
          ? data.externalSearchNote.trim()
          : undefined,
      disclaimer: RELIGIOUS_QA_DISCLAIMER,
      answeredAtIso: new Date().toISOString(),
    };
  } catch {
    return buildLocalFallbackAnswer(
      question,
      local,
      'تعذّر إتمام البحث الخارجي حاليًا؛ تم عرض نتائج المكتبة الموثقة المتاحة مع روابط الجهات الرسمية.',
    );
  }
}

export function loadAskHistory(): AskReligionHistoryItem[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (x): x is AskReligionHistoryItem =>
          Boolean(x && typeof x === 'object' && typeof (x as AskReligionHistoryItem).id === 'string' && (x as AskReligionHistoryItem).question && (x as AskReligionHistoryItem).answer),
      )
      .slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

export function saveAskHistoryItem(question: string, answer: ReligiousQaAnswer): AskReligionHistoryItem[] {
  const existing = loadAskHistory();
  const item: AskReligionHistoryItem = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    question: question.trim(),
    answer,
  };
  const deduped = existing.filter((x) => x.question !== item.question);
  const next = [item, ...deduped].slice(0, MAX_HISTORY_ITEMS);
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues safely
  }
  return next;
}

export function clearAskHistory(): void {
  try {
    window.localStorage.removeItem(HISTORY_STORAGE_KEY);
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
