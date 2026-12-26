export type TafsirCategory = 'simplified' | 'detailed' | 'benefits' | 'word_meanings';

export interface TafsirSourceMeta {
  slug: string;
  nameAr: string;
  shortLabel: string;
  authorAr: string;
  category: TafsirCategory;
  categoryLabelAr: string;
  descriptionAr: string;
  provider: 'spa5k' | 'alquran_cloud';
  sourceUrl: string;
  licenseNote: string;
  asbabCapable?: boolean;
}

export interface TafsirAyahEntry {
  ayah: number;
  text: string;
}

export interface LoadedSurahTafsir {
  sourceSlug: string;
  surahNumber: number;
  entries: Record<number, string>;
  loadedAtIso: string;
  partial?: boolean;
}

export interface TafsirAdapter {
  slug: string;
  fetchSurah: (surahNumber: number) => Promise<Record<number, string>>;
}

export const TAFSIR_SOURCES: TafsirSourceMeta[] = [
  {
    slug: 'ar-tafsir-muyassar',
    nameAr: 'التفسير الميسر',
    shortLabel: 'المبسط (الميسر)',
    authorAr: 'نخبة من العلماء بإشراف مجمع الملك فهد لطباعة المصحف الشريف',
    category: 'simplified',
    categoryLabelAr: 'التفسير المبسط للمبتدئين',
    descriptionAr: 'تفسير موجز واضح العبارة يعين المبتدئ على فهم المعنى العام للآيات وفق منهج أهل السنة.',
    provider: 'spa5k',
    sourceUrl: 'https://github.com/spa5k/tafsir_api',
    licenseNote: 'حزمة API برخصة MIT مفتوحة · النص محفوظ النسبة لمؤلفيه ومجمع الملك فهد',
  },
  {
    slug: 'ar-tafsir-ibn-kathir',
    nameAr: 'تفسير القرآن العظيم (تفسير ابن كثير)',
    shortLabel: 'التفصيلي (ابن كثير)',
    authorAr: 'الحافظ عماد الدين إسماعيل بن عمر بن كثير (ت 774هـ)',
    category: 'detailed',
    categoryLabelAr: 'التفسير التفصيلي بالمأثور',
    descriptionAr: 'من أشهر كتب التفسير بالمأثور، يعتني بتفسير القرآن بالقرآن والسنة وأقوال السلف ويورد روايات أسباب النزول الثابتة في مواضعها.',
    provider: 'spa5k',
    sourceUrl: 'https://github.com/spa5k/tafsir_api',
    licenseNote: 'حزمة API برخصة MIT مفتوحة · النص التراثي محفوظ النسبة لابن كثير',
    asbabCapable: true,
  },
  {
    slug: 'ar-tafseer-al-saddi',
    nameAr: 'تيسير الكريم الرحمن في تفسير كلام المنان (تفسير السعدي)',
    shortLabel: 'الفوائد (السعدي)',
    authorAr: 'الشيخ عبد الرحمن بن ناصر السعدي (ت 1376هـ)',
    category: 'benefits',
    categoryLabelAr: 'الفوائد والدروس والهدايات',
    descriptionAr: 'يتميز بوضوح الأسلوب واستنباط الفوائد التربوية والعقائدية والدروس المستفادة من الآيات.',
    provider: 'spa5k',
    sourceUrl: 'https://github.com/spa5k/tafsir_api',
    licenseNote: 'حزمة API برخصة MIT مفتوحة · النص محفوظ النسبة للشيخ السعدي',
  },
  {
    slug: 'ar.jalalayn',
    nameAr: 'تفسير الجلالين',
    shortLabel: 'معاني الكلمات (الجلالين)',
    authorAr: 'الإمام جلال الدين المحلي (ت 864هـ) والإمام جلال الدين السيوطي (ت 911هـ)',
    category: 'word_meanings',
    categoryLabelAr: 'معاني الكلمات والبيان الموجز',
    descriptionAr: 'شرح مقتضب يبيّن معاني المفردات والتراكيب القرآنية بعبارات موجزة دقيقة.',
    provider: 'alquran_cloud',
    sourceUrl: 'https://alquran.cloud/api',
    licenseNote: 'خدمة API مجانية مفتوحة · النص التراثي محفوظ النسبة للمؤلفَين',
  },
];

