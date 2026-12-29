import {
  evaluateStageReadiness,
  type EducationStageId,
  type StageReadinessResult,
} from './education-taxonomy';
import { computeNextRevision, type Sm2Result } from './spaced-repetition';

/**
 * Strictly separates the 6 independent progress dimensions across HIFZ by AMIR.
 * Reuses existing `spaced-repetition.ts` for Quran revision without duplicating or altering it.
 */
export interface UnifiedProgressSnapshot {
  /** 1. Quran memorization (from memorization_progress / guest store) */
  quranMemorization: {
    memorizedAyahs: number;
    completedSurahs: number;
  };
  /** 2. Quran spaced repetition (powered exclusively by existing spaced-repetition.ts) */
  quranRevision: {
    dueTodayCount: number;
    completedRevisionsCount: number;
  };
  /** 3. Individual lesson completions across unified courses */
  lessonProgress: {
    completedLessonsCount: number;
    avgQuizPercent: number;
  };
  /** 4. Full course completions */
  courseMastery: {
    completedCoursesCount: number;
    totalAvailableCoursesCount: number;
  };
  /** 5. Readiness-based stage evaluation (independent of age or elapsed time) */
  stageReadiness: StageReadinessResult;
  /** 6. Motivational rewards (explicitly client-reported on Spark, NEVER tied to religious reward/Iman) */
  rewards: {
    motivationalPoints: number;
    unlockedGiftsCount: number;
    trustLevel: 'client_reported_not_tamper_proof';
  };
}

export function buildUnifiedProgressSnapshot(params: {
  memorizedAyahs: number;
  completedSurahs: number;
  dueTodayCount: number;
  completedRevisionsCount: number;
  completedLessonsCount: number;
  avgQuizPercent: number;
  completedCoursesCount: number;
  totalAvailableCoursesCount: number;
  currentStageId: EducationStageId;
  motivationalPoints: number;
  unlockedGiftsCount: number;
}): UnifiedProgressSnapshot {
  return {
    quranMemorization: {
      memorizedAyahs: Math.max(0, Math.min(6236, Math.floor(params.memorizedAyahs))),
      completedSurahs: Math.max(0, Math.min(114, Math.floor(params.completedSurahs))),
    },
    quranRevision: {
      dueTodayCount: Math.max(0, Math.floor(params.dueTodayCount)),
      completedRevisionsCount: Math.max(0, Math.floor(params.completedRevisionsCount)),
    },
    lessonProgress: {
      completedLessonsCount: Math.max(0, Math.floor(params.completedLessonsCount)),
      avgQuizPercent: Math.max(0, Math.min(100, Math.round(params.avgQuizPercent))),
    },
    courseMastery: {
      completedCoursesCount: Math.max(0, Math.floor(params.completedCoursesCount)),
      totalAvailableCoursesCount: Math.max(0, Math.floor(params.totalAvailableCoursesCount)),
    },
    stageReadiness: evaluateStageReadiness({
      currentStageId: params.currentStageId,
      completedLessonsCount: params.completedLessonsCount,
      avgQuizPercent: params.avgQuizPercent,
      completedCoursesCount: params.completedCoursesCount,
    }),
    rewards: {
      motivationalPoints: Math.max(0, Math.floor(params.motivationalPoints)),
      unlockedGiftsCount: Math.max(0, Math.floor(params.unlockedGiftsCount)),
      trustLevel: 'client_reported_not_tamper_proof',
    },
  };
}

/**
 * Re-export delegate to existing Quran spaced repetition engine — zero duplicate logic.
 */
export function scheduleQuranRevisionDelegate(
  currentIntervalDays: number,
  currentEaseFactor: number,
  qualityScore: number,
): Sm2Result {
  return computeNextRevision(currentIntervalDays, currentEaseFactor, qualityScore);
}
