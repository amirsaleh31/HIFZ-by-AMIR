import { addDoc, collection, getDocs, limit, query, serverTimestamp, where } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from './firebase';
import { isOfflineOrUnavailableError } from './firestore-errors';

export interface GuestMemorizationSession {
  id: string;
  surahNumber: number;
  startAyah: number;
  endAyah: number;
  masteryLevel: number;
  status: 'memorized' | 'learning' | 'needs_review';
  memorizedCount: number;
  mistakeCount: number;
  createdAtIso: string;
}

export interface GuestRevisionItem {
  id: string;
  surahNumber: number;
  startAyah: number;
  endAyah: number;
  intervalDays: number;
  easeFactor: number;
  qualityScore: number;
  dueDateIso: string;
  needsHardReview: boolean;
  updatedAtIso: string;
}

export interface GuestErrorLogEntry {
  id: string;
  surahNumber: number;
  ayahNumber: number;
  note: string;
  count: number;
  lastAtIso: string;
}

export interface GuestStudyPlan {
  dailyAyahGoal: number;
  daysPerWeek: number;
  targetAyahs: number;
  startDateIso: string;
}

export interface GuestStoreState {
  sessions: GuestMemorizationSession[];
  revisions: GuestRevisionItem[];
  errorLogs: GuestErrorLogEntry[];
  achievements: string[];
  dailyActivity: Record<string, number>; // YYYY-MM-DD -> ayahs practiced
  listeningSeconds: number;
  plan: GuestStudyPlan;
  lastSyncedAtIso: string | null;
}

const GUEST_STORE_KEY = 'hifz-guest-store-v1';

export function getTodayIsoDate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function createInitialGuestStore(): GuestStoreState {
  return {
    sessions: [],
    revisions: [],
    errorLogs: [],
    achievements: [],
    dailyActivity: {},
    listeningSeconds: 0,
    plan: {
      dailyAyahGoal: 5,
      daysPerWeek: 5,
      targetAyahs: 6236,
      startDateIso: getTodayIsoDate(),
    },
    lastSyncedAtIso: null,
  };
}

export function loadGuestStore(): GuestStoreState {
  const fallback = createInitialGuestStore();
  try {
    const raw = window.localStorage.getItem(GUEST_STORE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<GuestStoreState>;
    return {
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions.slice(0, 200) : [],
      revisions: Array.isArray(parsed.revisions) ? parsed.revisions.slice(0, 200) : [],
      errorLogs: Array.isArray(parsed.errorLogs) ? parsed.errorLogs.slice(0, 100) : [],
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements.slice(0, 50) : [],
      dailyActivity:
        parsed.dailyActivity && typeof parsed.dailyActivity === 'object' ? parsed.dailyActivity : {},
      listeningSeconds:
        typeof parsed.listeningSeconds === 'number' && Number.isFinite(parsed.listeningSeconds)
          ? Math.max(0, parsed.listeningSeconds)
          : 0,
      plan:
        parsed.plan && typeof parsed.plan === 'object'
          ? {
              dailyAyahGoal: Math.max(1, Math.min(100, Number(parsed.plan.dailyAyahGoal) || 5)),
              daysPerWeek: Math.max(1, Math.min(7, Number(parsed.plan.daysPerWeek) || 5)),
              targetAyahs: Math.max(1, Math.min(6236, Number(parsed.plan.targetAyahs) || 6236)),
              startDateIso: String(parsed.plan.startDateIso || getTodayIsoDate()),
            }
          : fallback.plan,
      lastSyncedAtIso: typeof parsed.lastSyncedAtIso === 'string' ? parsed.lastSyncedAtIso : null,
    };
  } catch {
    return fallback;
  }
}

export function saveGuestStore(state: GuestStoreState): void {
  try {
    window.localStorage.setItem(GUEST_STORE_KEY, JSON.stringify(state));
  } catch {
    // Gracefully handle quota/storage disabled errors
  }
}

export function recordGuestSession(
  input: Omit<GuestMemorizationSession, 'id' | 'createdAtIso'>,
  revision: Omit<GuestRevisionItem, 'id' | 'updatedAtIso'>,
): GuestStoreState {
  const store = loadGuestStore();
  const nowIso = new Date().toISOString();
  const today = getTodayIsoDate();

  const nextSession: GuestMemorizationSession = {
    ...input,
    id: `gs-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAtIso: nowIso,
  };

  const nextRevision: GuestRevisionItem = {
    ...revision,
    id: `gr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    updatedAtIso: nowIso,
  };

  const rangeSpan = Math.max(1, input.endAyah - input.startAyah + 1);
  const nextAchievements = new Set(store.achievements);
  nextAchievements.add('أول جلسة حفظ محلية');
  const nextMemorizedTotal =
    store.sessions.reduce((acc, s) => acc + s.memorizedCount, 0) + input.memorizedCount;
  if (nextMemorizedTotal >= 10) nextAchievements.add('حفظ ١٠ آيات فأكثر');
  if (nextMemorizedTotal >= 50) nextAchievements.add('همة ٥٠ آية');

  const nextErrors = [...store.errorLogs];
  if (input.masteryLevel <= 2) {
    const existingIdx = nextErrors.findIndex(
      (e) => e.surahNumber === input.surahNumber && e.ayahNumber === input.startAyah,
    );
    if (existingIdx >= 0) {
      nextErrors[existingIdx] = {
        ...nextErrors[existingIdx],
        count: nextErrors[existingIdx].count + 1,
        lastAtIso: nowIso,
      };
    } else {
      nextErrors.unshift({
        id: `ge-${Date.now()}`,
        surahNumber: input.surahNumber,
        ayahNumber: input.startAyah,
        note: `مراجعة نطاق الآيات ${input.startAyah}–${input.endAyah}`,
        count: 1,
        lastAtIso: nowIso,
      });
    }
  }

  const nextState: GuestStoreState = {
    ...store,
    sessions: [nextSession, ...store.sessions].slice(0, 200),
    revisions: [nextRevision, ...store.revisions].slice(0, 200),
    errorLogs: nextErrors.slice(0, 100),
    achievements: Array.from(nextAchievements),
    dailyActivity: {
      ...store.dailyActivity,
      [today]: (store.dailyActivity[today] || 0) + rangeSpan,
    },
  };
  saveGuestStore(nextState);
  return nextState;
}

export function updateGuestRevision(
  id: string,
  patch: Partial<Pick<GuestRevisionItem, 'intervalDays' | 'easeFactor' | 'qualityScore' | 'dueDateIso' | 'needsHardReview'>>,
): GuestStoreState {
  const store = loadGuestStore();
  const nowIso = new Date().toISOString();
  const nextRevisions = store.revisions.map((r) =>
    r.id === id ? { ...r, ...patch, updatedAtIso: nowIso } : r,
  );
  const target = store.revisions.find((r) => r.id === id);
  const nextErrors = [...store.errorLogs];
  if (target && patch.qualityScore !== undefined && patch.qualityScore <= 2) {
    const idx = nextErrors.findIndex(
      (e) => e.surahNumber === target.surahNumber && e.ayahNumber === target.startAyah,
    );
    if (idx >= 0) {
      nextErrors[idx] = { ...nextErrors[idx], count: nextErrors[idx].count + 1, lastAtIso: nowIso };
    } else {
      nextErrors.unshift({
        id: `ge-${Date.now()}`,
        surahNumber: target.surahNumber,
        ayahNumber: target.startAyah,
        note: `تحتاج تثبيت الآيات ${target.startAyah}–${target.endAyah}`,
        count: 1,
        lastAtIso: nowIso,
      });
    }
  }

  const nextState: GuestStoreState = {
    ...store,
    revisions: nextRevisions,
    errorLogs: nextErrors.slice(0, 100),
  };
  saveGuestStore(nextState);
  return nextState;
}

export function addGuestListeningSeconds(seconds: number): void {
  if (!Number.isFinite(seconds) || seconds <= 0) return;
  const store = loadGuestStore();
  saveGuestStore({
    ...store,
    listeningSeconds: Math.min(3600000, store.listeningSeconds + Math.round(seconds)),
  });
}

export function computeStreakDays(dailyActivity: Record<string, number>): number {
  let streak = 0;
  const today = new Date();
  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if ((dailyActivity[key] || 0) > 0) {
      streak += 1;
    } else if (i === 0) {
      continue;
    } else {
      break;
    }
  }
  return streak;
}