async function fetchJsonWithTimeout(url: string, label: string, timeoutMs = 15000): Promise<unknown> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`تعذر جلب ${label} (HTTP ${res.status}).`);
    }
    return await res.json();
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(`انتهت مهلة الاتصال بمصدر ${label}. تحقق من الاتصال وحاول مجددًا.`);
    }
    if (err instanceof Error && err.message.startsWith('تعذر جلب')) {
      throw err;
    }
    throw new Error(`تعذر الاتصال بمصدر ${label} حاليًا.`);
  } finally {
    globalThis.clearTimeout(timer);
  }
}

/**
 * Normalizes spa5k/tafsir_api payloads which can be EITHER:
 * - A top-level JSON array: [{ ayah, surah, text }, ...]
 * - An object wrapper: { ayahs: [{ ayah, text }, ...] }
 */
export function parseSpa5kTafsirPayload(payload: unknown, label: string): Record<number, string> {
  const rawList = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object' && Array.isArray((payload as { ayahs?: unknown }).ayahs)
      ? ((payload as { ayahs: unknown[] }).ayahs)
      : null;

  if (!rawList) {
    throw new Error(`بنية البيانات الواردة من مصدر ${label} غير متوقعة.`);
  }

  const entries: Record<number, string> = {};
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as { ayah?: unknown; numberInSurah?: unknown; number?: unknown; text?: unknown };
    const ayahNum =
      typeof obj.ayah === 'number'
        ? obj.ayah
        : typeof obj.numberInSurah === 'number'
          ? obj.numberInSurah
          : typeof obj.number === 'number'
            ? obj.number
            : null;
    if (ayahNum !== null && ayahNum >= 1 && typeof obj.text === 'string' && obj.text.trim().length > 0) {
      const cleaned = obj.text.trim();
      entries[ayahNum] = entries[ayahNum] ? `${entries[ayahNum]}\n\n${cleaned}` : cleaned;
    }
  }
  return entries;
}

/**
 * Normalizes alquran.cloud payloads: { data: { ayahs: [{ numberInSurah, text }, ...] } }
 */
export function parseAlQuranCloudTafsirPayload(payload: unknown, label: string): Record<number, string> {
  const ayahs =
    payload &&
    typeof payload === 'object' &&
    (payload as { data?: { ayahs?: unknown } }).data &&
    Array.isArray((payload as { data: { ayahs?: unknown } }).data.ayahs)
      ? (payload as { data: { ayahs: unknown[] } }).data.ayahs
      : null;

  if (!ayahs) {
    throw new Error(`بنية البيانات الواردة من مصدر ${label} غير متوقعة.`);
  }

  const entries: Record<number, string> = {};
  for (const item of ayahs) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as { numberInSurah?: unknown; text?: unknown };
    if (typeof obj.numberInSurah === 'number' && typeof obj.text === 'string' && obj.text.trim().length > 0) {
      entries[obj.numberInSurah] = obj.text.trim();
    }
  }
  return entries;
}

/**
 * Independent Adapter #1: التفسير الميسر (King Fahd Complex via spa5k/tafsir_api)
 */
const muyassarAdapter: TafsirAdapter = {
  slug: 'ar-tafsir-muyassar',
  async fetchSurah(surahNumber) {
    const url = `https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/ar-tafsir-muyassar/${surahNumber}.json`;
    const payload = await fetchJsonWithTimeout(url, 'التفسير الميسر');
    return parseSpa5kTafsirPayload(payload, 'التفسير الميسر');
  },
};

/**
 * Independent Adapter #2: تفسير ابن كثير (via spa5k/tafsir_api)
 */
const ibnKathirAdapter: TafsirAdapter = {
  slug: 'ar-tafsir-ibn-kathir',
  async fetchSurah(surahNumber) {
    const url = `https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/ar-tafsir-ibn-kathir/${surahNumber}.json`;
    const payload = await fetchJsonWithTimeout(url, 'تفسير ابن كثير');
    return parseSpa5kTafsirPayload(payload, 'تفسير ابن كثير');
  },
};

