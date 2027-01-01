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

const PBKDF2_ITERATIONS = 100_000;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array | null {
  if (!hex || hex.length % 2 !== 0 || /[^0-9a-f]/i.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Computes a random-salted PBKDF2-HMAC-SHA256 hash of the parent PIN
 * (`pbkdf2$100000$<saltHex>$<hashHex>`) so no plaintext or unsalted PIN is stored.
 */
export async function hashParentPin(pin: string): Promise<string> {
  const clean = pin.trim();
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const baseKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(clean),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    256,
  );
  return `pbkdf2$${PBKDF2_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(derived))}`;
}

export async function verifyParentPin(pin: string, expectedHash: string | null): Promise<boolean> {
  if (!expectedHash) return false;
  const clean = pin.trim();

  if (expectedHash.startsWith('pbkdf2$')) {
    const parts = expectedHash.split('$');
    if (parts.length !== 4) return false;
    const iterations = Number(parts[1]);
    const salt = hexToBytes(parts[2]);
    const expectedHex = parts[3].toLowerCase();
    if (!Number.isInteger(iterations) || iterations < 10_000 || iterations > 500_000 || !salt) {
      return false;
    }
    const baseKey = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(clean),
      'PBKDF2',
      false,
      ['deriveBits'],
    );
    const derived = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: salt as BufferSource,
        iterations,
        hash: 'SHA-256',
      },
      baseKey,
      256,
    );
    return timingSafeEqualHex(bytesToHex(new Uint8Array(derived)), expectedHex);
  }

  // Backward-compatible verification for legacy SHA-256 hashes (upgraded automatically on PIN update)
  const encoded = new TextEncoder().encode(`hifz-parent-pin:${clean}`);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return timingSafeEqualHex(bytesToHex(new Uint8Array(digest)), expectedHash.toLowerCase());
}

export function isLegacyParentPinHash(hash: string | null): boolean {
  return Boolean(hash && !hash.startsWith('pbkdf2$'));
}

export interface PinLockoutState {
  failedAttempts: number;
  lockedUntilMs: number | null;
  lockoutCycles: number;
}

const PIN_LOCKOUT_KEY_PREFIX = 'hifz-parent-pin-lockout-v1:';
export const MAX_PIN_ATTEMPTS = 5;

function getPinLockoutKey(uid: string | null | undefined): string {
  const clean = typeof uid === 'string' && uid.trim() ? uid.trim() : 'guest';
  return `${PIN_LOCKOUT_KEY_PREFIX}${clean}`;
}

export function loadPinLockoutState(uid: string | null | undefined): PinLockoutState {
  const empty: PinLockoutState = { failedAttempts: 0, lockedUntilMs: null, lockoutCycles: 0 };
  if (typeof globalThis === 'undefined') return empty;
  try {
    const storage = (globalThis as { localStorage?: Storage }).localStorage;
    if (!storage) return empty;
    const raw = storage.getItem(getPinLockoutKey(uid));
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<PinLockoutState>;
    const failedAttempts = Number.isInteger(parsed.failedAttempts) && (parsed.failedAttempts ?? 0) >= 0
      ? Math.min(MAX_PIN_ATTEMPTS, parsed.failedAttempts!)
      : 0;
    const lockedUntilMs =
      typeof parsed.lockedUntilMs === 'number' && Number.isFinite(parsed.lockedUntilMs)
        ? parsed.lockedUntilMs
        : null;
    const lockoutCycles = Number.isInteger(parsed.lockoutCycles) && (parsed.lockoutCycles ?? 0) >= 0
      ? Math.min(20, parsed.lockoutCycles!)
      : 0;
    return { failedAttempts, lockedUntilMs, lockoutCycles };
  } catch {
    return empty;
  }
}

function savePinLockoutState(uid: string | null | undefined, state: PinLockoutState): void {
  try {
    const storage = (globalThis as { localStorage?: Storage }).localStorage;
    storage?.setItem(getPinLockoutKey(uid), JSON.stringify(state));
  } catch {
    // Gracefully ignore restricted storage
  }
}

export function getPinLockoutRemainingSeconds(
  uid: string | null | undefined,
  nowMs = Date.now(),
): number {
  const state = loadPinLockoutState(uid);
  if (!state.lockedUntilMs || nowMs >= state.lockedUntilMs) return 0;
  return Math.max(1, Math.ceil((state.lockedUntilMs - nowMs) / 1000));
}

export function recordPinFailure(
  uid: string | null | undefined,
  nowMs = Date.now(),
): { state: PinLockoutState; justLocked: boolean; lockDurationSeconds: number } {
  const current = loadPinLockoutState(uid);
  // If an existing lock expired, keep lockoutCycles so repeated lockouts escalate (60s -> 300s -> 900s)
  const baseAttempts = current.lockedUntilMs && nowMs >= current.lockedUntilMs ? 0 : current.failedAttempts;
  const nextAttempts = baseAttempts + 1;
  if (nextAttempts >= MAX_PIN_ATTEMPTS) {
    const nextCycles = current.lockoutCycles + 1;
    const durationSec = nextCycles === 1 ? 60 : nextCycles === 2 ? 300 : 900;
    const nextState: PinLockoutState = {
      failedAttempts: 0,
      lockedUntilMs: nowMs + durationSec * 1000,
      lockoutCycles: nextCycles,
    };
    savePinLockoutState(uid, nextState);
    return { state: nextState, justLocked: true, lockDurationSeconds: durationSec };
  }
  const nextState: PinLockoutState = {
    failedAttempts: nextAttempts,
    lockedUntilMs: null,
    lockoutCycles: current.lockoutCycles,
  };
  savePinLockoutState(uid, nextState);
  return { state: nextState, justLocked: false, lockDurationSeconds: 0 };
}

export function clearPinLockoutState(uid: string | null | undefined): void {
  try {
    const storage = (globalThis as { localStorage?: Storage }).localStorage;
    storage?.removeItem(getPinLockoutKey(uid));
  } catch {
    // Gracefully ignore restricted storage
  }
}

