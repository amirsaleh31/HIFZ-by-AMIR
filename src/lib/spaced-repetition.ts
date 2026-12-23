export interface Sm2Result {
  intervalDays: number;
  easeFactor: number;
  dueDateIso: string;
  needsHardReview: boolean;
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
