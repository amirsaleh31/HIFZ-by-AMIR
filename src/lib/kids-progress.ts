import type { KidsAgeGroup, KidsBadge, KidsLocalProgress, KidsQuizAttemptRecord } from '../types/kids';

export const KIDS_BADGES: KidsBadge[] = [
  {
    id: 'first-step',
    title: 'الخطوة المباركة',
    description: 'أكملت أول درس لك في براعم الإيمان.',
    requirementText: 'إكمال درس واحد',
    minLessons: 1,
  },
  {
    id: 'aqidah-seeker',
    title: 'نور الإيمان',
    description: 'أكملت ٥ دروس من قسم العقيدة والآداب والعبادات.',
    requirementText: 'إكمال ٥ دروس',
    minLessons: 5,
  },
  {
    id: 'prophets-friend',
    title: 'محب قصص الأنبياء',
    description: 'وصلت إلى ١٥ درسًا وقصة مكتملة.',
    requirementText: 'إكمال ١٥ درسًا',
    minLessons: 15,
  },
  {
    id: 'dhikr-habit',
    title: 'ذاكر الله',
    description: 'داومت على الأذكار والأدعية المأثورة ٥ مرات فأكثر.',
    requirementText: 'إتمام ٥ أذكار',
    minAdhkar: 5,
  },
  {
    id: 'quiz-champion',
    title: 'مستكشف المعرفة',
    description: 'أجبت عن ٣ اختبارات أو ألعاب تعليمية بنجاح.',
    requirementText: 'إتمام ٣ اختبارات',
    minQuizzes: 3,
  },
  {
    id: 'star-collector',
    title: 'نجم براعم الإيمان',
    description: 'جمعت ١٥٠ نقطة تعليمية بالجد والمثابرة الهادئة.',
    requirementText: 'جمع ١٥٠ نقطة',
    minPoints: 150,
  },
];

export const KIDS_LEVELS: Array<{ level: number; title: string; minPoints: number }> = [
  { level: 1, title: 'برعم جديد', minPoints: 0 },
  { level: 2, title: 'طالب مجتهد', minPoints: 50 },
  { level: 3, title: 'محب للعلم', minPoints: 120 },
  { level: 4, title: 'نجم الإيمان', minPoints: 220 },
  { level: 5, title: 'رفيق القرآن والسنة', minPoints: 360 },
  { level: 6, title: 'قدوة طيبة', minPoints: 550 },
];

export function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function createInitialKidsProgress(): KidsLocalProgress {
  return {
    ageGroup: '7-9',
    completedLessons: [],
    completedWorship: [],
    completedProphets: [],
    completedSeerah: [],
    completedManners: [],
    favoriteAdhkar: [],
    adhkarCounts: {},
    points: 0,
    stars: 0,
    quizAttempts: [],
    dailyGoalMinutes: 15,
    preferredTime: '17:00',
    lastActiveDate: '',
    streakDays: 0,
    weeklyMinutes: {},
    parentPinHash: null,
  };
}

function getStorageKey(uid: string | null): string {
  return `hifz-baraem-progress-${uid || 'guest'}`;
}

export function loadKidsProgress(uid: string | null): KidsLocalProgress {
  const fallback = createInitialKidsProgress();
  try {
    const raw = window.localStorage.getItem(getStorageKey(uid));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<KidsLocalProgress>;
    return {
      ...fallback,
      ...parsed,
      completedLessons: Array.isArray(parsed.completedLessons) ? parsed.completedLessons : [],
      completedWorship: Array.isArray(parsed.completedWorship) ? parsed.completedWorship : [],
      completedProphets: Array.isArray(parsed.completedProphets) ? parsed.completedProphets : [],
      completedSeerah: Array.isArray(parsed.completedSeerah) ? parsed.completedSeerah : [],
      completedManners: Array.isArray(parsed.completedManners) ? parsed.completedManners : [],
      favoriteAdhkar: Array.isArray(parsed.favoriteAdhkar) ? parsed.favoriteAdhkar : [],
      adhkarCounts: parsed.adhkarCounts && typeof parsed.adhkarCounts === 'object' ? parsed.adhkarCounts : {},
      quizAttempts: Array.isArray(parsed.quizAttempts) ? parsed.quizAttempts.slice(0, 100) : [],
      weeklyMinutes: parsed.weeklyMinutes && typeof parsed.weeklyMinutes === 'object' ? parsed.weeklyMinutes : {},
    };
  } catch {
    return fallback;
  }
}

