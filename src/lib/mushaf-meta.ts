import type { QuranAyah, QuranBundle, QuranSurah } from './quran-loader';

export interface MushafPageEntry {
  page: number; // 1..604
  startSurah: number;
  startAyah: number;
  endSurah: number;
  endAyah: number;
  juz: number;
  hizb: number;
  rub: number; // 1..240
  surahs: number[];
  ayahCount: number;
}

export interface MushafJuzEntry {
  juz: number; // 1..30
  surah: number;
  ayah: number;
  page: number;
}

export interface MushafHizbEntry {
  hizb: number; // 1..60
  juz: number;
  surah: number;
  ayah: number;
  page: number;
}

export interface MushafSajdaEntry {
  surah: number;
  ayah: number;
  page: number;
  recommended: boolean;
  obligatory: boolean;
}

export interface MushafMeta {
  schemaVersion: number;
  edition: string;
  generatedAtIso: string;
  linkedQuranBundleSha256: string;
  linkedQuranRawSha256: string;
  sources: {
    text: { name: string; url: string; license: string };
    pageMetadata: {
      primary: string;
      crossCheckedWith: string;
      pagesCompared: number;
      mismatches: number;
    };
    pageImages: {
      name: string;
      urlPattern: string;
      repositoryUrl: string;
      repositoryLicense: string;
      resolution: string;
      format: string;
      totalPages: number;
      originAttributionNote: string;
    };
  };
  counts: {
    pages: number;
    juzs: number;
    hizbs: number;
    quarters: number;
    sajdas: number;
    surahs: number;
    ayahs: number;
  };
  surahStartPages: Record<string, number>;
  juzs: MushafJuzEntry[];
  hizbs: MushafHizbEntry[];
  sajdas: MushafSajdaEntry[];
  pages: MushafPageEntry[];
}

export interface MushafPageAssetSpec {
  bytes: number;
  gitBlobSha1: string;
}

export interface MushafPagesManifest {
  schemaVersion: number;
  generatedAtIso: string;
  metaFile: string;
  metaBytes: number;
  metaSha256: string;
  linkedQuranBundleSha256: string;
  urlPattern: string;
  totalPages: number;
  totalImageBytes: number;
  integrityMethod: string;
  integrityNote: string;
  pages: Record<string, MushafPageAssetSpec>;
}

export interface VerifiedMushafMetaState {
  meta: MushafMeta;
  pagesManifest: MushafPagesManifest;
  verifiedMetaSha256: string;
}

export interface PageSurahSegment {
  surah: QuranSurah;
  startsAtAyahOne: boolean;
  showBismillah: boolean;
  ayahs: QuranAyah[];
}

const TOTAL_PAGES = 604;
let cachedMetaPromise: Promise<VerifiedMushafMetaState> | null = null;
let cachedMetaSync: VerifiedMushafMetaState | null = null;

async function sha256Hex(buffer: ArrayBuffer | Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer as BufferSource);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function clampMushafPage(page: number): number {
  if (!Number.isFinite(page)) return 1;
  return Math.max(1, Math.min(TOTAL_PAGES, Math.floor(page)));
}

const MUSHAF_FETCH_TIMEOUT_MS = 15000;

async function fetchMetaWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), MUSHAF_FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { cache: 'default', signal: controller.signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('انتهت مهلة تحميل فهرس صفحات المصحف. تحقق من الاتصال وأعد المحاولة.');
    }
    throw err;
  } finally {
    globalThis.clearTimeout(timer);
  }
}

export function resetVerifiedMushafMetaCache(): void {
  cachedMetaPromise = null;
  cachedMetaSync = null;
}

/**
 * Loads and cryptographically verifies the offline 604-page Mushaf metadata manifest.
 * Fails closed if the manifest SHA-256 does not match or counts diverge from 604 / 6236.
 */
