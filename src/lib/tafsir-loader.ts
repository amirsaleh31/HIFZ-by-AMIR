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

const tafsirCache = new Map<string, LoadedSurahTafsir>();

function cacheKey(sourceSlug: string, surahNumber: number): string {
  return `${sourceSlug}:${surahNumber}`;
}

export function getTafsirSourceMeta(slug: string): TafsirSourceMeta | undefined {
  return TAFSIR_SOURCES.find((s) => s.slug === slug);
}

/**
 * Fetches authentic Tafsir text for one surah from a free CORS-enabled public endpoint.
 * Never fabricates or synthesizes Tafsir content on failure.
 */
export async function fetchSurahTafsir(
  sourceSlug: string,
  surahNumber: number,
): Promise<LoadedSurahTafsir> {
  if (surahNumber < 1 || surahNumber > 114) {
    throw new Error('رقم السورة غير صالح.');
  }

  const key = cacheKey(sourceSlug, surahNumber);
  const cached = tafsirCache.get(key);
  if (cached) return cached;

  const meta = getTafsirSourceMeta(sourceSlug);
  if (!meta) {
    throw new Error('مصدر التفسير المحدد غير معروف.');
  }

  const entries: Record<number, string> = {};

  if (meta.provider === 'spa5k') {
    const url = `https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/${encodeURIComponent(meta.slug)}/${surahNumber}.json`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`تعذر جلب ${meta.nameAr} للسورة ${surahNumber} (HTTP ${res.status}).`);
    }
    const data = (await res.json()) as { ayahs?: Array<{ ayah?: number; text?: string }> };
    if (!Array.isArray(data.ayahs)) {
      throw new Error(`بنية البيانات الواردة من مصدر ${meta.nameAr} غير متوقعة.`);
    }
    for (const item of data.ayahs) {
      if (typeof item.ayah === 'number' && typeof item.text === 'string' && item.text.trim()) {
        entries[item.ayah] = item.text.trim();
      }
    }
  } else {
    const url = `https://api.alquran.cloud/v1/surah/${surahNumber}/${encodeURIComponent(meta.slug)}`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`تعذر جلب ${meta.nameAr} للسورة ${surahNumber} (HTTP ${res.status}).`);
    }
    const payload = (await res.json()) as {
      data?: { ayahs?: Array<{ numberInSurah?: number; text?: string }> };
    };
    const ayahs = payload?.data?.ayahs;
    if (!Array.isArray(ayahs)) {
      throw new Error(`بنية البيانات الواردة من مصدر ${meta.nameAr} غير متوقعة.`);
    }
    for (const item of ayahs) {
      if (
        typeof item.numberInSurah === 'number' &&
        typeof item.text === 'string' &&
        item.text.trim()
      ) {
        entries[item.numberInSurah] = item.text.trim();
      }
    }
  }

  const result: LoadedSurahTafsir = {
    sourceSlug: meta.slug,
    surahNumber,
    entries,
    loadedAtIso: new Date().toISOString(),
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