export function saveKidsProgress(uid: string | null, progress: KidsLocalProgress): void {
  try {
    window.localStorage.setItem(getStorageKey(uid), JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function touchDailyActivity(progress: KidsLocalProgress, addedMinutes = 3): KidsLocalProgress {
  const today = getTodayKey();
  const prevDate = progress.lastActiveDate;
  let nextStreak = progress.streakDays;

  if (prevDate !== today) {
    if (!prevDate) {
      nextStreak = 1;
    } else {
      const d1 = new Date(`${prevDate}T00:00:00`).getTime();
      const d2 = new Date(`${today}T00:00:00`).getTime();
      const diffDays = Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
      nextStreak = diffDays === 1 ? progress.streakDays + 1 : 1;
    }
  }

  return {
    ...progress,
    lastActiveDate: today,
    streakDays: nextStreak,
    weeklyMinutes: {
      ...progress.weeklyMinutes,
      [today]: Math.min(240, (progress.weeklyMinutes[today] || 0) + addedMinutes),
    },
  };
}

export function getTotalCompletedCount(p: KidsLocalProgress): number {
  return (
    p.completedLessons.length +
    p.completedWorship.length +
    p.completedProphets.length +
    p.completedSeerah.length +
    p.completedManners.length
  );
}

export function getTotalAdhkarCompletions(p: KidsLocalProgress): number {
  return Object.values(p.adhkarCounts).reduce((sum, val) => sum + (Number.isFinite(val) ? val : 0), 0);
}

export function getLevelInfo(points: number): {
  level: number;
  title: string;
  currentMin: number;
  nextMin: number | null;
  progressPercent: number;
} {
  let current = KIDS_LEVELS[0];
  let next: (typeof KIDS_LEVELS)[number] | null = null;
  for (let i = 0; i < KIDS_LEVELS.length; i++) {
    if (points >= KIDS_LEVELS[i].minPoints) {
      current = KIDS_LEVELS[i];
      next = KIDS_LEVELS[i + 1] || null;
    }
  }
  if (!next) {
    return {
      level: current.level,
      title: current.title,
      currentMin: current.minPoints,
      nextMin: null,
      progressPercent: 100,
    };
  }
  const span = next.minPoints - current.minPoints;
  const pct = Math.max(0, Math.min(100, Math.round(((points - current.minPoints) / span) * 100)));
  return {
    level: current.level,
    title: current.title,
    currentMin: current.minPoints,
    nextMin: next.minPoints,
    progressPercent: pct,
  };
}

export function getUnlockedBadges(p: KidsLocalProgress): KidsBadge[] {
  const totalLessons = getTotalCompletedCount(p);
  const totalAdhkar = getTotalAdhkarCompletions(p);
  const totalQuizzes = p.quizAttempts.length;

  return KIDS_BADGES.filter((b) => {
    if (b.minLessons && totalLessons < b.minLessons) return false;
    if (b.minAdhkar && totalAdhkar < b.minAdhkar) return false;
    if (b.minQuizzes && totalQuizzes < b.minQuizzes) return false;
    if (b.minPoints && p.points < b.minPoints) return false;
    return true;
  });
}

export function analyzeQuizPerformance(attempts: KidsQuizAttemptRecord[]): {
  strongTopics: string[];
  reviewTopics: string[];
  averagePercent: number;
} {
  if (attempts.length === 0) {
    return { strongTopics: [], reviewTopics: [], averagePercent: 0 };
  }
  const byTopic = new Map<string, { title: string; sumPct: number; count: number }>();
  let totalPct = 0;
  for (const a of attempts) {
    const pct = a.total > 0 ? Math.round((a.score / a.total) * 100) : 0;
    totalPct += pct;
    const prev = byTopic.get(a.topicId);
    if (prev) {
      prev.sumPct += pct;
      prev.count += 1;
    } else {
      byTopic.set(a.topicId, { title: a.topicTitle, sumPct: pct, count: 1 });
    }
  }
  const strongTopics: string[] = [];
  const reviewTopics: string[] = [];
  byTopic.forEach((v) => {
    const avg = v.sumPct / v.count;
    if (avg >= 75) strongTopics.push(v.title);
    else reviewTopics.push(v.title);
  });
  return {
    strongTopics: strongTopics.slice(0, 6),
    reviewTopics: reviewTopics.slice(0, 6),
    averagePercent: Math.round(totalPct / attempts.length),
  };
}

export function getWeeklyTotalMinutes(p: KidsLocalProgress): number {
  const now = new Date();
  let total = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    total += p.weeklyMinutes[key] || 0;
  }
  return total;
}

export function getAgeQuizLimit(ageGroup: KidsAgeGroup): number {
  if (ageGroup === '4-6') return 3;
  if (ageGroup === '7-9') return 5;
  if (ageGroup === '10-12') return 7;
  return 10;
}

/**
 * Computes a SHA-256 hash of a 4-digit parent PIN so no plaintext PIN is ever stored.
 */
export async function hashParentPin(pin: string): Promise<string> {
  const encoded = new TextEncoder().encode(`hifz-parent-pin:${pin.trim()}`);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyParentPin(pin: string, expectedHash: string | null): Promise<boolean> {
  if (!expectedHash) return false;
  const computed = await hashParentPin(pin);
  return computed === expectedHash;
}
