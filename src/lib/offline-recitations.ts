export interface OfflineSurahMeta {
  key: string; // `${reciterId}:${surahNumber}`
  reciterId: string;
  reciterNameAr: string;
  surahNumber: number;
  surahNameAr: string;
  sizeBytes: number;
  mimeType: string;
  sourceUrl: string;
  downloadedAtIso: string;
}

interface OfflineSurahRecord extends OfflineSurahMeta {
  blob: Blob;
}

const DB_NAME = 'hifz_offline_surahs';
const STORE_NAME = 'surahs';
const DB_VERSION = 1;

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function offlineSurahKey(reciterId: string, surahNumber: number): string {
  return `${reciterId}:${surahNumber}`;
}

export async function downloadAndSaveOfflineSurah(params: {
  reciterId: string;
  reciterNameAr: string;
  surahNumber: number;
  surahNameAr: string;
  sourceUrl: string;
  signal?: AbortSignal;
  onProgress?: (loadedBytes: number, totalBytes: number | null) => void;
}): Promise<OfflineSurahMeta> {
  const res = await fetch(params.sourceUrl, { signal: params.signal });
  if (!res.ok) {
    throw new Error(`تعذر تنزيل التسجيل من المصدر (HTTP ${res.status}).`);
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.startsWith('audio/') && !contentType.includes('octet-stream')) {
    throw new Error('الملف الذي أعاده المصدر ليس ملفًا صوتيًا صالحًا.');
  }

  const headerLen = Number(res.headers.get('content-length') || '0');
  const totalBytes = Number.isFinite(headerLen) && headerLen > 0 ? headerLen : null;

  let blob: Blob;
  if (res.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let loaded = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        loaded += value.byteLength;
        params.onProgress?.(loaded, totalBytes);
      }
    }
    blob = new Blob(chunks as BlobPart[], { type: contentType || 'audio/mpeg' });
  } else {
    blob = await res.blob();
    params.onProgress?.(blob.size, totalBytes ?? blob.size);
  }

  if (blob.size === 0) {
    throw new Error('الملف الصوتي فارغ؛ لم يُحفظ للاستماع بدون إنترنت.');
  }

  // Ensure complete download when Content-Length is reported
  if (totalBytes !== null && blob.size < totalBytes) {
    throw new Error('التنزيل غير مكتمل؛ لم تُحفظ السورة لتفادي تسجيل ناقص.');
  }

  const key = offlineSurahKey(params.reciterId, params.surahNumber);
  const record: OfflineSurahRecord = {
    key,
    reciterId: params.reciterId,
    reciterNameAr: params.reciterNameAr,
    surahNumber: params.surahNumber,
    surahNameAr: params.surahNameAr,
    sizeBytes: blob.size,
    mimeType: blob.type || 'audio/mpeg',
    sourceUrl: params.sourceUrl,
    downloadedAtIso: new Date().toISOString(),
    blob,
  };

  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  const { blob: _omit, ...meta } = record;
  void _omit;
  return meta;
}

export async function getOfflineSurahBlob(reciterId: string, surahNumber: number): Promise<Blob | null> {
  const key = offlineSurahKey(reciterId, surahNumber);
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(key);
    req.onsuccess = () => {
      const rec = req.result as OfflineSurahRecord | undefined;
      resolve(rec?.blob ?? null);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function listOfflineSurahs(): Promise<OfflineSurahMeta[]> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      const items = ((req.result as OfflineSurahRecord[]) || []).map(({ blob: _omit, ...meta }) => {
        void _omit;
        return meta;
      });
      items.sort((a, b) => b.downloadedAtIso.localeCompare(a.downloadedAtIso));
      resolve(items);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function deleteOfflineSurah(key: string): Promise<void> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAllOfflineSurahs(): Promise<void> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getBrowserStorageEstimate(): Promise<{ usage: number | null; quota: number | null }> {
  try {
    if (navigator.storage && typeof navigator.storage.estimate === 'function') {
      const est = await navigator.storage.estimate();
      return {
        usage: typeof est.usage === 'number' ? est.usage : null,
        quota: typeof est.quota === 'number' ? est.quota : null,
      };
    }
  } catch {
    // ignore unsupported estimate
  }
  return { usage: null, quota: null };
}

export function formatBytesAr(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 م.ب';
  if (bytes < 1024) return `${bytes} بايت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} ك.ب`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} م.ب`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} ج.ب`;
}