/**
 * Independent Adapter #3: تفسير السعدي (via spa5k/tafsir_api)
 */
const saddiAdapter: TafsirAdapter = {
  slug: 'ar-tafseer-al-saddi',
  async fetchSurah(surahNumber) {
    const url = `https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/ar-tafseer-al-saddi/${surahNumber}.json`;
    const payload = await fetchJsonWithTimeout(url, 'تفسير السعدي');
    return parseSpa5kTafsirPayload(payload, 'تفسير السعدي');
  },
};

/**
 * Independent Adapter #4: تفسير الجلالين (via alquran.cloud API)
 */
const jalalaynAdapter: TafsirAdapter = {
  slug: 'ar.jalalayn',
  async fetchSurah(surahNumber) {
    const url = `https://api.alquran.cloud/v1/surah/${surahNumber}/ar.jalalayn`;
    const payload = await fetchJsonWithTimeout(url, 'تفسير الجلالين');
    return parseAlQuranCloudTafsirPayload(payload, 'تفسير الجلالين');
  },
};

export const TAFSIR_ADAPTERS: Record<string, TafsirAdapter> = {
  [muyassarAdapter.slug]: muyassarAdapter,
  [ibnKathirAdapter.slug]: ibnKathirAdapter,
  [saddiAdapter.slug]: saddiAdapter,
  [jalalaynAdapter.slug]: jalalaynAdapter,
};

const tafsirCache = new Map<string, LoadedSurahTafsir>();

function cacheKey(sourceSlug: string, surahNumber: number): string {
  return `${sourceSlug}:${surahNumber}`;
}

export function getTafsirSourceMeta(slug: string): TafsirSourceMeta | undefined {
  return TAFSIR_SOURCES.find((s) => s.slug === slug);
}

/**
 * Fetches authentic Tafsir text for one surah using the dedicated source adapter.
 * Never fabricates or synthesizes Tafsir content on failure.
 */
export async function fetchSurahTafsir(
  sourceSlug: string,
  surahNumber: number,
  expectedAyahCount?: number,
): Promise<LoadedSurahTafsir> {
  if (surahNumber < 1 || surahNumber > 114) {
    throw new Error('رقم السورة غير صالح.');
  }

  const key = cacheKey(sourceSlug, surahNumber);
  const cached = tafsirCache.get(key);
  if (cached) return cached;

  const meta = getTafsirSourceMeta(sourceSlug);
  const adapter = TAFSIR_ADAPTERS[sourceSlug];
  if (!meta || !adapter) {
    throw new Error('مصدر التفسير المحدد غير معروف.');
  }

  const entries = await adapter.fetchSurah(surahNumber);
  const loadedCount = Object.keys(entries).length;
  if (loadedCount === 0) {
    throw new Error(`لم تُعثر على نصوص مكتملة من ${meta.nameAr} للسورة ${surahNumber}.`);
  }

  const result: LoadedSurahTafsir = {
    sourceSlug: meta.slug,
    surahNumber,
    entries,
    loadedAtIso: new Date().toISOString(),
    partial: typeof expectedAyahCount === 'number' && loadedCount < expectedAyahCount,
  };

  tafsirCache.set(key, result);
  return result;
}

/**
 * Strips diacritics/tatweel for user search matching ONLY.
 * Never mutates displayed Quran or Tafsir text.
 */
export function normalizeArabicSearch(text: string): string {
  return text
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[\u060C\u061B\u061F\u066A-\u066D\u06D4«»""''„“”()[\]{}<>.,!?;:/\\|`~@#$%^&*_+=—–\-…]+/g, ' ')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim();
}

/**
 * Checks strictly whether a classical Tafsir text (e.g. Ibn Kathir) explicitly
 * mentions a revelation narration/occasion. Does NOT synthesize or extract claims.
 */
export function hasDocumentedAsbabMention(text: string | undefined): boolean {
  if (!text) return false;
  const norm = normalizeArabicSearch(text);
  return (
    norm.includes('سبب نزول') ||
    norm.includes('سبب نزولها') ||
    norm.includes('نزلت في') ||
    norm.includes('انزلت في') ||
    norm.includes('فانزل الله')
  );
}