export function hasPendingGuestData(store: GuestStoreState): boolean {
  return store.sessions.length > 0 || store.revisions.length > 0;
}

/**
 * Syncs local Guest Mode memorization & revision records to the signed-in user's Firestore account.
 * Clears local unsynced queue ONLY after all writes succeed so data is never lost.
 */
export async function syncGuestDataToCloud(user: User): Promise<{
  syncedSessions: number;
  syncedRevisions: number;
  message: string;
}> {
  if (!user.emailVerified) {
    throw new Error('يرجى توثيق بريدك الإلكتروني أولًا قبل مزامنة بيانات الزائر.');
  }

  const store = loadGuestStore();
  if (!hasPendingGuestData(store)) {
    return {
      syncedSessions: 0,
      syncedRevisions: 0,
      message: 'لا توجد بيانات محلية بانتظار المزامنة.',
    };
  }

  try {
    let syncedSessions = 0;
    for (const s of store.sessions) {
      await addDoc(collection(db, 'memorization_progress'), {
        ownerId: user.uid,
        surahNumber: s.surahNumber,
        startAyah: s.startAyah,
        endAyah: s.endAyah,
        masteryLevel: s.masteryLevel,
        status: s.status,
        memorizedCount: s.memorizedCount,
        mistakeCount: s.mistakeCount,
        lastPracticedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      syncedSessions += 1;
    }

    let syncedRevisions = 0;
    for (const r of store.revisions) {
      await addDoc(collection(db, 'revision_records'), {
        ownerId: user.uid,
        surahNumber: r.surahNumber,
        startAyah: r.startAyah,
        endAyah: r.endAyah,
        intervalDays: r.intervalDays,
        easeFactor: r.easeFactor,
        qualityScore: r.qualityScore,
        dueDateIso: r.dueDateIso,
        needsHardReview: r.needsHardReview,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      syncedRevisions += 1;
    }

    if (syncedSessions > 0) {
      const achQ = query(
        collection(db, 'achievements'),
        where('ownerId', '==', user.uid),
        where('badgeKey', '==', 'guest_synced'),
        limit(1),
      );
      const achSnap = await getDocs(achQ);
      if (achSnap.empty) {
        await addDoc(collection(db, 'achievements'), {
          ownerId: user.uid,
          badgeKey: 'guest_synced',
          titleAr: 'مزامنة رحلة الزائر',
          unlockedAt: serverTimestamp(),
        });
      }
    }

    saveGuestStore({
      ...store,
      sessions: [],
      revisions: [],
      lastSyncedAtIso: new Date().toISOString(),
    });

    return {
      syncedSessions,
      syncedRevisions,
      message: `تمت مزامنة ${syncedSessions} جلسة حفظ و${syncedRevisions} سجل مراجعة إلى حسابك بنجاح.`,
    };
  } catch (error) {
    if (isOfflineOrUnavailableError(error)) {
      throw new Error('تعذرت المزامنة الآن لأن الاتصال بقاعدة البيانات غير متاح. بقيت بياناتك محفوظة محليًا.');
    }
    throw error;
  }
}
