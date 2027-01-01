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
import {
  loadLocalChallengeParticipations,
  saveLocalChallengeParticipations,
  type LocalChallengeParticipation,
} from './challenges-groups';
import {
  loadLocalDhikrProgress,
  saveLocalDhikrProgress,
  type DhikrDailyProgress,
} from './dhikr-journey';
import { db } from './firebase';
import { isOfflineOrUnavailableError } from './firestore-errors';
import {
  getLibraryStatusMap,
  loadLocalLibraryState,
  saveLocalLibraryState,
  type LibraryReadingStatus,
  type LocalLibraryState,
} from './islamic-library';

export type SyncStatusKind = 'synced' | 'offline' | 'unverified' | 'error';

export interface PlatformSyncResult<T> {
  data: T;
  status: SyncStatusKind;
  messageAr: string;
}

function safeDocId(uid: string, itemId: string): string {
  return `${uid}_${itemId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
}

/**
 * Pure conflict-resolution helper for Dhikr daily progress.
 * Keeps newer reminder settings and monotonically takes the highest completed count for the same date.
 */
export function mergeDhikrProgressRecords(
  local: DhikrDailyProgress,
  remote: {
    dateKey: string;
    completedCount: number;
    reminderEnabled: boolean;
    reminderTime: string;
    clientUpdatedAtMs: number;
  },
): { merged: DhikrDailyProgress; mergedCompletedCount: number; needsRemotePush: boolean } {
  const localMs = local.updatedAtMs || 0;
  const remoteMs = remote.clientUpdatedAtMs || 0;
  const sameDay = local.dateKey === remote.dateKey;
  const mergedCompletedCount = sameDay
    ? Math.max(local.completedIds.length, Math.max(0, Math.min(200, Math.floor(remote.completedCount))))
    : local.completedIds.length;
  const localWinsPrefs = localMs >= remoteMs;

  const merged: DhikrDailyProgress = {
    ...local,
    reminderEnabled: localWinsPrefs ? local.reminderEnabled : remote.reminderEnabled,
    reminderTime: localWinsPrefs ? local.reminderTime : remote.reminderTime,
    updatedAtMs: Math.max(localMs, remoteMs),
  };

  const needsRemotePush =
    !sameDay ||
    local.completedIds.length > remote.completedCount ||
    localMs > remoteMs;

  return { merged, mergedCompletedCount, needsRemotePush };
}

/**
 * Pure conflict-resolution helper for Library bookmarks (saved | reading | completed).
 */
export function mergeLibraryStatusMaps(
  localMap: Record<string, { status: LibraryReadingStatus; updatedAtMs: number }>,
  remoteMap: Record<string, { status: LibraryReadingStatus; updatedAtMs: number }>,
): {
  merged: Record<string, { status: LibraryReadingStatus; updatedAtMs: number }>;
  toPushIds: string[];
} {
  const merged: Record<string, { status: LibraryReadingStatus; updatedAtMs: number }> = { ...remoteMap };
  const toPushIds: string[] = [];

  for (const [bookId, localEntry] of Object.entries(localMap)) {
    const remoteEntry = remoteMap[bookId];
    if (!remoteEntry || localEntry.updatedAtMs > remoteEntry.updatedAtMs) {
      merged[bookId] = localEntry;
      toPushIds.push(bookId);
    }
  }
  return { merged, toPushIds };
}

/**
 * Pure conflict-resolution helper for Challenge participations (monotonic max on progressCount).
 */
export function mergeChallengeParticipations(
  localMap: Record<string, LocalChallengeParticipation>,
  remoteMap: Record<string, { challengeId: string; progressCount: number; updatedAtMs: number }>,
): {
  merged: Record<string, LocalChallengeParticipation>;
  toPushIds: string[];
} {
  const merged: Record<string, LocalChallengeParticipation> = { ...localMap };
  const toPushIds: string[] = [];

  for (const [challengeId, r] of Object.entries(remoteMap)) {
    const l = localMap[challengeId];
    if (!l) {
      merged[challengeId] = {
        challengeId,
        progressCount: r.progressCount,
        joinedAtIso: new Date(r.updatedAtMs || Date.now()).toISOString(),
        updatedAtMs: r.updatedAtMs || Date.now(),
      };
    } else {
      const bestCount = Math.max(l.progressCount, r.progressCount);
      merged[challengeId] = {
        ...l,
        progressCount: bestCount,
        updatedAtMs: Math.max(l.updatedAtMs ?? 0, r.updatedAtMs || 0),
      };
      if (l.progressCount > r.progressCount) {
        toPushIds.push(challengeId);
      }
    }
  }

  for (const [challengeId, l] of Object.entries(localMap)) {
    if (!remoteMap[challengeId] && !l.leftAtIso) {
      toPushIds.push(challengeId);
    }
  }

  return { merged, toPushIds };
}

// --- Cloud Sync Adapters ---

export async function syncDhikrProgressWithCloud(
  user: User | null,
  current?: DhikrDailyProgress,
): Promise<PlatformSyncResult<DhikrDailyProgress>> {
  const local = current ?? loadLocalDhikrProgress(user?.uid ?? null);
  if (!user) {
    return { data: local, status: 'unverified', messageAr: 'محفوظ محليًا (وضع الزائر).' };
  }
  if (!user.emailVerified) {
    return { data: local, status: 'unverified', messageAr: 'محفوظ محليًا. وثّق بريدك الإلكتروني لتفعيل المزامنة.' };
  }

  const docId = safeDocId(user.uid, local.dateKey);
  const ref = doc(db, 'dhikr_progress', docId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      const { merged, mergedCompletedCount, needsRemotePush } = mergeDhikrProgressRecords(local, {
        dateKey: String(d.dateKey || local.dateKey),
        completedCount: Number(d.completedCount || 0),
        reminderEnabled: Boolean(d.reminderEnabled),
        reminderTime: typeof d.reminderTime === 'string' ? d.reminderTime : '06:30',
        clientUpdatedAtMs: Number(d.clientUpdatedAtMs || 0),
      });
      if (needsRemotePush) {
        await updateDoc(ref, {
          dateKey: merged.dateKey,
          completedCount: mergedCompletedCount,
          reminderEnabled: merged.reminderEnabled,
          reminderTime: merged.reminderTime.slice(0, 10),
          clientUpdatedAtMs: Math.max(1, Math.floor(merged.updatedAtMs || Date.now())),
          updatedAt: serverTimestamp(),
        });
      }
      saveLocalDhikrProgress(merged, user.uid);
      return { data: merged, status: 'synced', messageAr: 'تمت مزامنة ورد الأذكار بأمان.' };
    }

    await setDoc(ref, {
      ownerId: user.uid,
      dateKey: local.dateKey,
      completedCount: Math.max(0, Math.min(200, local.completedIds.length)),
      reminderEnabled: local.reminderEnabled,
      reminderTime: local.reminderTime.slice(0, 10),
      clientUpdatedAtMs: Math.max(1, Math.floor(local.updatedAtMs || Date.now())),
      updatedAt: serverTimestamp(),
    });
    return { data: local, status: 'synced', messageAr: 'تم حفظ ورد الأذكار سحابيًا.' };
  } catch (err) {
    if (isOfflineOrUnavailableError(err)) {
      return { data: local, status: 'offline', messageAr: 'وضع عدم الاتصال: تقدمك محفوظ محليًا وسيُزامن لاحقًا.' };
    }
    return {
      data: local,
      status: 'error',
      messageAr: 'التقدم محفوظ محليًا (بانتظار تفعيل قواعد المزامنة على السحابة).',
    };
  }
}

export async function syncLibraryBookmarksWithCloud(
  user: User | null,
  current?: LocalLibraryState,
): Promise<PlatformSyncResult<LocalLibraryState>> {
  const local = current ?? loadLocalLibraryState(user?.uid ?? null);
  if (!user) {
    return { data: local, status: 'unverified', messageAr: 'محفوظ محليًا (وضع الزائر).' };
  }
  if (!user.emailVerified) {
    return { data: local, status: 'unverified', messageAr: 'محفوظ محليًا. وثّق بريدك الإلكتروني لتفعيل المزامنة.' };
  }

  try {
    const q = query(collection(db, 'library_bookmarks'), where('ownerId', '==', user.uid), limit(100));
    const snap = await getDocs(q);
    const remoteMap: Record<string, { status: LibraryReadingStatus; updatedAtMs: number }> = {};
    for (const d of snap.docs) {
      const x = d.data();
      const status = x.status;
      if (status !== 'saved' && status !== 'reading' && status !== 'completed') continue;
      remoteMap[String(x.bookId)] = {
        status,
        updatedAtMs: Number(x.clientUpdatedAtMs || 0),
      };
    }

    const localMap = getLibraryStatusMap(local);
    const { merged, toPushIds } = mergeLibraryStatusMaps(localMap, remoteMap);

    for (const bookId of toPushIds.slice(0, 25)) {
      const entry = merged[bookId];
      if (!entry) continue;
      const docId = safeDocId(user.uid, bookId);
      const ref = doc(db, 'library_bookmarks', docId);
      const exists = Boolean(remoteMap[bookId]);
      if (exists) {
        await updateDoc(ref, {
          status: entry.status,
          clientUpdatedAtMs: Math.max(1, Math.floor(entry.updatedAtMs || Date.now())),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ownerId: user.uid,
          bookId: bookId.slice(0, 80),
          status: entry.status,
          clientUpdatedAtMs: Math.max(1, Math.floor(entry.updatedAtMs || Date.now())),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    const nextState: LocalLibraryState = {
      bookmarkedIds: [],
      readingIds: [],
      completedIds: [],
      updatedAtById: {},
    };
    for (const [bookId, entry] of Object.entries(merged)) {
      nextState.updatedAtById![bookId] = entry.updatedAtMs;
      if (entry.status === 'completed') nextState.completedIds!.push(bookId);
      else if (entry.status === 'reading') nextState.readingIds.push(bookId);
      else nextState.bookmarkedIds.push(bookId);
    }
    saveLocalLibraryState(nextState, user.uid);
    return { data: nextState, status: 'synced', messageAr: 'تمت مزامنة مفضلة المكتبة وقائمة القراءة.' };
  } catch (err) {
    if (isOfflineOrUnavailableError(err)) {
      return { data: local, status: 'offline', messageAr: 'وضع عدم الاتصال: المفضلة محفوظة محليًا.' };
    }
    return {
      data: local,
      status: 'error',
      messageAr: 'المفضلة محفوظة محليًا (بانتظار تفعيل قواعد المزامنة على السحابة).',
    };
  }
}

export async function removeLibraryBookmarkFromCloud(
  user: User | null,
  bookId: string,
): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  try {
    await deleteDoc(doc(db, 'library_bookmarks', safeDocId(user.uid, bookId)));
    return true;
  } catch {
    return false;
  }
}

export async function syncChallengeParticipationsWithCloud(
  user: User | null,
  current?: Record<string, LocalChallengeParticipation>,
): Promise<PlatformSyncResult<Record<string, LocalChallengeParticipation>>> {
  const local = current ?? loadLocalChallengeParticipations(user?.uid ?? null);
  if (!user) {
    return { data: local, status: 'unverified', messageAr: 'محفوظ محليًا (وضع الزائر).' };
  }
  if (!user.emailVerified) {
    return { data: local, status: 'unverified', messageAr: 'محفوظ محليًا. وثّق بريدك الإلكتروني لتفعيل المزامنة.' };
  }

  try {
    const q = query(collection(db, 'challenge_participations'), where('ownerId', '==', user.uid), limit(50));
    const snap = await getDocs(q);
    const remoteMap: Record<string, { challengeId: string; progressCount: number; updatedAtMs: number }> = {};
    for (const d of snap.docs) {
      const x = d.data();
      const chId = String(x.challengeId || '');
      if (!chId) continue;
      remoteMap[chId] = {
        challengeId: chId,
        progressCount: Math.max(0, Math.min(365, Number(x.progressCount || 0))),
        updatedAtMs: Number(x.clientUpdatedAtMs || 0),
      };
    }

    const { merged, toPushIds } = mergeChallengeParticipations(local, remoteMap);
    for (const chId of toPushIds.slice(0, 20)) {
      const entry = merged[chId];
      if (!entry) continue;
      const docId = safeDocId(user.uid, chId);
      const ref = doc(db, 'challenge_participations', docId);
      const desiredCount = Math.max(0, Math.min(365, Math.floor(entry.progressCount)));
      const existingRemote = remoteMap[chId];
      const boundedCount = existingRemote
        ? Math.min(desiredCount, existingRemote.progressCount + 1)
        : Math.min(1, desiredCount);
      const payload = {
        ownerId: user.uid,
        challengeId: chId.slice(0, 80),
        progressCount: boundedCount,
        clientUpdatedAtMs: Math.max(1, Math.floor(entry.updatedAtMs || Date.now())),
        updatedAt: serverTimestamp(),
      };
      if (existingRemote) {
        if (boundedCount >= existingRemote.progressCount) {
          await updateDoc(ref, payload);
        }
      } else {
        await setDoc(ref, payload);
      }
    }

    saveLocalChallengeParticipations(merged, user.uid);
    return { data: merged, status: 'synced', messageAr: 'تمت مزامنة التحديات (client-reported).' };
  } catch (err) {
    if (isOfflineOrUnavailableError(err)) {
      return { data: local, status: 'offline', messageAr: 'وضع عدم الاتصال: التحديات محفوظة محليًا.' };
    }
    return {
      data: local,
      status: 'error',
      messageAr: 'التحديات محفوظة محليًا (بانتظار تفعيل قواعد المزامنة على السحابة).',
    };
  }
}

export async function deleteChallengeParticipationFromCloud(
  user: User | null,
  challengeId: string,
): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  try {
    await deleteDoc(doc(db, 'challenge_participations', safeDocId(user.uid, challengeId)));
    return true;
  } catch {
    return false;
  }
}
