export interface Sm2Result {
  intervalDays: number;
  easeFactor: number;
  dueDateIso: string;
  needsHardReview: boolean;
}

export type MemoryStrength = 'weak' | 'building' | 'strong' | 'mastered';

export interface AdaptiveRevisionMetrics {
  successCount: number;
  mistakeCount: number;
  promptCount: number;
  consecutiveClean: number;
  flaggedForExtraReview?: boolean;
}

export interface AdaptiveRevisionResult extends Sm2Result, AdaptiveRevisionMetrics {
  strength: MemoryStrength;
  strengthLabelAr: string;
  isMastered: boolean;
  flaggedForExtraReview: boolean;
}

export const MEMORY_STRENGTH_LABELS_AR: Record<MemoryStrength, string> = {
  weak: 'يحتاج تثبيت',
  building: 'قيد التثبيت',
  strong: 'قوي',
  mastered: 'متقن (٣+ مراجعات)',
};

const ADAPTIVE_INTERVAL_LADDER = [1, 2, 7, 14, 30];

/**
 * The 7 explicit recitation outcome classifications tracked separately
 * so breathing pauses and ASR uncertainty are never conflated with confirmed mistakes.
 */
export type RecitationOutcomeClass =
  | 'confirmed_mistake'
  | 'mistake_after_hint'
  | 'repeated_mistake'
  | 'long_pause'
  | 'breathing_pause'
  | 'asr_uncertainty'
  | 'independent_success';

export const OUTCOME_CLASS_LABELS_AR: Record<RecitationOutcomeClass, string> = {
  confirmed_mistake: 'خطأ مؤكد',
  mistake_after_hint: 'خطأ بعد تلميح',
  repeated_mistake: 'خطأ متكرر',
  long_pause: 'توقف طويل',
  breathing_pause: 'توقف تنفّس طبيعي',
  asr_uncertainty: 'عدم يقين التعرّف الصوتي',
  independent_success: 'نجاح مستقل',
};

export type OutcomeCounts = Record<RecitationOutcomeClass, number>;

export function summarizeSessionOutcomes(params: {
  matchedCount: number;
  errors: Array<{ ayahNumber: number; wordIndex: number; attemptNumber?: number }>;
  promptedWords: Array<{ ayahNumber: number; wordIndex: number }>;
  uncertainCount: number;
  breathingPauseCount?: number;
  longPauseCount?: number;
}): OutcomeCounts {
  const promptedKeys = new Set(params.promptedWords.map((p) => `${p.ayahNumber}:${p.wordIndex}`));
  const seenErrorCounts = new Map<string, number>();

  let confirmedMistake = 0;
  let mistakeAfterHint = 0;
  let repeatedMistake = 0;

  for (const e of params.errors) {
    const key = `${e.ayahNumber}:${e.wordIndex}`;
    const nextCount = (seenErrorCounts.get(key) ?? 0) + 1;
    seenErrorCounts.set(key, nextCount);
    if (nextCount > 1 || (e.attemptNumber ?? 1) > 1) {
      repeatedMistake += 1;
    } else if (promptedKeys.has(key)) {
      mistakeAfterHint += 1;
    } else {
      confirmedMistake += 1;
    }
  }

  const independentSuccess = Math.max(0, params.matchedCount - promptedKeys.size);

  return {
    confirmed_mistake: confirmedMistake,
    mistake_after_hint: mistakeAfterHint,
    repeated_mistake: repeatedMistake,
    long_pause: Math.max(0, Math.round(params.longPauseCount ?? 0)),
    breathing_pause: Math.max(0, Math.round(params.breathingPauseCount ?? 0)),
    asr_uncertainty: Math.max(0, Math.round(params.uncertainCount)),
    independent_success: independentSuccess,
  };
}

/**
 * Classifies memory strength strictly.
 * Mastery is NEVER granted after a single clean attempt; requires >= 3 consecutive clean reviews.
 */
