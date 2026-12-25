import { addDoc, collection, doc, getDoc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from './firebase';
import { isOfflineOrUnavailableError } from './firestore-errors';
import type { EngineState, RecitationErrorType } from './smart-recitation-engine';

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
  successCount?: number;
  mistakeCount?: number;
  promptCount?: number;
  consecutiveClean?: number;
  flaggedForExtraReview?: boolean;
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

export interface GuestRecitationSession {
  id: string;
  surahNumber: number;
  startAyah: number;
  endAyah: number;
  transcriptPreview: string;
  matchRatio: number;
  matchedCount: number;
  totalWords: number;
  wordsToReviewCount: number;
  promptedCount: number;
  mastered: boolean;
  durationSec?: number;
  createdAtIso: string;
}

export interface GuestDifficultWord {
  id: string;
  surahNumber: number;
  ayahNumber: number;
  wordIndex: number;
  wordText: string;
  errorCount: number;
  sessionCount: number;
  lastErrorType: RecitationErrorType;
  resolved: boolean;
  updatedAtIso: string;
}

export interface GuestPromptedWord {
  id: string;
  surahNumber: number;
  ayahNumber: number;
  wordIndex: number;
  wordText: string;
  promptCount: number;
  lastAtIso: string;
}

export interface GuestSyncedIds {
  sessions: string[];
  revisions: string[];
  recitationSessions: string[];
  difficultWords: string[];
}

export interface GuestStoreState {
  sessions: GuestMemorizationSession[];
  revisions: GuestRevisionItem[];
  errorLogs: GuestErrorLogEntry[];
  recitationSessions: GuestRecitationSession[];
  difficultWords: GuestDifficultWord[];
  promptedWords: GuestPromptedWord[];
  syncedIds: GuestSyncedIds;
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
    recitationSessions: [],
    difficultWords: [],
    promptedWords: [],
    syncedIds: {
      sessions: [],
      revisions: [],
      recitationSessions: [],
      difficultWords: [],
    },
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
    const syncedRaw = parsed.syncedIds;
    return {
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions.slice(0, 200) : [],
      revisions: Array.isArray(parsed.revisions) ? parsed.revisions.slice(0, 200) : [],
      errorLogs: Array.isArray(parsed.errorLogs) ? parsed.errorLogs.slice(0, 100) : [],
      recitationSessions: Array.isArray(parsed.recitationSessions) ? parsed.recitationSessions.slice(0, 200) : [],
      difficultWords: Array.isArray(parsed.difficultWords) ? parsed.difficultWords.slice(0, 300) : [],
      promptedWords: Array.isArray(parsed.promptedWords) ? parsed.promptedWords.slice(0, 300) : [],
      syncedIds: {
        sessions: Array.isArray(syncedRaw?.sessions) ? syncedRaw.sessions.slice(0, 300) : [],
        revisions: Array.isArray(syncedRaw?.revisions) ? syncedRaw.revisions.slice(0, 300) : [],
        recitationSessions: Array.isArray(syncedRaw?.recitationSessions)
          ? syncedRaw.recitationSessions.slice(0, 300)
          : [],
        difficultWords: Array.isArray(syncedRaw?.difficultWords) ? syncedRaw.difficultWords.slice(0, 400) : [],
      },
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
  patch: Partial<
    Pick<
      GuestRevisionItem,
      | 'intervalDays'
      | 'easeFactor'
      | 'qualityScore'
      | 'dueDateIso'
      | 'needsHardReview'
      | 'successCount'
      | 'mistakeCount'
      | 'promptCount'
      | 'consecutiveClean'
      | 'flaggedForExtraReview'
    >
  >,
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

export function toggleGuestRevisionExtraFlag(id: string, flagged: boolean): GuestStoreState {
  const store = loadGuestStore();
  const nowIso = new Date().toISOString();
  const nextState: GuestStoreState = {
    ...store,
    revisions: store.revisions.map((r) =>
      r.id === id
        ? {
            ...r,
            flaggedForExtraReview: flagged,
            needsHardReview: flagged ? true : r.needsHardReview,
            updatedAtIso: nowIso,
          }
        : r,
    ),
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

/**
 * Persists a smart recitation session report locally for Guest Mode (metadata only; ZERO audio blobs).
 * Also updates local difficultWords & promptedWords so the Guest Report works immediately.
 */
export function recordGuestRecitationSession(params: {
  surahNumber: number;
  startAyah: number;
  endAyah: number;
  transcriptPreview: string;
  totalWords: number;
  state: EngineState;
  mastered: boolean;
  durationSec?: number;
}): { savedWordsCount: number; savedPromptedCount: number; store: GuestStoreState } {
  const store = loadGuestStore();
  const nowIso = new Date().toISOString();
  const totalWords = Math.max(1, params.totalWords);
  const ratio = Number(Math.min(1, params.state.matchedCount / totalWords).toFixed(2));
  const uniqueErrorWordIds = new Set(params.state.errors.map((e) => `${e.ayahNumber}:${e.wordIndex}`));

  const newSession: GuestRecitationSession = {
    id: `grs-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    surahNumber: params.surahNumber,
    startAyah: params.startAyah,
    endAyah: params.endAyah,
    transcriptPreview: params.transcriptPreview.trim().slice(0, 2000),
    matchRatio: ratio,
    matchedCount: params.state.matchedCount,
    totalWords,
    wordsToReviewCount: uniqueErrorWordIds.size,
    promptedCount: params.state.promptedWords?.length ?? 0,
    mastered: params.mastered,
    durationSec: typeof params.durationSec === 'number' && params.durationSec > 0
      ? Math.min(14400, Math.round(params.durationSec))
      : undefined,
    createdAtIso: nowIso,
  };

  // Aggregate difficult words by exact surah/ayah/word coordinates
  const difficultMap = new Map<string, GuestDifficultWord>();
  for (const w of store.difficultWords) {
    difficultMap.set(w.id, w);
  }
  const byWord = new Map<string, { wordText: string; surah: number; ayah: number; wordIndex: number; lastType: RecitationErrorType; count: number }>();
  for (const err of params.state.errors) {
    const key = `gw_${err.surahNumber}_${err.ayahNumber}_${err.wordIndex}`;
    const prev = byWord.get(key);
    byWord.set(key, {
      wordText: err.expectedWord.trim().slice(0, 80) || '—',
      surah: err.surahNumber,
      ayah: err.ayahNumber,
      wordIndex: err.wordIndex,
      lastType: err.type,
      count: (prev?.count ?? 0) + 1,
    });
  }
  let savedWordsCount = 0;
  const unmarkSyncedWords = new Set<string>();
  for (const [id, entry] of byWord.entries()) {
    const existing = difficultMap.get(id);
    if (existing) {
      difficultMap.set(id, {
        ...existing,
        wordText: entry.wordText,
        errorCount: Math.min(1000, existing.errorCount + entry.count),
        sessionCount: Math.min(1000, existing.sessionCount + 1),
        lastErrorType: entry.lastType,
        resolved: false,
        updatedAtIso: nowIso,
      });
    } else {
      difficultMap.set(id, {
        id,
        surahNumber: entry.surah,
        ayahNumber: entry.ayah,
        wordIndex: entry.wordIndex,
        wordText: entry.wordText,
        errorCount: Math.min(1000, Math.max(1, entry.count)),
        sessionCount: 1,
        lastErrorType: entry.lastType,
        resolved: false,
        updatedAtIso: nowIso,
      });
    }
    unmarkSyncedWords.add(id);
    savedWordsCount += 1;
  }

  // Aggregate prompted words separately from mistakes
  const promptMap = new Map<string, GuestPromptedWord>();
  for (const p of store.promptedWords) {
    promptMap.set(p.id, p);
  }
  let savedPromptedCount = 0;
  for (const p of params.state.promptedWords ?? []) {
    const id = `gp_${p.surahNumber}_${p.ayahNumber}_${p.wordIndex}`;
    const existing = promptMap.get(id);
    if (existing) {
      promptMap.set(id, {
        ...existing,
        wordText: p.wordText.trim().slice(0, 80) || existing.wordText,
        promptCount: existing.promptCount + 1,
        lastAtIso: nowIso,
      });
    } else {
      promptMap.set(id, {
        id,
        surahNumber: p.surahNumber,
        ayahNumber: p.ayahNumber,
        wordIndex: p.wordIndex,
        wordText: p.wordText.trim().slice(0, 80) || '—',
        promptCount: 1,
        lastAtIso: nowIso,
      });
    }
    savedPromptedCount += 1;
  }

  const nextState: GuestStoreState = {
    ...store,
    recitationSessions: [newSession, ...store.recitationSessions].slice(0, 200),
    difficultWords: Array.from(difficultMap.values())
      .sort((a, b) => Number(a.resolved) - Number(b.resolved) || b.errorCount - a.errorCount)
      .slice(0, 300),
    promptedWords: Array.from(promptMap.values())
      .sort((a, b) => b.promptCount - a.promptCount)
      .slice(0, 300),
    syncedIds: {
      ...store.syncedIds,
      difficultWords: store.syncedIds.difficultWords.filter((id) => !unmarkSyncedWords.has(id)),
    },
  };
  saveGuestStore(nextState);
  return { savedWordsCount, savedPromptedCount, store: nextState };
}

export function markGuestDifficultWordResolved(id: string): GuestStoreState {
  const store = loadGuestStore();
  const nextState: GuestStoreState = {
    ...store,
    difficultWords: store.difficultWords.map((w) =>
      w.id === id ? { ...w, resolved: true, updatedAtIso: new Date().toISOString() } : w,
    ),
    syncedIds: {
      ...store.syncedIds,
      difficultWords: store.syncedIds.difficultWords.filter((x) => x !== id),
    },
  };
  saveGuestStore(nextState);
  return nextState;
}

export function hasPendingGuestData(store: GuestStoreState): boolean {
  const unsyncedSessions = store.sessions.some((s) => !store.syncedIds.sessions.includes(s.id));
  const unsyncedRevisions = store.revisions.some((r) => !store.syncedIds.revisions.includes(r.id));
  const unsyncedRecitations = store.recitationSessions.some(
    (rs) => !store.syncedIds.recitationSessions.includes(rs.id),
  );
  const unsyncedWords = store.difficultWords.some(
    (w) => !store.syncedIds.difficultWords.includes(w.id),
  );
  return unsyncedSessions || unsyncedRevisions || unsyncedRecitations || unsyncedWords;
}

/**
 * Syncs local Guest Mode memorization, revision, recitation session, and difficult word records
 * to the signed-in user's verified Firestore account.
 * Tracks synced IDs after EACH individual write so mid-network failures never duplicate records on retry.
 */
export async function syncGuestDataToCloud(user: User): Promise<{
  syncedSessions: number;
  syncedRevisions: number;
  syncedRecitations: number;
  syncedDifficultWords: number;
  message: string;
}> {
  if (!user.emailVerified) {
    throw new Error('يرجى توثيق بريدك الإلكتروني أولًا قبل مزامنة بيانات الزائر.');
  }

  let store = loadGuestStore();
  if (!hasPendingGuestData(store)) {
    return {
      syncedSessions: 0,
      syncedRevisions: 0,
      syncedRecitations: 0,
      syncedDifficultWords: 0,
      message: 'لا توجد بيانات محلية بانتظار المزامنة.',
    };
  }

  let syncedSessions = 0;
  let syncedRevisions = 0;
  let syncedRecitations = 0;
  let syncedDifficultWords = 0;

  try {
    for (const s of store.sessions) {
      if (store.syncedIds.sessions.includes(s.id)) continue;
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
      store = {
        ...store,
        syncedIds: { ...store.syncedIds, sessions: [...store.syncedIds.sessions, s.id] },
      };
      saveGuestStore(store);
      syncedSessions += 1;
    }

    for (const r of store.revisions) {
      if (store.syncedIds.revisions.includes(r.id)) continue;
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
      store = {
        ...store,
        syncedIds: { ...store.syncedIds, revisions: [...store.syncedIds.revisions, r.id] },
      };
      saveGuestStore(store);
      syncedRevisions += 1;
    }

    for (const rs of store.recitationSessions) {
      if (store.syncedIds.recitationSessions.includes(rs.id)) continue;
      await addDoc(collection(db, 'recitation_sessions'), {
        ownerId: user.uid,
        surahNumber: rs.surahNumber,
        startAyah: rs.startAyah,
        endAyah: rs.endAyah,
        recognizedTextPreview: rs.transcriptPreview.trim().slice(0, 2000),
        matchRatio: Math.max(0, Math.min(1, rs.matchRatio)),
        wordsToReviewCount: Math.max(0, Math.min(1000, rs.wordsToReviewCount)),
        storedLocallyOnly: true,
        createdAt: serverTimestamp(),
      });
      store = {
        ...store,
        syncedIds: {
          ...store.syncedIds,
          recitationSessions: [...store.syncedIds.recitationSessions, rs.id],
        },
      };
      saveGuestStore(store);
      syncedRecitations += 1;
    }

    for (const w of store.difficultWords) {
      if (store.syncedIds.difficultWords.includes(w.id)) continue;
      const docId = `${user.uid}_w_${w.surahNumber}_${w.ayahNumber}_${w.wordIndex}`.slice(0, 128);
      const ref = doc(db, 'difficult_words', docId);
      const snap = await getDoc(ref);
      const safeWord = w.wordText.trim().slice(0, 80) || '—';
      if (snap.exists()) {
        const d = snap.data();
        await updateDoc(ref, {
          wordText: safeWord,
          errorCount: Math.min(1000, Math.max(Number(d.errorCount || 0), w.errorCount)),
          sessionCount: Math.min(1000, Math.max(Number(d.sessionCount || 0), w.sessionCount)),
          lastErrorType: w.lastErrorType,
          resolved: Boolean(w.resolved),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ownerId: user.uid,
          surahNumber: w.surahNumber,
          ayahNumber: w.ayahNumber,
          wordIndex: w.wordIndex,
          wordText: safeWord,
          errorCount: Math.min(1000, Math.max(1, w.errorCount)),
          sessionCount: Math.min(1000, Math.max(1, w.sessionCount)),
          lastErrorType: w.lastErrorType,
          resolved: Boolean(w.resolved),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      store = {
        ...store,
        syncedIds: {
          ...store.syncedIds,
          difficultWords: [...store.syncedIds.difficultWords, w.id],
        },
      };
      saveGuestStore(store);
      syncedDifficultWords += 1;
    }

    if (syncedSessions > 0 || syncedRecitations > 0) {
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

    // Clear only synced queue items while keeping guest history display clean & safe
    const finalStore: GuestStoreState = {
      ...store,
      sessions: store.sessions.filter((s) => !store.syncedIds.sessions.includes(s.id)),
      revisions: store.revisions.filter((r) => !store.syncedIds.revisions.includes(r.id)),
      lastSyncedAtIso: new Date().toISOString(),
    };
    saveGuestStore(finalStore);

    return {
      syncedSessions,
      syncedRevisions,
      syncedRecitations,
      syncedDifficultWords,
      message: `تمت المزامنة بنجاح: ${syncedSessions} جلسة حفظ، ${syncedRevisions} مراجعة، ${syncedRecitations} جلسة تسميع، و${syncedDifficultWords} كلمة صعبة.`,
    };
  } catch (error) {
    if (isOfflineOrUnavailableError(error)) {
      throw new Error('تعذرت المزامنة الآن لأن الاتصال بقاعدة البيانات غير متاح. بقيت بياناتك غير المتزامنة محفوظة محليًا بأمان.');
    }
    throw error;
  }
}
