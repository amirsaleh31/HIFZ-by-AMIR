import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from './firebase';
import { OperationType, handleFirestoreError, isOfflineOrUnavailableError } from './firestore-errors';
import {
  loadLocalMushafProgress,
  mergeMushafProgress,
  saveLocalMushafProgress,
  type MushafBookmark,
  type MushafProgressState,
  type MushafReadingMode,
  type MushafReadingTheme,
} from './mushaf-storage';

const MASK_HEX_LEN = 151; // ceil(604 / 4) = 151 hex chars

/**
 * Encodes read page numbers (1..604) into a fixed-length 151-char hex bitmask string.
 * Avoids unbounded arrays in Firestore documents while preserving exact per-page state.
 */
export function encodePagesReadMask(pages: number[]): string {
  const nibbles = new Uint8Array(MASK_HEX_LEN);
  for (const p of pages) {
    if (!Number.isInteger(p) || p < 1 || p > 604) continue;
    const bitIdx = p - 1;
    const nibIdx = Math.floor(bitIdx / 4);
    const bitInNib = bitIdx % 4;
    nibbles[nibIdx] |= 1 << bitInNib;
  }
  let out = '';
  for (let i = 0; i < MASK_HEX_LEN; i++) {
    out += nibbles[i].toString(16);
  }
  return out;
}

export function decodePagesReadMask(mask: unknown): number[] {
  if (typeof mask !== 'string' || mask.length !== MASK_HEX_LEN || !/^[0-9a-f]+$/i.test(mask)) {
    return [];
  }
  const pages: number[] = [];
  for (let i = 0; i < MASK_HEX_LEN; i++) {
    const val = parseInt(mask[i], 16);
    for (let b = 0; b < 4; b++) {
      if ((val & (1 << b)) !== 0) {
        const pageNum = i * 4 + b + 1;
        if (pageNum <= 604) pages.push(pageNum);
      }
    }
  }
  return pages;
}

export interface MushafSyncResult {
  progress: MushafProgressState;
  status: 'synced' | 'offline' | 'unverified' | 'error';
  message?: string;
}

function sanitizeBookmarkId(uid: string, rawId: string): string {
  const clean = `${uid}_${rawId}`.replace(/[^a-zA-Z0-9_-]/g, '_');
  return clean.slice(0, 128);
}

/**
 * Conflict-safe bidirectional sync of Mushaf reading progress and bookmarks.
 * Strictly skips cloud writes unless the user is authenticated AND emailVerified.
 * NEVER overwrites newer reading progress with older sync data.
 */
