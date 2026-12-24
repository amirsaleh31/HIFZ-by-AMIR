import {
  addDoc,
  collection,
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
import { OperationType, handleFirestoreError } from './firestore-errors';
import {
  canMarkRangeAsMastered,
  type EngineState,
  type ErrorEvent,
  type QuranWordToken,
  type RecitationErrorType,
} from './smart-recitation-engine';
import { loadGuestStore } from './guest-store';
import { computeNextRevision } from './spaced-repetition';

export interface DifficultWordRecord {
  id: string;
  surahNumber: number;
  ayahNumber: number;
  wordIndex: number;
  wordText: string;
  errorCount: number;
  sessionCount: number;
  lastErrorType: RecitationErrorType;
  resolved: boolean;
}

export interface PromptedWordRecord {
  id: string;
  surahNumber: number;
  ayahNumber: number;
  wordIndex: number;
  wordText: string;
  promptCount: number;
}

export interface RecitationReportSummary {
  totalSessions: number;
  difficultWords: DifficultWordRecord[];
  promptedWords: PromptedWordRecord[];
  masteredRanges: Array<{ surahNumber: number; startAyah: number; endAyah: number }>;
  reviewRanges: Array<{ surahNumber: number; startAyah: number; endAyah: number; needsHardReview: boolean; dueDateIso: string }>;
  source: 'cloud' | 'local';
}

/**
 * Builds the recitation report from local Guest Mode storage so guests can review
 * difficult words, prompted words, and mastered ranges without signing in.
 */
export function loadGuestRecitationReport(): RecitationReportSummary {
  const store = loadGuestStore();
  const difficultWords: DifficultWordRecord[] = store.difficultWords.map((w) => ({
    id: w.id,
    surahNumber: w.surahNumber,
    ayahNumber: w.ayahNumber,
    wordIndex: w.wordIndex,
    wordText: w.wordText,
    errorCount: w.errorCount,
    sessionCount: w.sessionCount,
    lastErrorType: w.lastErrorType,
    resolved: w.resolved,
  }));
  const promptedWords: PromptedWordRecord[] = store.promptedWords.map((p) => ({
    id: p.id,
    surahNumber: p.surahNumber,
    ayahNumber: p.ayahNumber,
    wordIndex: p.wordIndex,
    wordText: p.wordText,
    promptCount: p.promptCount,
  }));
  const masteredRanges = store.recitationSessions
    .filter((s) => s.mastered)
    .map((s) => ({
      surahNumber: s.surahNumber,
      startAyah: s.startAyah,
      endAyah: s.endAyah,
    }));
  const reviewRanges = store.revisions
    .map((r) => ({
      surahNumber: r.surahNumber,
      startAyah: r.startAyah,
      endAyah: r.endAyah,
      needsHardReview: r.needsHardReview,
      dueDateIso: r.dueDateIso,
    }))
    .sort((a, b) => Number(b.needsHardReview) - Number(a.needsHardReview) || a.dueDateIso.localeCompare(b.dueDateIso));

  return {
    totalSessions: store.recitationSessions.length,
    difficultWords,
    promptedWords,
    masteredRanges,
    reviewRanges,
    source: 'local',
  };
}

/**
 * Loads the signed-in user's real cross-session recitation report from Firestore.
 * Uses ownerId equality + client-side sorting (zero composite indexes required).
 */
export async function loadRecitationReport(uid: string): Promise<RecitationReportSummary> {
  const [sessionsSnap, wordsSnap, progSnap, revSnap] = await Promise.all([
    getDocs(query(collection(db, 'recitation_sessions'), where('ownerId', '==', uid), limit(100))),
    getDocs(query(collection(db, 'difficult_words'), where('ownerId', '==', uid), limit(100))),
    getDocs(query(collection(db, 'memorization_progress'), where('ownerId', '==', uid), limit(100))),
    getDocs(query(collection(db, 'revision_records'), where('ownerId', '==', uid), limit(100))),
  ]);

  const difficultWords: DifficultWordRecord[] = wordsSnap.docs.map((d) => {
    const x = d.data();
    return {
      id: d.id,
      surahNumber: Number(x.surahNumber),
      ayahNumber: Number(x.ayahNumber),
      wordIndex: Number(x.wordIndex),
      wordText: String(x.wordText || ''),
      errorCount: Number(x.errorCount || 1),
      sessionCount: Number(x.sessionCount || 1),
      lastErrorType: String(x.lastErrorType || 'substitution') as RecitationErrorType,
      resolved: Boolean(x.resolved),
    };
  });
  difficultWords.sort((a, b) => Number(a.resolved) - Number(b.resolved) || b.errorCount - a.errorCount);

  const masteredRanges = progSnap.docs
    .filter((d) => d.data().status === 'memorized')
    .map((d) => ({
      surahNumber: Number(d.data().surahNumber),
      startAyah: Number(d.data().startAyah),
      endAyah: Number(d.data().endAyah),
    }));

  const reviewRanges = revSnap.docs
    .map((d) => ({
      surahNumber: Number(d.data().surahNumber),
      startAyah: Number(d.data().startAyah),
      endAyah: Number(d.data().endAyah),
      needsHardReview: Boolean(d.data().needsHardReview),
      dueDateIso: String(d.data().dueDateIso || ''),
    }))
    .sort((a, b) => Number(b.needsHardReview) - Number(a.needsHardReview) || a.dueDateIso.localeCompare(b.dueDateIso));

  const localPrompted = loadGuestStore().promptedWords.map((p) => ({
    id: p.id,
    surahNumber: p.surahNumber,
    ayahNumber: p.ayahNumber,
    wordIndex: p.wordIndex,
    wordText: p.wordText,
    promptCount: p.promptCount,
  }));

  return {
    totalSessions: sessionsSnap.size,
    difficultWords,
    promptedWords: localPrompted,
    masteredRanges,
    reviewRanges,
    source: 'cloud',
  };
}

/**
 * Persists a smart recitation session summary, cross-session difficult words,
 * automatic spaced-repetition review scheduling for ayahs with errors,
 * and strict memorization_progress updates (never marks mastered with errors).
 * Audio blobs are NEVER sent to Firestore.
 */
export async function syncSmartRecitationSession(params: {
  uid: string;
  surahNumber: number;
  startAyah: number;
  endAyah: number;
  transcriptPreview: string;
  tokens: QuranWordToken[];
  state: EngineState;
  storedLocallyOnly: boolean;
}): Promise<{ savedWordsCount: number; scheduledReview: boolean; markedMastered: boolean }> {
  const { uid, surahNumber, startAyah, endAyah, transcriptPreview, tokens, state } = params;
  const totalWords = Math.max(1, tokens.length);
  const ratio = Number(Math.min(1, state.matchedCount / totalWords).toFixed(2));
  const uniqueErrorWordIds = new Set(state.errors.map((e) => `${e.ayahNumber}:${e.wordIndex}`));

  // 1. Existing recitation_sessions collection (metadata only, audio stays local/discarded)
  try {
    await addDoc(collection(db, 'recitation_sessions'), {
      ownerId: uid,
      surahNumber,
      startAyah,
      endAyah,
      recognizedTextPreview: transcriptPreview.trim().slice(0, 2000),
      matchRatio: ratio,
      wordsToReviewCount: uniqueErrorWordIds.size,
      storedLocallyOnly: true,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'recitation_sessions');
  }

  // 2. Aggregate errors per word and upsert into difficult_words
  const byWord = new Map<string, { last: ErrorEvent; count: number }>();
  for (const err of state.errors) {
    const key = `${err.surahNumber}_${err.ayahNumber}_${err.wordIndex}`;
    const prev = byWord.get(key);
    byWord.set(key, { last: err, count: (prev?.count ?? 0) + 1 });
  }

  let savedWordsCount = 0;
  for (const [key, entry] of byWord.entries()) {
    const docId = `${uid}_w_${key}`.slice(0, 128);
    const ref = doc(db, 'difficult_words', docId);
    try {
      const snap = await getDoc(ref);
      const safeWord = entry.last.expectedWord.trim().slice(0, 80) || '—';
      if (snap.exists()) {
        const d = snap.data();
        await updateDoc(ref, {
          wordText: safeWord,
          errorCount: Math.min(1000, Number(d.errorCount || 0) + entry.count),
          sessionCount: Math.min(1000, Number(d.sessionCount || 0) + 1),
          lastErrorType: entry.last.type,
          resolved: false,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ownerId: uid,
          surahNumber: entry.last.surahNumber,
          ayahNumber: entry.last.ayahNumber,
          wordIndex: entry.last.wordIndex,
          wordText: safeWord,
          errorCount: Math.min(1000, Math.max(1, entry.count)),
          sessionCount: 1,
          lastErrorType: entry.last.type,
          resolved: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      savedWordsCount += 1;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `difficult_words/${docId}`);
    }
  }

  // 3. Auto-schedule/update spaced repetition review record (SM-2)
  const mastered = canMarkRangeAsMastered(state, tokens.length);
  const qualityScore = mastered
    ? 5
    : state.errors.length <= 2 && state.cursorIndex >= tokens.length
      ? 3
      : 1;

  const revId = `${uid}_r_${surahNumber}_${startAyah}_${endAyah}`.slice(0, 128);
  let scheduledReview = false;
  try {
    const revRef = doc(db, 'revision_records', revId);
    const revSnap = await getDoc(revRef);
    const prevInterval = revSnap.exists() ? Number(revSnap.data().intervalDays || 1) : 0;
    const prevEase = revSnap.exists() ? Number(revSnap.data().easeFactor || 2.5) : 2.5;
    const next = computeNextRevision(prevInterval, prevEase, qualityScore);
    if (revSnap.exists()) {
      await updateDoc(revRef, {
        startAyah,
        endAyah,
        intervalDays: next.intervalDays,
        easeFactor: next.easeFactor,
        qualityScore,
        dueDateIso: next.dueDateIso,
        needsHardReview: next.needsHardReview,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(revRef, {
        ownerId: uid,
        surahNumber,
        startAyah,
        endAyah,
        intervalDays: next.intervalDays,
        easeFactor: next.easeFactor,
        qualityScore,
        dueDateIso: next.dueDateIso,
        needsHardReview: next.needsHardReview,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    scheduledReview = true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `revision_records/${revId}`);
  }

  // 4. Update memorization_progress strictly (NEVER mark memorized if errors occurred or incomplete)
  const progId = `${uid}_s_${surahNumber}`.slice(0, 128);
  const ayahCount = Math.max(1, endAyah - startAyah + 1);
  try {
    const progRef = doc(db, 'memorization_progress', progId);
    const progSnap = await getDoc(progRef);
    const nextStatus: 'learning' | 'needs_review' | 'memorized' = mastered
      ? 'memorized'
      : state.errors.length > 0
        ? 'needs_review'
        : 'learning';
    if (progSnap.exists()) {
      const d = progSnap.data();
      const prevStatus = String(d.status || 'learning') as 'learning' | 'needs_review' | 'memorized';
      // Preserve previously memorized progress when user practices a single ayah or smaller subset
      const preservedStatus: 'learning' | 'needs_review' | 'memorized' = mastered
        ? 'memorized'
        : prevStatus === 'memorized'
          ? 'memorized'
          : state.errors.length > 0
            ? 'needs_review'
            : prevStatus;
      const preservedMastery = mastered
        ? Math.min(5, Number(d.masteryLevel || 0) + 1)
        : Number(d.masteryLevel || 0);
      await updateDoc(progRef, {
        startAyah: Math.min(startAyah, Number(d.startAyah || startAyah)),
        endAyah: Math.max(endAyah, Number(d.endAyah || endAyah)),
        masteryLevel: preservedMastery,
        status: preservedStatus,
        memorizedCount: mastered ? Math.max(Number(d.memorizedCount || 0), ayahCount) : Number(d.memorizedCount || 0),
        mistakeCount: Math.min(10000, Number(d.mistakeCount || 0) + state.errors.length),
        lastPracticedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(progRef, {
        ownerId: uid,
        surahNumber,
        startAyah,
        endAyah,
        masteryLevel: mastered ? 1 : 0,
        status: nextStatus,
        memorizedCount: mastered ? ayahCount : 0,
        mistakeCount: Math.min(10000, state.errors.length),
        lastPracticedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `memorization_progress/${progId}`);
  }

  return { savedWordsCount, scheduledReview, markedMastered: mastered };
}
