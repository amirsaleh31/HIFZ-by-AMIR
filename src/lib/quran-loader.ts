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

const QURAN_IDB_NAME = 'hifz_verified_quran_v1';
const QURAN_IDB_STORE = 'bundles';
const QURAN_BUNDLE_KEY = 'tanzil_uthmani_v1_1';
const FETCH_TIMEOUT_MS = 15000;

interface StoredVerifiedQuran {
  key: string;
  manifest: QuranManifest;
  rawBytes: ArrayBuffer;
  bundleSha256: string;
  savedAtIso: string;
}

let cachedPromise: Promise<VerifiedQuranState> | null = null;
let cachedSyncState: VerifiedQuranState | null = null;

async function sha256Hex(buffer: ArrayBuffer | Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer as BufferSource);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function openQuranIdb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(QURAN_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(QURAN_IDB_STORE)) {
          db.createObjectStore(QURAN_IDB_STORE, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readStoredVerifiedQuran(): Promise<StoredVerifiedQuran | null> {
  const db = await openQuranIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(QURAN_IDB_STORE, 'readonly');
      const req = tx.objectStore(QURAN_IDB_STORE).get(QURAN_BUNDLE_KEY);
      req.onsuccess = () => {
        const row = req.result as StoredVerifiedQuran | undefined;
        if (!row || !row.manifest || !(row.rawBytes instanceof ArrayBuffer) || row.rawBytes.byteLength === 0) {
          resolve(null);
          return;
        }
        resolve(row);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeStoredVerifiedQuran(record: StoredVerifiedQuran): Promise<void> {
  const db = await openQuranIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(QURAN_IDB_STORE, 'readwrite');
      tx.objectStore(QURAN_IDB_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function fetchWithTimeout(
  url: string,
  cache: RequestCache = 'default',
  timeoutMs = FETCH_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { cache, signal: controller.signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('انتهت مهلة تحميل النص القرآني المعتمد. تحقق من الاتصال ثم اضغط «إعادة المحاولة».');
    }
    throw err;
  } finally {
    globalThis.clearTimeout(timer);
  }
}

function validateManifestShape(manifest: QuranManifest): void {
  if (
    manifest.surahCount !== 114 ||
    manifest.totalAyahs !== 6236 ||
    !manifest.bundleSha256 ||
    !manifest.rawFileSha256
  ) {
    throw new Error('بيانات بيان المصدر القرآني غير مكتملة. يُرجى طلب مراجعة متخصصة.');
  }
}

async function verifyAndParseBundleBytes(
  rawBytes: ArrayBuffer,
  manifest: QuranManifest,
): Promise<VerifiedQuranState> {
  const actualSha = await sha256Hex(rawBytes);
  // Fail-closed: refuse to render if even a single byte changed
  if (actualSha !== manifest.bundleSha256) {
    throw new Error(
      'فشل فحص البصمة الرقمية (SHA-256) لملف النص القرآني. أُوقف العرض لحماية سلامة النص ويجب إجراء مراجعة متخصصة.',
    );
  }

  const bundleText = new TextDecoder('utf-8').decode(rawBytes);
  const bundle: QuranBundle = JSON.parse(bundleText);

  if (!Array.isArray(bundle.surahs) || bundle.surahs.length !== 114) {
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

export function getVerifiedQuranSync(): VerifiedQuranState | null {
  return cachedSyncState;
}

export function resetVerifiedQuranCache(): void {
  cachedPromise = null;
  cachedSyncState = null;
}

export function loadVerifiedQuran(): Promise<VerifiedQuranState> {
  if (cachedPromise) return cachedPromise;

  cachedPromise = (async () => {
    // 1. Instant offline-first path: reuse verified IndexedDB copy while STILL verifying SHA-256
    const localCopy = await readStoredVerifiedQuran();
    if (localCopy) {
      try {
        validateManifestShape(localCopy.manifest);
        const verifiedLocal = await verifyAndParseBundleBytes(localCopy.rawBytes, localCopy.manifest);
        cachedSyncState = verifiedLocal;
        return verifiedLocal;
      } catch {
        // Local copy was tampered or corrupted — fall through to fresh verified fetch (never render unverified data)
      }
    }

    // 2. Fetch using browser HTTP cache & Service Worker Cache (cache: 'default', NEVER 'no-store')
    const manifestRes = await fetchWithTimeout('/quran/quran-manifest.json', 'default');
    if (!manifestRes.ok) {
      throw new Error('تعذر تحميل ملف بيان المصدر القرآني (quran-manifest.json). أُوقف عرض الآيات مؤقتًا.');
    }
    const manifest: QuranManifest = await manifestRes.json();
    validateManifestShape(manifest);

    const bundleRes = await fetchWithTimeout(manifest.bundleFile || '/quran/quran-uthmani.json', 'default');
    if (!bundleRes.ok) {
      throw new Error('تعذر تحميل ملف النص القرآني المعتمد. أُوقف عرض الآيات مؤقتًا.');
    }

    const rawBytes = await bundleRes.arrayBuffer();
    const verified = await verifyAndParseBundleBytes(rawBytes, manifest);

    // 3. Persist verified bytes asynchronously so future visits & offline mode open instantaneously
    void writeStoredVerifiedQuran({
      key: QURAN_BUNDLE_KEY,
      manifest,
      rawBytes,
      bundleSha256: verified.verifiedBundleSha256,
      savedAtIso: verified.verifiedAtIso,
    });

    cachedSyncState = verified;
    return verified;
  })().catch((err) => {
    cachedPromise = null;
    cachedSyncState = null;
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
