import type { MushafPageAssetSpec, MushafPagesManifest } from './mushaf-meta';
import { getScopedStorageKey } from './local-data-isolation';
import { clampMushafPage, getMushafPageCandidateUrls } from './mushaf-meta';

export type MushafReadingMode = 'image' | 'text';
export type MushafReadingTheme = 'auto' | 'day' | 'sepia' | 'night';

export interface MushafPageRecord {
  pageNumber: number;
  blob: Blob;
  sizeBytes: number;
  gitBlobSha1: string;
  sha256: string;
  verified: boolean;
  sourceUrl: string;
  downloadedAtIso: string;
  savedToIdb?: boolean;
}

export interface MushafPageSummary {
  pageNumber: number;
  sizeBytes: number;
  sha256: string;
  verified: boolean;
  downloadedAtIso: string;
}

export interface MushafDownloadState {
  status: 'idle' | 'downloading' | 'paused' | 'completed' | 'error' | 'cancelled';
  requestedPages: number[];
  completedPages: number[];
  failedPages: number[];
  currentPage: number | null;
  bytesDownloaded: number;
  totalEstimatedBytes: number;
  errorMessage: string | null;
  updatedAtIso: string;
}

export interface MushafBookmark {
  id: string;
  pageNumber: number;
  surahNumber: number;
  ayahNumber: number;
  label: string;
  createdAtIso: string;
  clientUpdatedAtMs: number;
}

export interface MushafProgressState {
  lastPage: number;
  lastSurah: number;
  lastAyah: number;
  mode: MushafReadingMode;
  fontScale: number; // 1.0 .. 1.8
  lineHeight: number; // 2.0 .. 2.9
  readingTheme: MushafReadingTheme;
  pagesRead: number[];
  bookmarks: MushafBookmark[];
  clientUpdatedAtMs: number;
  lastSyncedAtIso: string | null;
}

const DB_NAME = 'hifz_mushaf_assets';
const PAGES_STORE = 'pages';
const META_STORE = 'downloads';
const DB_VERSION = 1;
const PROGRESS_KEY = 'hifz-mushaf-progress-v1';
const DOWNLOAD_STATE_KEY = 'active_download_job';

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function openMushafDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('التخزين المحلي (IndexedDB) غير متاح في هذا المتصفح.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PAGES_STORE)) {
        db.createObjectStore(PAGES_STORE, { keyPath: 'pageNumber' });
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('تعذر فتح قاعدة بيانات صفحات المصحف.'));
  });
}