export function loadVerifiedMushafMeta(): Promise<VerifiedMushafMetaState> {
  if (cachedMetaPromise) return cachedMetaPromise;

  cachedMetaPromise = (async () => {
    const manifestRes = await fetchMetaWithTimeout('/quran/mushaf-pages-manifest.json');
    if (!manifestRes.ok) {
      throw new Error('تعذر تحميل بيان صفحات المصحف الشريف (mushaf-pages-manifest.json).');
    }
    const pagesManifest = (await manifestRes.json()) as MushafPagesManifest;
    if (
      pagesManifest.totalPages !== TOTAL_PAGES ||
      !pagesManifest.metaSha256 ||
      !pagesManifest.pages ||
      Object.keys(pagesManifest.pages).length !== TOTAL_PAGES
    ) {
      throw new Error('بيان سلامة صفحات المصحف غير مكتمل. أُوقف العرض لحماية الدقة.');
    }

    const metaRes = await fetchMetaWithTimeout(pagesManifest.metaFile || '/quran/mushaf-meta.json');
    if (!metaRes.ok) {
      throw new Error('تعذر تحميل فهرس صفحات المصحف الشريف (mushaf-meta.json).');
    }

    const metaBytes = await metaRes.arrayBuffer();
    const actualSha = await sha256Hex(metaBytes);
    if (actualSha !== pagesManifest.metaSha256) {
      throw new Error(
        'فشل فحص البصمة الرقمية (SHA-256) لفهرس صفحات المصحف. أُوقف العرض حفاظًا على سلامة المواضع.',
      );
    }

    const meta = JSON.parse(new TextDecoder('utf-8').decode(metaBytes)) as MushafMeta;
    if (
      !Array.isArray(meta.pages) ||
      meta.pages.length !== TOTAL_PAGES ||
      meta.counts.pages !== TOTAL_PAGES ||
      meta.counts.ayahs !== 6236 ||
      meta.counts.juzs !== 30 ||
      meta.counts.hizbs !== 60
    ) {
      throw new Error('فهرس صفحات المصحف لا يطابق 604 صفحة أو 6,236 آية. أُوقف العرض.');
    }

    const state: VerifiedMushafMetaState = {
      meta,
      pagesManifest,
      verifiedMetaSha256: actualSha,
    };
    cachedMetaSync = state;
    return state;
  })().catch((err) => {
    cachedMetaPromise = null;
    throw err;
  });

  return cachedMetaPromise;
}

export function getCachedMushafMetaSync(): VerifiedMushafMetaState | null {
  return cachedMetaSync;
}

export function getPageEntry(meta: MushafMeta, pageNumber: number): MushafPageEntry {
  const safePage = clampMushafPage(pageNumber);
  return meta.pages[safePage - 1];
}

export function getSurahStartPage(meta: MushafMeta, surahNumber: number): number {
  const page = meta.surahStartPages[String(surahNumber)];
  return clampMushafPage(page ?? 1);
}

export function getJuzStartPage(meta: MushafMeta, juzNumber: number): number {
  const entry = meta.juzs.find((j) => j.juz === juzNumber);
  return clampMushafPage(entry?.page ?? 1);
}

export function getHizbStartPage(meta: MushafMeta, hizbNumber: number): number {
  const entry = meta.hizbs.find((h) => h.hizb === hizbNumber);
  return clampMushafPage(entry?.page ?? 1);
}

export function getPageForAyah(meta: MushafMeta, surahNumber: number, ayahNumber: number): number {
  const targetKey = surahNumber * 1000 + ayahNumber;
  let low = 0;
  let high = meta.pages.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const p = meta.pages[mid];
    const startKey = p.startSurah * 1000 + p.startAyah;
    const endKey = p.endSurah * 1000 + p.endAyah;
    if (targetKey < startKey) high = mid - 1;
    else if (targetKey > endKey) low = mid + 1;
    else return p.page;
  }
  return getSurahStartPage(meta, surahNumber);
}

export interface MushafPageUrlCandidate {
  url: string;
  format: 'webp' | 'png' | 'jpg';
  isManifestPrimary: boolean;
}

function getConfiguredMushafCdnBase(): string {
  try {
    const raw = (import.meta as unknown as { env?: Record<string, string | undefined> })?.env
      ?.VITE_MUSHAF_CDN_URL;
    if (typeof raw === 'string' && raw.trim().length > 0) {
      return raw.trim().replace(/\/+$/, '');
    }
  } catch {
    // Node/test runner without Vite env
  }
  return '';
}

/**
 * Resolves ordered candidate URLs for a Mushaf page (1..604).
 * When VITE_MUSHAF_CDN_URL is set (e.g. Cloudflare R2 or /mushaf), tries WebP -> PNG -> JPG
 * before falling back to the verified manifest PNG source.
 */