export function classifyMemoryStrength(
  metrics: Partial<AdaptiveRevisionMetrics>,
  intervalDays: number,
  qualityScore: number,
): { strength: MemoryStrength; labelAr: string; isMastered: boolean } {
  const successCount = Math.max(0, Math.round(metrics.successCount ?? 0));
  const consecutiveClean = Math.max(0, Math.round(metrics.consecutiveClean ?? 0));
  const flagged = Boolean(metrics.flaggedForExtraReview);

  if (flagged || qualityScore < 3) {
    return {
      strength: 'weak',
      labelAr: MEMORY_STRENGTH_LABELS_AR.weak,
      isMastered: false,
    };
  }

  if (consecutiveClean >= 3 && successCount >= 3 && intervalDays >= 7 && qualityScore >= 4) {
    return {
      strength: 'mastered',
      labelAr: MEMORY_STRENGTH_LABELS_AR.mastered,
      isMastered: true,
    };
  }

  if (consecutiveClean >= 2 || intervalDays >= 7) {
    return {
      strength: 'strong',
      labelAr: MEMORY_STRENGTH_LABELS_AR.strong,
      isMastered: false,
    };
  }

  return {
    strength: 'building',
    labelAr: MEMORY_STRENGTH_LABELS_AR.building,
    isMastered: false,
  };
}

/**
 * Spaced-repetition calculation inspired by SM-2.
 * Quality scale: 0..5 (0-2 = needs hard review & reset; 3 = short interval; 4-5 = growing interval).
 */
export function computeNextRevision(
  currentIntervalDays: number,
  currentEase: number,
  qualityScore: number,
): Sm2Result {
  const q = Math.max(0, Math.min(5, Math.round(qualityScore)));
  let ease = Number(
    Math.max(1.3, Math.min(3.5, currentEase + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)))).toFixed(2),
  );
  let interval = 1;
  let needsHardReview = false;

  if (q < 3) {
    interval = 1;
    needsHardReview = true;
    ease = Math.max(1.3, Number((currentEase - 0.15).toFixed(2)));
  } else if (currentIntervalDays <= 0) {
    interval = q === 5 ? 3 : 1;
  } else if (currentIntervalDays === 1) {
    interval = q === 5 ? 5 : 3;
  } else {
    interval = Math.min(365, Math.round(currentIntervalDays * ease));
  }

  const due = new Date();
  due.setDate(due.getDate() + interval);

  return {
    intervalDays: interval,
    easeFactor: ease,
    dueDateIso: due.toISOString(),
    needsHardReview,
  };
}

/**
 * Adaptive spaced-repetition scheduler (1d -> 2d -> 7d -> 14d -> 30d ladder).
 * Enforces a strict multi-success mastery rule (never mastered after 1 clean attempt)
 * and pulls mistaken/flagged items into the immediate recovery queue.
 */