function bytesToHex(buf: ArrayBuffer | Uint8Array): string {
  const view = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let out = '';
  for (let i = 0; i < view.length; i++) {
    out += view[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hasPngMagicBytes(bytes: Uint8Array): boolean {
  if (bytes.byteLength < PNG_MAGIC.length) return false;
  for (let i = 0; i < PNG_MAGIC.length; i++) {
    if (bytes[i] !== PNG_MAGIC[i]) return false;
  }
  return true;
}

function hasWebpMagicBytes(bytes: Uint8Array): boolean {
  // RIFF????WEBP
  return (
    bytes.byteLength >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  );
}

function hasJpegMagicBytes(bytes: Uint8Array): boolean {
  return bytes.byteLength >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

export function detectImageMimeType(bytes: Uint8Array): 'image/webp' | 'image/png' | 'image/jpeg' | null {
  if (hasPngMagicBytes(bytes)) return 'image/png';
  if (hasWebpMagicBytes(bytes)) return 'image/webp';
  if (hasJpegMagicBytes(bytes)) return 'image/jpeg';
  return null;
}

/**
 * Pure verification helper checking PNG magic header, exact manifest byte size,
 * and Git Blob SHA-1 (`sha1("blob " + byteLength + "\0" + bytes)`), plus returning local SHA-256.
 */
export async function verifyMushafPageBytes(
  rawBytes: Uint8Array,
  expected?: MushafPageAssetSpec,
): Promise<{ ok: boolean; sha256: string; gitBlobSha1: string; reason?: string }> {
  if (rawBytes.byteLength === 0) {
    return { ok: false, sha256: '', gitBlobSha1: '', reason: 'الملف فارغ.' };
  }
  if (!hasPngMagicBytes(rawBytes)) {
    return { ok: false, sha256: '', gitBlobSha1: '', reason: 'صيغة الصورة ليست PNG صالحة.' };
  }
  if (expected && rawBytes.byteLength !== expected.bytes) {
    return {
      ok: false,
      sha256: '',
      gitBlobSha1: '',
      reason: `حجم الصفحة غير مطابق للمتوقع (${rawBytes.byteLength} مقابل ${expected.bytes} بايت).`,
    };
  }

  const headerBytes = new TextEncoder().encode(`blob ${rawBytes.byteLength}\0`);
  const combined = new Uint8Array(headerBytes.byteLength + rawBytes.byteLength);
  combined.set(headerBytes, 0);
  combined.set(rawBytes, headerBytes.byteLength);

  const [sha1Digest, sha256Digest] = await Promise.all([
    crypto.subtle.digest('SHA-1', combined as BufferSource),
    crypto.subtle.digest('SHA-256', rawBytes as BufferSource),
  ]);

  const gitBlobSha1 = bytesToHex(sha1Digest);
  const sha256 = bytesToHex(sha256Digest);

  if (expected && gitBlobSha1 !== expected.gitBlobSha1) {
    return {
      ok: false,
      sha256,
      gitBlobSha1,
      reason: 'بصمة التحقق (SHA-1) لصفحة المصحف غير مطابقة للمصدر الموثق.',
    };
  }

  return { ok: true, sha256, gitBlobSha1 };
}

export function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number; message?: string };
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014 ||
    (typeof e.message === 'string' && e.message.toLowerCase().includes('quota'))
  );
}

export async function getCachedMushafPage(pageNumber: number): Promise<MushafPageRecord | null> {
  try {
    const safePage = clampMushafPage(pageNumber);
    const db = await openMushafDb();
    return await new Promise<MushafPageRecord | null>((resolve) => {
      const tx = db.transaction(PAGES_STORE, 'readonly');
      const req = tx.objectStore(PAGES_STORE).get(safePage);
      req.onsuccess = () => {
        const rec = req.result as MushafPageRecord | undefined;
        if (!rec || !rec.blob || rec.blob.size === 0 || !rec.verified) {
          resolve(null);
          return;
        }
        resolve(rec);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function getCachedMushafPageNumbers(): Promise<Set<number>> {
  try {
    const db = await openMushafDb();
    return await new Promise<Set<number>>((resolve) => {
      const tx = db.transaction(PAGES_STORE, 'readonly');
      const req = tx.objectStore(PAGES_STORE).getAllKeys();
      req.onsuccess = () => {
        const nums = new Set<number>();
        for (const k of (req.result as IDBValidKey[]) || []) {
          const n = Number(k);
          if (Number.isInteger(n) && n >= 1 && n <= 604) nums.add(n);
        }
        resolve(nums);
      };
      req.onerror = () => resolve(new Set());
    });
  } catch {
    return new Set();
  }
}

export async function getMushafStorageUsage(): Promise<{
  pageCount: number;
  totalBytes: number;
  pages: number[];
}> {
  try {
    const db = await openMushafDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(PAGES_STORE, 'readonly');
      const req = tx.objectStore(PAGES_STORE).getAll();
      req.onsuccess = () => {
        const rows = (req.result as MushafPageRecord[]) || [];
        const valid = rows.filter((r) => r && r.verified && r.blob && r.blob.size > 0);
        const totalBytes = valid.reduce((sum, r) => sum + (r.sizeBytes || r.blob.size || 0), 0);
        const pages = valid.map((r) => r.pageNumber).sort((a, b) => a - b);
        resolve({ pageCount: pages.length, totalBytes, pages });
      };
      req.onerror = () => resolve({ pageCount: 0, totalBytes: 0, pages: [] });
    });
  } catch {
    return { pageCount: 0, totalBytes: 0, pages: [] };
  }
}

export async function deleteCachedMushafPage(pageNumber: number): Promise<void> {
  const db = await openMushafDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(PAGES_STORE, 'readwrite');
    tx.objectStore(PAGES_STORE).delete(clampMushafPage(pageNumber));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Safely clears ONLY cached Mushaf PNG images and download queue state.
 * NEVER touches user bookmarks, last-read progress, audio downloads, or Firebase data.
 */
export async function clearMushafImageCache(): Promise<void> {
  const db = await openMushafDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([PAGES_STORE, META_STORE], 'readwrite');
    tx.objectStore(PAGES_STORE).clear();
    tx.objectStore(META_STORE).delete(DOWNLOAD_STATE_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveMushafDownloadState(state: MushafDownloadState): Promise<void> {
  try {
    const db = await openMushafDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(META_STORE, 'readwrite');
      tx.objectStore(META_STORE).put({ key: DOWNLOAD_STATE_KEY, ...state });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Non-fatal metadata write failure
  }
}

export async function loadMushafDownloadState(): Promise<MushafDownloadState | null> {
  try {
    const db = await openMushafDb();
    return await new Promise<MushafDownloadState | null>((resolve) => {
      const tx = db.transaction(META_STORE, 'readonly');
      const req = tx.objectStore(META_STORE).get(DOWNLOAD_STATE_KEY);
      req.onsuccess = () => {
        const raw = req.result as (MushafDownloadState & { key?: string }) | undefined;
        if (!raw || !Array.isArray(raw.requestedPages)) {
          resolve(null);
          return;
        }
        resolve({
          status: raw.status,
          requestedPages: raw.requestedPages,
          completedPages: Array.isArray(raw.completedPages) ? raw.completedPages : [],
          failedPages: Array.isArray(raw.failedPages) ? raw.failedPages : [],
          currentPage: typeof raw.currentPage === 'number' ? raw.currentPage : null,
          bytesDownloaded: typeof raw.bytesDownloaded === 'number' ? raw.bytesDownloaded : 0,
          totalEstimatedBytes: typeof raw.totalEstimatedBytes === 'number' ? raw.totalEstimatedBytes : 0,
          errorMessage: typeof raw.errorMessage === 'string' ? raw.errorMessage : null,
          updatedAtIso: typeof raw.updatedAtIso === 'string' ? raw.updatedAtIso : new Date().toISOString(),
        });
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function fetchAndVerifyMushafPage(
  pageNumber: number,
  manifest: MushafPagesManifest,
  options?: {
    signal?: AbortSignal;
    saveToIdb?: boolean;
    allowIdbFailure?: boolean;
    cdnBaseOverride?: string;
  },
): Promise<MushafPageRecord> {
  const safePage = clampMushafPage(pageNumber);
  const expected = manifest.pages[String(safePage)];
  if (!expected) {
    throw new Error(`بيانات التحقق غير متوفرة للصفحة رقم ${safePage}.`);
  }

  const candidates = getMushafPageCandidateUrls(manifest, safePage, options?.cdnBaseOverride);
  let lastError: Error | null = null;

  for (const candidate of candidates) {
    try {
      const res = await fetch(candidate.url, { cache: 'default', signal: options?.signal });
      if (!res.ok) {
        lastError = new Error(`تعذر تحميل الصفحة ${safePage} من المصدر (HTTP ${res.status}).`);
        continue;
      }

      const buffer = await res.arrayBuffer();
      const bytes = new Uint8Array(buffer);

      let mimeType: 'image/webp' | 'image/png' | 'image/jpeg' = 'image/png';
      let sha256 = '';
      let gitBlobSha1 = '';

      if (candidate.isManifestPrimary) {
        const check = await verifyMushafPageBytes(bytes, expected);
        if (!check.ok) {
          lastError = new Error(`فشل التحقق من سلامة الصفحة ${safePage}: ${check.reason || 'بيانات تالفة أو ناقصة'}`);
          continue;
        }
        sha256 = check.sha256;
        gitBlobSha1 = check.gitBlobSha1;
        mimeType = 'image/png';
      } else {
        const detected = detectImageMimeType(bytes);
        if (!detected || bytes.byteLength < 2048) {
          lastError = new Error(`صيغة الصورة البديلة غير صالحة للصفحة ${safePage}.`);
          continue;
        }
        const sha256Digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource);
        sha256 = bytesToHex(sha256Digest);
        mimeType = detected;
      }

      const blob = new Blob([bytes as BlobPart], { type: mimeType });
      const record: MushafPageRecord = {
        pageNumber: safePage,
        blob,
        sizeBytes: bytes.byteLength,
        gitBlobSha1,
        sha256,
        verified: true,
        sourceUrl: candidate.url,
        downloadedAtIso: new Date().toISOString(),
        savedToIdb: false,
      };

      if (options?.saveToIdb !== false) {
        try {
          const db = await openMushafDb();
          await new Promise<void>((resolve, reject) => {
            const tx = db.transaction(PAGES_STORE, 'readwrite');
            tx.objectStore(PAGES_STORE).put(record);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
          });
          record.savedToIdb = true;
        } catch (err) {
          if (options?.allowIdbFailure) {
            record.savedToIdb = false;
          } else if (isQuotaError(err)) {
            throw new Error(
              'مساحة التخزين المتاحة في المتصفح غير كافية لحفظ صفحات إضافية. احذف بعض الصفحات أو التلاوات المؤقتة ثم أعد المحاولة.',
            );
          } else {
            throw err;
          }
        }
      }

      return record;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      if (isQuotaError(err)) throw err;
      if (err instanceof Error && err.message.includes('مساحة التخزين')) throw err;
      lastError = err instanceof Error ? err : new Error(`تعذر تحميل الصفحة ${safePage}.`);
    }
  }

  throw lastError ?? new Error(`تعذر تحميل الصفحة ${safePage} من المصدر الموثق.`);
}

export function estimatePagesBytes(manifest: MushafPagesManifest, pages: number[]): number {
  let total = 0;
  for (const p of pages) {
    const spec = manifest.pages[String(clampMushafPage(p))];
    if (spec) total += spec.bytes;
  }
  return total;
}

export function buildPageRangeList(startPage: number, endPage: number): number[] {
  const s = clampMushafPage(startPage);
  const e = clampMushafPage(endPage);
  const lo = Math.min(s, e);
  const hi = Math.max(s, e);
  const out: number[] = [];
  for (let p = lo; p <= hi; p++) out.push(p);
  return out;
}

/**
 * Local Mushaf reading progress & multiple bookmarks store.
 * Preserved independently from image cache clears so user data is never lost.
 */
export function createDefaultMushafProgress(): MushafProgressState {
  return {
    lastPage: 1,
    lastSurah: 1,
    lastAyah: 1,
    mode: 'text',
    fontScale: 1.15,
    lineHeight: 2.35,
    readingTheme: 'auto',
    pagesRead: [],
    bookmarks: [],
    clientUpdatedAtMs: 0,
    lastSyncedAtIso: null,
  };
}

export function loadLocalMushafProgress(uid?: string | null): MushafProgressState {
  const fallback = createDefaultMushafProgress();
  try {
    const raw = window.localStorage.getItem(getScopedStorageKey(PROGRESS_KEY, uid));
    if (!raw) return fallback;
    const p = JSON.parse(raw) as Partial<MushafProgressState>;
    const bookmarks: MushafBookmark[] = Array.isArray(p.bookmarks)
      ? p.bookmarks
          .filter(
            (b): b is MushafBookmark =>
              Boolean(b) &&
              typeof b.id === 'string' &&
              typeof b.pageNumber === 'number' &&
              typeof b.surahNumber === 'number' &&
              typeof b.ayahNumber === 'number',
          )
          .slice(0, 120)
          .map((b) => ({
            id: b.id,
            pageNumber: clampMushafPage(b.pageNumber),
            surahNumber: Math.max(1, Math.min(114, Math.floor(b.surahNumber))),
            ayahNumber: Math.max(1, Math.min(286, Math.floor(b.ayahNumber))),
            label: typeof b.label === 'string' ? b.label.slice(0, 100) : '',
            createdAtIso: typeof b.createdAtIso === 'string' ? b.createdAtIso : new Date().toISOString(),
            clientUpdatedAtMs: typeof b.clientUpdatedAtMs === 'number' ? b.clientUpdatedAtMs : 0,
          }))
      : [];

    const pagesRead = Array.isArray(p.pagesRead)
      ? Array.from(
          new Set(
            p.pagesRead.filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 604),
          ),
        ).sort((a, b) => a - b)
      : [];

    return {
      lastPage: clampMushafPage(typeof p.lastPage === 'number' ? p.lastPage : 1),
      lastSurah: Math.max(1, Math.min(114, Math.floor(typeof p.lastSurah === 'number' ? p.lastSurah : 1))),
      lastAyah: Math.max(1, Math.min(286, Math.floor(typeof p.lastAyah === 'number' ? p.lastAyah : 1))),
      mode: p.mode === 'image' ? 'image' : 'text',
      fontScale:
        typeof p.fontScale === 'number' && Number.isFinite(p.fontScale)
          ? Math.max(0.9, Math.min(1.8, p.fontScale))
          : 1.15,
      lineHeight:
        typeof p.lineHeight === 'number' && Number.isFinite(p.lineHeight)
          ? Math.max(1.9, Math.min(2.9, p.lineHeight))
          : 2.35,
      readingTheme:
        p.readingTheme === 'day' || p.readingTheme === 'sepia' || p.readingTheme === 'night'
          ? p.readingTheme
          : 'auto',
      pagesRead,
      bookmarks,
      clientUpdatedAtMs:
        typeof p.clientUpdatedAtMs === 'number' && Number.isFinite(p.clientUpdatedAtMs) ? p.clientUpdatedAtMs : 0,
      lastSyncedAtIso: typeof p.lastSyncedAtIso === 'string' ? p.lastSyncedAtIso : null,
    };
  } catch {
    return fallback;
  }
}

export function saveLocalMushafProgress(state: MushafProgressState, uid?: string | null): void {
  try {
    window.localStorage.setItem(getScopedStorageKey(PROGRESS_KEY, uid), JSON.stringify(state));
  } catch {
    // Handle storage disabled / quota gracefully
  }
}

/**
 * Pure conflict-safe merge: NEVER overwrites newer reading progress with older sync data.
 * Unites pagesRead monotonically so recorded reading progress is never lost.
 */
export function mergeMushafProgress(
  local: MushafProgressState,
  remote: {
    lastPage: number;
    lastSurah: number;
    lastAyah: number;
    mode: MushafReadingMode;
    fontScale: number;
    lineHeight?: number;
    readingTheme?: MushafReadingTheme;
    pagesRead?: number[];
    clientUpdatedAtMs: number;
  },
): { merged: MushafProgressState; winner: 'local' | 'remote' | 'equal' } {
  const unionPages = Array.from(
    new Set([...(local.pagesRead || []), ...(Array.isArray(remote.pagesRead) ? remote.pagesRead : [])]),
  )
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 604)
    .sort((a, b) => a - b);

  if (remote.clientUpdatedAtMs > local.clientUpdatedAtMs) {
    return {
      winner: 'remote',
      merged: {
        ...local,
        lastPage: clampMushafPage(remote.lastPage),
        lastSurah: Math.max(1, Math.min(114, Math.floor(remote.lastSurah))),
        lastAyah: Math.max(1, Math.min(286, Math.floor(remote.lastAyah))),
        mode: remote.mode === 'image' ? 'image' : 'text',
        fontScale: Math.max(0.9, Math.min(1.8, remote.fontScale || local.fontScale)),
        lineHeight:
          typeof remote.lineHeight === 'number'
            ? Math.max(1.9, Math.min(2.9, remote.lineHeight))
            : local.lineHeight,
        readingTheme:
          remote.readingTheme === 'day' || remote.readingTheme === 'sepia' || remote.readingTheme === 'night'
            ? remote.readingTheme
            : local.readingTheme,
        pagesRead: unionPages,
        clientUpdatedAtMs: remote.clientUpdatedAtMs,
        lastSyncedAtIso: new Date().toISOString(),
      },
    };
  }

  return {
    winner: remote.clientUpdatedAtMs < local.clientUpdatedAtMs ? 'local' : 'equal',
    merged: {
      ...local,
      pagesRead: unionPages,
      lastSyncedAtIso: new Date().toISOString(),
    },
  };
}