export function getMushafPageCandidateUrls(
  manifest: MushafPagesManifest,
  pageNumber: number,
  cdnBaseOverride?: string,
): MushafPageUrlCandidate[] {
  const safePage = clampMushafPage(pageNumber);
  const manifestUrl = manifest.urlPattern.replace('{page}', String(safePage));
  const customBase = (cdnBaseOverride ?? getConfiguredMushafCdnBase()).trim().replace(/\/+$/, '');

  if (!customBase) {
    return [{ url: manifestUrl, format: 'png', isManifestPrimary: true }];
  }

  return [
    { url: `${customBase}/${safePage}.webp`, format: 'webp', isManifestPrimary: false },
    { url: `${customBase}/${safePage}.png`, format: 'png', isManifestPrimary: false },
    { url: `${customBase}/${safePage}.jpg`, format: 'jpg', isManifestPrimary: false },
    { url: manifestUrl, format: 'png', isManifestPrimary: true },
  ];
}

export function getMushafPageImageUrl(manifest: MushafPagesManifest, pageNumber: number): string {
  return getMushafPageCandidateUrls(manifest, pageNumber)[0].url;
}

/**
 * Slices exact verbatim ayahs from the SHA-256 verified Tanzil v1.1 QuranBundle
 * strictly by verified page boundaries. NEVER modifies a single character or diacritic.
 */
export function getPageSegmentsFromVerifiedBundle(
  bundle: QuranBundle,
  meta: MushafMeta,
  pageNumber: number,
): PageSurahSegment[] {
  const entry = getPageEntry(meta, pageNumber);
  const startKey = entry.startSurah * 1000 + entry.startAyah;
  const endKey = entry.endSurah * 1000 + entry.endAyah;
  const segments: PageSurahSegment[] = [];

  for (const sNum of entry.surahs) {
    const surah = bundle.surahs[sNum - 1];
    if (!surah || surah.number !== sNum) continue;
    const ayahs = surah.ayahs.filter((a) => {
      const k = sNum * 1000 + a.number;
      return k >= startKey && k <= endKey;
    });
    if (ayahs.length === 0) continue;
    const startsAtAyahOne = ayahs[0].number === 1;
    // Surah 1 (Al-Fatiha) includes Bismillah as ayah 1; Surah 9 (At-Tawbah) has no Bismillah.
    const showBismillah = startsAtAyahOne && sNum !== 1 && sNum !== 9 && Boolean(surah.bismillah);
    segments.push({
      surah,
      startsAtAyahOne,
      showBismillah,
      ayahs,
    });
  }

  return segments;
}

export function getJuzNameAr(juz: number): string {
  const names = [
    '',
    'الجزء الأول',
    'الجزء الثاني',
    'الجزء الثالث',
    'الجزء الرابع',
    'الجزء الخامس',
    'الجزء السادس',
    'الجزء السابع',
    'الجزء الثامن',
    'الجزء التاسع',
    'الجزء العاشر',
    'الجزء الحادي عشر',
    'الجزء الثاني عشر',
    'الجزء الثالث عشر',
    'الجزء الرابع عشر',
    'الجزء الخامس عشر',
    'الجزء السادس عشر',
    'الجزء السابع عشر',
    'الجزء الثامن عشر',
    'الجزء التاسع عشر',
    'الجزء العشرون',
    'الجزء الحادي والعشرون',
    'الجزء الثاني والعشرون',
    'الجزء الثالث والعشرون',
    'الجزء الرابع والعشرون',
    'الجزء الخامس والعشرون',
    'الجزء السادس والعشرون',
    'الجزء السابع والعشرون',
    'الجزء الثامن والعشرون',
    'الجزء التاسع والعشرون',
    'الجزء الثلاثون (عمّ)',
  ];
  return names[juz] || `الجزء ${juz}`;
}

export function isSajdaAyah(meta: MushafMeta, surahNumber: number, ayahNumber: number): MushafSajdaEntry | null {
  return meta.sajdas.find((s) => s.surah === surahNumber && s.ayah === ayahNumber) ?? null;
}

/**
 * Pure helper computing exact integer page ranges for Juz 1..30.
 */
export function getJuzPageRange(meta: MushafMeta, juzNumber: number): { startPage: number; endPage: number } {
  const clamped = Math.max(1, Math.min(30, Math.floor(juzNumber)));
  const startPage = getJuzStartPage(meta, clamped);
  const nextStart = clamped < 30 ? getJuzStartPage(meta, clamped + 1) : TOTAL_PAGES + 1;
  return { startPage, endPage: Math.max(startPage, nextStart - 1) };
}
