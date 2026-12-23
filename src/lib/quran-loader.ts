export interface QuranAyah {
  number: number;
  text: string;
}

export interface QuranSurah {
  number: number;
  name: string;
  englishName: string;
  revelationType: string;
  numberOfAyahs: number;
  bismillah: string | null;
  ayahs: QuranAyah[];
}

export interface QuranBundleMeta {
  sourceName: string;
  version: string;
  narration: string;
  sourceUrl: string;
  attributionUrl: string;
  license: string;
  copyright: string[];
  rawFileSha256: string;
  surahCount: number;
  totalAyahs: number;
  bismillahNote: string;
}

export interface QuranBundle {
  meta: QuranBundleMeta;
  surahs: QuranSurah[];
}

export interface QuranManifest {
  sourceName: string;
  version: string;
  narration: string;
  sourceUrl: string;
  attributionUrl: string;
  license: string;
  downloadedAt: string;
  surahCount: number;
  totalAyahs: number;
  rawSourceFile: string;
  rawFileBytes: number;
  rawFileSha256: string;
  bundleFile: string;
  bundleBytes: number;
  bundleSha256: string;
  perSurahAyahCounts: Record<string, number>;
  perSurahSha256: Record<string, string>;
  crossCheck: {
    referenceName: string;
    referenceUrl: string;
    versesCompared: number;
    skeletalConsonantMismatches: number;
    note: string;
  };
  humanSpecialistReviewStatus: string;
}

export interface VerifiedQuranState {
  bundle: QuranBundle;
  manifest: QuranManifest;
  verifiedAtIso: string;
  verifiedBundleSha256: string;
}

let cachedPromise: Promise<VerifiedQuranState> | null = null;

async function sha256Hex(buffer: ArrayBuffer | Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer as BufferSource);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifySurahIntegrity(
  surah: QuranSurah,
  manifest: QuranManifest,
): Promise<boolean> {
  const expectedCount = manifest.perSurahAyahCounts[String(surah.number)];
  const expectedHash = manifest.perSurahSha256[String(surah.number)];
  if (!expectedCount || !expectedHash || surah.ayahs.length !== expectedCount) {
    return false;
  }
  const canonical = surah.ayahs.map((x) => `${surah.number}:${x.number}:${x.text}`).join('\n');
  const encoded = new TextEncoder().encode(canonical);
  const actualHash = await sha256Hex(encoded);
  return actualHash === expectedHash;
}

export function loadVerifiedQuran(): Promise<VerifiedQuranState> {
  if (cachedPromise) return cachedPromise;

  cachedPromise = (async () => {
    const manifestRes = await fetch('/quran/quran-manifest.json', { cache: 'no-store' });
    if (!manifestRes.ok) {
      throw new Error('تعذر تحميل ملف بيان المصدر القرآني (quran-manifest.json). أُوقف عرض الآيات مؤقتًا.');
    }
    const manifest: QuranManifest = await manifestRes.json();

    if (
      manifest.surahCount !== 114 ||
      manifest.totalAyahs !== 6236 ||
      !manifest.bundleSha256 ||
      !manifest.rawFileSha256
    ) {
      throw new Error('بيانات بيان المصدر القرآني غير مكتملة. يُرجى طلب مراجعة متخصصة.');
    }

    const bundleRes = await fetch(manifest.bundleFile || '/quran/quran-uthmani.json', {
      cache: 'no-store',
    });
    if (!bundleRes.ok) {
      throw new Error('تعذر تحميل ملف النص القرآني المعتمد. أُوقف عرض الآيات مؤقتًا.');
    }

    const rawBytes = await bundleRes.arrayBuffer();
    const actualSha = await sha256Hex(rawBytes);

    // Fail-closed: refuse to render if even a single byte changed
    if (actualSha !== manifest.bundleSha256) {
      throw new Error(
        'فشل فحص البصمة الرقمية (SHA-256) لملف النص القرآني. أُوقف العرض لحماية سلامة النص ويجب إجراء مراجعة متخصصة.',
      );
    }

    const bundleText = new TextDecoder('utf-8').decode(rawBytes);
    const bundle: QuranBundle = JSON.parse(bundleText);

    if (bundle.surahs.length !== 114) {
      throw new Error('عدد السور لا يطابق 114 سورة. أُوقف عرض النص القرآني.');
    }

    let counted = 0;
    for (let i = 0; i < bundle.surahs.length; i++) {
      const s = bundle.surahs[i];
      if (s.number !== i + 1 || s.ayahs.length !== manifest.perSurahAyahCounts[String(s.number)]) {
        throw new Error(`اختلاف في ترتيب أو عدد آيات السورة رقم ${s.number}. أُوقف العرض.`);
      }
      counted += s.ayahs.length;
    }

    if (counted !== 6236) {
      throw new Error('إجمالي عدد الآيات لا يطابق 6,236 آية وفق رواية حفص. أُوقف العرض.');
    }

    return {
      bundle,
      manifest,
      verifiedAtIso: new Date().toISOString(),
      verifiedBundleSha256: actualSha,
    };
  })().catch((err) => {
    cachedPromise = null;
    throw err;
  });

  return cachedPromise;
}

/**
 * Strips diacritics/tashkeel strictly for speech-to-text comparison aid ONLY.
 * NEVER mutates or replaces displayed Quran text.
 */
export function normalizeArabicForSpeechAid(input: string): string {
  return input
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u08D4-\u08FF\uFEFF]/g, '')
    .replace(/[ٱأإآء]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0621-\u064A\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