export function computeAdaptiveRevision(params: {
  currentIntervalDays: number;
  currentEase: number;
  qualityScore: number;
  metrics?: Partial<AdaptiveRevisionMetrics>;
  nowDate?: Date;
}): AdaptiveRevisionResult {
  const q = Math.max(0, Math.min(5, Math.round(params.qualityScore)));
  const prevSuccess = Math.max(0, Math.round(params.metrics?.successCount ?? 0));
  const prevMistakes = Math.max(0, Math.round(params.metrics?.mistakeCount ?? 0));
  const prevPrompts = Math.max(0, Math.round(params.metrics?.promptCount ?? 0));
  const prevConsecutive = Math.max(0, Math.round(params.metrics?.consecutiveClean ?? 0));

  let ease = Number(
    Math.max(1.3, Math.min(3.5, params.currentEase + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)))).toFixed(2),
  );

  let intervalDays = 1;
  let needsHardReview = false;
  let successCount = prevSuccess;
  let mistakeCount = prevMistakes;
  let consecutiveClean = prevConsecutive;
  let flaggedForExtraReview = false;

  if (q < 3) {
    // Mistake: reset to 1 day & route to recovery queue
    intervalDays = 1;
    needsHardReview = true;
    mistakeCount += 1;
    consecutiveClean = 0;
    flaggedForExtraReview = true;
    ease = Math.max(1.3, Number((params.currentEase - 0.15).toFixed(2)));
  } else if (q === 3) {
    // Hard/hesitant recall: increment prompt gently and stay conservative (1–2 days)
    successCount += 1;
    consecutiveClean = Math.max(1, prevConsecutive);
    intervalDays = params.currentIntervalDays < 2 ? 2 : Math.min(7, params.currentIntervalDays);
    needsHardReview = false;
  } else {
    // Clean recall (4 or 5): walk the explicit 1d -> 2d -> 7d -> 14d -> 30d ladder
    successCount += 1;
    consecutiveClean += 1;
    if (consecutiveClean <= ADAPTIVE_INTERVAL_LADDER.length) {
      intervalDays = ADAPTIVE_INTERVAL_LADDER[consecutiveClean - 1];
      if (q === 5 && consecutiveClean === 1) {
        intervalDays = 2; // Start smoothly at 2 days on first effortless recall (still NOT mastered)
      }
    } else {
      intervalDays = Math.min(365, Math.round(Math.max(30, params.currentIntervalDays) * ease));
    }
    needsHardReview = false;
  }

  const base = params.nowDate ? new Date(params.nowDate) : new Date();
  base.setDate(base.getDate() + intervalDays);

  const nextMetrics: AdaptiveRevisionMetrics = {
    successCount,
    mistakeCount,
    promptCount: prevPrompts,
    consecutiveClean,
    flaggedForExtraReview,
  };
  const strengthInfo = classifyMemoryStrength(nextMetrics, intervalDays, q);

  return {
    intervalDays,
    easeFactor: ease,
    dueDateIso: base.toISOString(),
    needsHardReview,
    ...nextMetrics,
    flaggedForExtraReview,
    strength: strengthInfo.strength,
    strengthLabelAr: strengthInfo.labelAr,
    isMastered: strengthInfo.isMastered,
  };
}

export interface WeeklyPlanBucket<T extends { dueDateIso: string; needsHardReview: boolean }> {
  dayIndex: number;
  isoDate: string;
  labelAr: string;
  items: T[];
}

/**
 * Groups revision items across the upcoming 7 calendar days (overdue/hard-review items land in Today).
 */
export function buildWeeklyRevisionPlan<
  T extends { dueDateIso: string; needsHardReview: boolean },
>(items: T[], nowDate: Date = new Date()): WeeklyPlanBucket<T>[] {
  const buckets: WeeklyPlanBucket<T>[] = [];
  const startOfToday = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
  const formatDayKey = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const weekdayFormatter = new Intl.DateTimeFormat('ar-EG', { weekday: 'short', day: 'numeric' });
  const map = new Map<string, WeeklyPlanBucket<T>>();

  for (let i = 0; i < 7; i++) {
    const d = new Date(startOfToday);
    d.setDate(startOfToday.getDate() + i);
    const isoDate = formatDayKey(d);
    const labelAr = i === 0 ? 'اليوم' : i === 1 ? 'غدًا' : weekdayFormatter.format(d);
    const bucket: WeeklyPlanBucket<T> = { dayIndex: i, isoDate, labelAr, items: [] };
    buckets.push(bucket);
    map.set(isoDate, bucket);
  }

  for (const item of items) {
    if (item.needsHardReview) {
      buckets[0].items.push(item);
      continue;
    }
    const parsed = new Date(item.dueDateIso);
    if (Number.isNaN(parsed.getTime())) {
      buckets[0].items.push(item);
      continue;
    }
    const key = formatDayKey(parsed);
    if (parsed <= startOfToday || key === buckets[0].isoDate) {
      buckets[0].items.push(item);
    } else {
      const target = map.get(key);
      if (target) target.items.push(item);
    }
  }

  return buckets;
}