export async function syncMushafProgressWithCloud(
  user: User | null,
  localState?: MushafProgressState,
): Promise<MushafSyncResult> {
  const local = localState ?? loadLocalMushafProgress();
  if (!user) {
    return { progress: local, status: 'unverified', message: 'محفوظ محليًا (وضع الزائر).' };
  }
  if (!user.emailVerified) {
    return {
      progress: local,
      status: 'unverified',
      message: 'محفوظ محليًا. وثّق بريدك الإلكتروني لتفعيل المزامنة السحابية.',
    };
  }

  const ref = doc(db, 'mushaf_progress', user.uid);
  try {
    const snap = await getDoc(ref);
    let merged = local;
    let needsRemotePush = false;

    if (snap.exists()) {
      const d = snap.data();
      const remotePages = decodePagesReadMask(d.pagesReadMask);
      const remoteClientMs =
        typeof d.clientUpdatedAtMs === 'number' && Number.isFinite(d.clientUpdatedAtMs)
          ? Math.max(0, Math.floor(d.clientUpdatedAtMs))
          : 0;
      const mode: MushafReadingMode = d.mode === 'image' ? 'image' : 'text';
      const readingTheme: MushafReadingTheme =
        d.readingTheme === 'day' || d.readingTheme === 'sepia' || d.readingTheme === 'night'
          ? d.readingTheme
          : 'auto';

      const result = mergeMushafProgress(local, {
        lastPage: Number(d.lastPage || 1),
        lastSurah: Number(d.lastSurah || 1),
        lastAyah: Number(d.lastAyah || 1),
        mode,
        fontScale: Number(d.fontScale || 1.15),
        lineHeight: Number(d.lineHeight || 2.35),
        readingTheme,
        pagesRead: remotePages,
        clientUpdatedAtMs: remoteClientMs,
      });
      merged = result.merged;
      // Only push when local is strictly newer OR local contributed new read pages
      const remoteMask = encodePagesReadMask(remotePages);
      const unionMask = encodePagesReadMask(merged.pagesRead);
      needsRemotePush = result.winner === 'local' || unionMask !== remoteMask;

      if (needsRemotePush) {
        const nextClientMs = Math.max(merged.clientUpdatedAtMs, remoteClientMs);
        merged = { ...merged, clientUpdatedAtMs: nextClientMs };
        await updateDoc(ref, {
          lastPage: merged.lastPage,
          lastSurah: merged.lastSurah,
          lastAyah: merged.lastAyah,
          mode: merged.mode,
          fontScale: Number(merged.fontScale.toFixed(2)),
          lineHeight: Number(merged.lineHeight.toFixed(2)),
          readingTheme: merged.readingTheme,
          pagesReadCount: merged.pagesRead.length,
          pagesReadMask: unionMask,
          clientUpdatedAtMs: nextClientMs,
          updatedAt: serverTimestamp(),
        });
      }
    } else if (local.clientUpdatedAtMs > 0 || local.pagesRead.length > 0 || local.lastPage > 1) {
      await setDoc(ref, {
        ownerId: user.uid,
        lastPage: merged.lastPage,
        lastSurah: merged.lastSurah,
        lastAyah: merged.lastAyah,
        mode: merged.mode,
        fontScale: Number(merged.fontScale.toFixed(2)),
        lineHeight: Number(merged.lineHeight.toFixed(2)),
        readingTheme: merged.readingTheme,
        pagesReadCount: merged.pagesRead.length,
        pagesReadMask: encodePagesReadMask(merged.pagesRead),
        clientUpdatedAtMs: Math.max(1, Math.floor(merged.clientUpdatedAtMs || Date.now())),
        updatedAt: serverTimestamp(),
      });
    }

    // Merge bookmarks conservatively (bounded list query)
    const bmQ = query(
      collection(db, 'mushaf_bookmarks'),
      where('ownerId', '==', user.uid),
      limit(120),
    );
    const bmSnap = await getDocs(bmQ);
    const remoteById = new Map<string, MushafBookmark>();
    for (const docSnap of bmSnap.docs) {
      const b = docSnap.data();
      remoteById.set(docSnap.id, {
        id: docSnap.id,
        pageNumber: Math.max(1, Math.min(604, Number(b.pageNumber || 1))),
        surahNumber: Math.max(1, Math.min(114, Number(b.surahNumber || 1))),
        ayahNumber: Math.max(1, Math.min(286, Number(b.ayahNumber || 1))),
        label: typeof b.label === 'string' ? b.label.slice(0, 100) : '',
        createdAtIso: new Date().toISOString(),
        clientUpdatedAtMs:
          typeof b.clientUpdatedAtMs === 'number' && Number.isFinite(b.clientUpdatedAtMs)
            ? Math.max(0, Math.floor(b.clientUpdatedAtMs))
            : 0,
      });
    }

    const combinedMap = new Map<string, MushafBookmark>();
    for (const [id, bm] of remoteById.entries()) combinedMap.set(id, bm);
    for (const localBm of merged.bookmarks) {
      const docId = sanitizeBookmarkId(user.uid, localBm.id);
      const existing = combinedMap.get(docId) ?? combinedMap.get(localBm.id);
      if (!existing || localBm.clientUpdatedAtMs >= existing.clientUpdatedAtMs) {
        combinedMap.set(docId, { ...localBm, id: docId });
      }
    }

    merged = {
      ...merged,
      bookmarks: Array.from(combinedMap.values())
        .sort((a, b) => b.clientUpdatedAtMs - a.clientUpdatedAtMs)
        .slice(0, 120),
      lastSyncedAtIso: new Date().toISOString(),
    };

    saveLocalMushafProgress(merged);
    return { progress: merged, status: 'synced', message: 'تمت مزامنة موضع القراءة والعلامات.' };
  } catch (error) {
    if (isOfflineOrUnavailableError(error)) {
      return {
        progress: local,
        status: 'offline',
        message: 'تعمل الآن دون اتصال؛ تم حفظ تقدمك محليًا بأمان.',
      };
    }
    try {
      handleFirestoreError(error, OperationType.WRITE, `mushaf_progress/${user.uid}`);
    } catch {
      // Do not crash reader if cloud rules aren't deployed yet
    }
    return {
      progress: local,
      status: 'error',
      message: 'تعذرت المزامنة السحابية مؤقتًا؛ بقي تقدمك وعلاماتك محفوظة محليًا.',
    };
  }
}

export async function pushMushafBookmarkToCloud(
  user: User | null,
  bookmark: MushafBookmark,
): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  const docId = sanitizeBookmarkId(user.uid, bookmark.id);
  const ref = doc(db, 'mushaf_bookmarks', docId);
  try {
    const snap = await getDoc(ref);
    const payload = {
      ownerId: user.uid,
      pageNumber: Math.max(1, Math.min(604, Math.floor(bookmark.pageNumber))),
      surahNumber: Math.max(1, Math.min(114, Math.floor(bookmark.surahNumber))),
      ayahNumber: Math.max(1, Math.min(286, Math.floor(bookmark.ayahNumber))),
      label: bookmark.label.trim().slice(0, 100),
      clientUpdatedAtMs: Math.max(1, Math.floor(bookmark.clientUpdatedAtMs || Date.now())),
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
    return true;
  } catch (err) {
    if (!isOfflineOrUnavailableError(err)) {
      console.warn('Could not sync Mushaf bookmark:', err);
    }
    return false;
  }
}

export async function deleteMushafBookmarkFromCloud(
  user: User | null,
  bookmarkId: string,
): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  const docId = sanitizeBookmarkId(user.uid, bookmarkId);
  try {
    await deleteDoc(doc(db, 'mushaf_bookmarks', docId));
    if (docId !== bookmarkId && /^[a-zA-Z0-9_-]+$/.test(bookmarkId)) {
      await deleteDoc(doc(db, 'mushaf_bookmarks', bookmarkId)).catch(() => {});
    }
    return true;
  } catch (err) {
    if (!isOfflineOrUnavailableError(err)) {
      console.warn('Could not delete Mushaf bookmark from cloud:', err);
    }
    return false;
  }
}
