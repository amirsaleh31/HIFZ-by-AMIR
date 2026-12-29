import { ADHKAR_ITEMS } from '../data/kidsMannersAndAdhkar';
import { VERIFIED_ADHKAR_ADDITIONS } from '../data/verifiedAdhkarAdditions';
import type { AdhkarItem, VerifiedQuranRef } from '../types/kids';
import { type ContentReviewDecision } from './content-governance';
import {
  LEGACY_ADHKAR_VERIFICATION,
  resolveDhikrPublishState,
  type DhikrPublishResolution,
  type DhikrVerificationMeta,
} from './dhikr-verification';

export type DhikrCategoryId = 'morning' | 'evening' | 'after_salah' | 'sleep' | 'wakeup' | 'duas';

export interface DhikrCategoryMeta {
  id: DhikrCategoryId;
  titleAr: string;
  descriptionAr: string;
  recommendedTimeAr: string;
}

export const DHIKR_CATEGORIES: readonly DhikrCategoryMeta[] = [
  {
    id: 'morning',
    titleAr: 'أذكار الصباح',
    descriptionAr: 'الأذكار المأثورة في بداية اليوم.',
    recommendedTimeAr: 'من بعد الفجر حتى طلوع الشمس أو الضحى',
  },
  {
    id: 'evening',
    titleAr: 'أذكار المساء',
    descriptionAr: 'الأذكار المأثورة في المساء.',
    recommendedTimeAr: 'من بعد العصر حتى المساء',
  },
  {
    id: 'after_salah',
    titleAr: 'أذكار بعد الصلاة',
    descriptionAr: 'الاستغفار والتسبيح والأدعية الثابتة بعد السلام.',
    recommendedTimeAr: 'عقب الصلوات المكتوبة',
  },
  {
    id: 'sleep',
    titleAr: 'أذكار النوم',
    descriptionAr: 'ما يُقال عند أخذ المضجع قبل النوم.',
    recommendedTimeAr: 'قبل النوم',
  },
  {
    id: 'wakeup',
    titleAr: 'أذكار الاستيقاظ',
    descriptionAr: 'حمد الله عند القيام من النوم.',
    recommendedTimeAr: 'عند الاستيقاظ',
  },
  {
    id: 'duas',
    titleAr: 'الأدعية المأثورة',
    descriptionAr: 'أدعية من القرآن والسنة الصحيحة بمصادرها.',
    recommendedTimeAr: 'في الأوقات والمناسبات اليومية',
  },
];

export interface DhikrJourneyItem {
  id: string;
  category: DhikrCategoryId;
  titleAr: string;
  textAr: string;
  simpleMeaningAr?: string;
  /** Fixed repeat count as attributed to the authentic source (read-only). */
  repeatCount: number;
  /** Explicit alias matching Sharia repeat count terminology. */
  shariaRepeatCount: number;
  sourceRef: string;
  /** Optional verified Quran reference rendered verbatim from Tanzil v1.1. */
  quranRef?: VerifiedQuranRef;
  /** Strictly preserves review status — no unreviewed item leaks as verified. */
  reviewStatus: 'pending_review' | 'approved' | 'rejected';
  legacySource: 'kids_adhkar' | 'canonical_reference';
  /** Full verification metadata used by the deterministic auto-publish policy. */
  verification?: DhikrVerificationMeta;
}

export interface DhikrCatalogWithResolution extends DhikrJourneyItem {
  publish: DhikrPublishResolution;
}

function mapLegacyCategory(legacy: string, itemId?: string): DhikrCategoryId {
  if (itemId === 'dh-s2') return 'wakeup';
  switch (legacy) {
    case 'morning':
      return 'morning';
    case 'evening':
      return 'evening';
    case 'sleep':
      return 'sleep';
    case 'wakeup':
      return 'wakeup';
    case 'after_salah':
    case 'prayer':
      return 'after_salah';
    default:
      return 'duas';
  }
}

/**
 * Unified Dhikr library adapter:
 * - Preserves ALL 17 original `ADHKAR_ITEMS` intact (zero deletion) with explicit verification status.
 * - Merges `VERIFIED_ADHKAR_ADDITIONS` (complete-text verified items) with zero duplicate IDs.
 */
export function buildDhikrCatalog(): DhikrJourneyItem[] {
  const legacyItems: DhikrJourneyItem[] = ADHKAR_ITEMS.map((item) => {
    const fixedCount = Math.max(1, Number(item.repeatCount) || 1);
    const verification = LEGACY_ADHKAR_VERIFICATION[item.id];
    return {
      id: item.id,
      category: mapLegacyCategory(item.categoryId, item.id),
      titleAr: item.title,
      textAr: item.text,
      simpleMeaningAr: item.simpleMeaning,
      repeatCount: fixedCount,
      shariaRepeatCount: fixedCount,
      sourceRef: item.sourceRef,
      quranRef: item.quranRef ?? verification?.quranRef,
      reviewStatus: item.reviewStatus,
      legacySource: 'kids_adhkar',
      verification,
    };
  });

  const additionItems: DhikrJourneyItem[] = VERIFIED_ADHKAR_ADDITIONS.map((item) => {
    const fixedCount = Math.max(1, Number(item.repeatCount) || 1);
    return {
      id: item.id,
      category: item.journeyCategory,
      titleAr: item.title,
      textAr: item.text,
      simpleMeaningAr: item.simpleMeaning,
      repeatCount: fixedCount,
      shariaRepeatCount: fixedCount,
      sourceRef: item.sourceRef,
      quranRef: item.quranRef ?? item.verification.quranRef,
      reviewStatus: item.reviewStatus,
      legacySource: 'canonical_reference',
      verification: item.verification,
    };
  });

  return [...legacyItems, ...additionItems];
}

/**
 * Returns every Dhikr item in the unified catalog paired with its effective
 * publish resolution (auto-published / manually approved / held for review / unverified).
 */
export function getAllDhikrWithResolution(
  decisions: Record<string, ContentReviewDecision>,
): DhikrCatalogWithResolution[] {
  return buildDhikrCatalog().map((item) => ({
    ...item,
    publish: resolveDhikrPublishState({
      meta: item.verification,
      humanDecision: decisions[item.id] ?? null,
    }),
  }));
}

/**
 * Returns visible Dhikr items for end users:
 * - Verified Quranic & authentic/hasan Hadith adhkar auto-publish automatically.
 * - Unverified, weak, disputed, mismatched, composite, or partial items stay strictly hidden.
 * - Any explicit human rejection/hold (`reviewedByAi === false`) overrides auto-publish.
 */
export function getApprovedDhikrItems(
  decisions: Record<string, ContentReviewDecision>,
  category?: DhikrCategoryId,
): DhikrCatalogWithResolution[] {
  return getAllDhikrWithResolution(decisions).filter((item) => {
    if (category && item.category !== category) return false;
    return item.publish.visible;
  });
}

/**
 * Kids section adapter returning `AdhkarItem[]` filtered strictly by the
 * same deterministic auto-publish + human-override policy.
 */
export interface EnrichedKidsAdhkarItem extends AdhkarItem {
  verification?: DhikrVerificationMeta;
  publishState?: DhikrPublishResolution['state'];
}

export function getVisibleKidsAdhkarItems(
  decisions: Record<string, ContentReviewDecision>,
  includeAllForAdminPreview = false,
): EnrichedKidsAdhkarItem[] {
  const combined: Array<AdhkarItem & { verification?: DhikrVerificationMeta }> = [
    ...ADHKAR_ITEMS.map((item) => ({
      ...item,
      verification: LEGACY_ADHKAR_VERIFICATION[item.id],
    })),
    ...VERIFIED_ADHKAR_ADDITIONS,
  ];
  return combined
    .map((item) => {
      const publish = resolveDhikrPublishState({
        meta: item.verification,
        humanDecision: decisions[item.id] ?? null,
      });
      return {
        ...item,
        publishState: publish.state,
        _visible: publish.visible,
      };
    })
    .filter((item) => includeAllForAdminPreview || item._visible)
    .map(({ _visible: _omit, ...rest }) => rest);
}

export interface DhikrDailyProgress {
  dateKey: string;
  countsById: Record<string, number>;
  completedIds: string[];
  /** Optional user-defined personal targets (strictly separated from fixed Sharia repeatCount). */
  personalGoalById?: Record<string, number>;
  /** Saved favorite dhikr IDs (persisted across days). */
  favoriteIds?: string[];
  /** Compact 30-day history of completed item counts per dateKey. */
  historyByDate?: Record<string, number>;
  reminderEnabled: boolean;
  reminderTime: string;
  updatedAtMs: number;
}

const DHIKR_STORAGE_PREFIX = 'hifz_dhikr_journey_v1';

export function getTodayDateKey(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate(),
  ).padStart(2, '0')}`;
}

export function createDefaultDhikrProgress(dateKey = getTodayDateKey()): DhikrDailyProgress {
  return {
    dateKey,
    countsById: {},
    completedIds: [],
    personalGoalById: {},
    favoriteIds: [],
    historyByDate: {},
    reminderEnabled: false,
    reminderTime: '06:30',
    updatedAtMs: Date.now(),
  };
}

/**
 * Returns the effective target count for progress display while preserving the distinction
 * between the fixed Sharia count and the user's optional personal goal.
 */
export function getEffectiveDhikrTarget(
  progress: DhikrDailyProgress,
  item: Pick<DhikrJourneyItem, 'id' | 'repeatCount'>,
): { shariaCount: number; personalGoal: number | null; targetCount: number } {
  const shariaCount = Math.max(1, item.repeatCount);
  const rawPersonal = progress.personalGoalById?.[item.id];
  const personalGoal =
    typeof rawPersonal === 'number' && Number.isFinite(rawPersonal) && rawPersonal >= 1
      ? Math.min(1000, Math.floor(rawPersonal))
      : null;
  return {
    shariaCount,
    personalGoal,
    targetCount: personalGoal ?? shariaCount,
  };
}

export function setDhikrPersonalGoal(
  progress: DhikrDailyProgress,
  itemId: string,
  goalCount: number | null,
): DhikrDailyProgress {
  const nextGoals = { ...(progress.personalGoalById ?? {}) };
  if (goalCount === null || !Number.isFinite(goalCount) || goalCount < 1) {
    delete nextGoals[itemId];
  } else {
    nextGoals[itemId] = Math.min(1000, Math.floor(goalCount));
  }
  return {
    ...progress,
    personalGoalById: nextGoals,
    updatedAtMs: Date.now(),
  };
}

export function toggleDhikrFavorite(
  progress: DhikrDailyProgress,
  itemId: string,
): DhikrDailyProgress {
  const favSet = new Set(progress.favoriteIds ?? []);
  if (favSet.has(itemId)) favSet.delete(itemId);
  else favSet.add(itemId);
  return {
    ...progress,
    favoriteIds: Array.from(favSet),
    updatedAtMs: Date.now(),
  };
}

function pruneHistoryByDate(
  history: Record<string, number>,
  maxDays = 30,
): Record<string, number> {
  const keys = Object.keys(history).sort().slice(-maxDays);
  const out: Record<string, number> = {};
  for (const k of keys) out[k] = history[k];
  return out;
}

export function incrementDhikrCounter(
  progress: DhikrDailyProgress,
  item: Pick<DhikrJourneyItem, 'id' | 'repeatCount'>,
): DhikrDailyProgress {
  const { targetCount } = getEffectiveDhikrTarget(progress, item);
  const current = progress.countsById[item.id] ?? 0;
  const nextCount = Math.min(targetCount, current + 1);
  const completedSet = new Set(progress.completedIds);
  if (nextCount >= targetCount) {
    completedSet.add(item.id);
  }
  const completedIds = Array.from(completedSet);
  const nextHistory = pruneHistoryByDate({
    ...(progress.historyByDate ?? {}),
    [progress.dateKey]: completedIds.length,
  });
  return {
    ...progress,
    countsById: {
      ...progress.countsById,
      [item.id]: nextCount,
    },
    completedIds,
    historyByDate: nextHistory,
    updatedAtMs: Date.now(),
  };
}

export function resetDhikrItemCounter(
  progress: DhikrDailyProgress,
  itemId: string,
): DhikrDailyProgress {
  const nextCounts = { ...progress.countsById };
  delete nextCounts[itemId];
  const completedIds = progress.completedIds.filter((id) => id !== itemId);
  const nextHistory = pruneHistoryByDate({
    ...(progress.historyByDate ?? {}),
    [progress.dateKey]: completedIds.length,
  });
  return {
    ...progress,
    countsById: nextCounts,
    completedIds,
    historyByDate: nextHistory,
    updatedAtMs: Date.now(),
  };
}

export function loadLocalDhikrProgress(userId?: string | null): DhikrDailyProgress {
  const today = getTodayDateKey();
  if (typeof window === 'undefined') return createDefaultDhikrProgress(today);
  try {
    const raw = window.localStorage.getItem(`${DHIKR_STORAGE_PREFIX}:${userId || 'guest'}`);
    if (!raw) return createDefaultDhikrProgress(today);
    const parsed = JSON.parse(raw) as Partial<DhikrDailyProgress>;
    const personalGoalById =
      parsed.personalGoalById && typeof parsed.personalGoalById === 'object'
        ? parsed.personalGoalById
        : {};
    const favoriteIds = Array.isArray(parsed.favoriteIds)
      ? parsed.favoriteIds.filter((x): x is string => typeof x === 'string')
      : [];
    const baseHistory: Record<string, number> =
      parsed.historyByDate && typeof parsed.historyByDate === 'object' ? { ...parsed.historyByDate } : {};
    if (parsed.dateKey && parsed.dateKey !== today && Array.isArray(parsed.completedIds)) {
      baseHistory[parsed.dateKey] = parsed.completedIds.length;
    }
    const historyByDate = pruneHistoryByDate(baseHistory);
    if (parsed.dateKey !== today) {
      return {
        ...createDefaultDhikrProgress(today),
        personalGoalById,
        favoriteIds,
        historyByDate,
        reminderEnabled: Boolean(parsed.reminderEnabled),
        reminderTime: typeof parsed.reminderTime === 'string' ? parsed.reminderTime : '06:30',
      };
    }
    return {
      dateKey: today,
      countsById: parsed.countsById && typeof parsed.countsById === 'object' ? parsed.countsById : {},
      completedIds: Array.isArray(parsed.completedIds) ? parsed.completedIds : [],
      personalGoalById,
      favoriteIds,
      historyByDate,
      reminderEnabled: Boolean(parsed.reminderEnabled),
      reminderTime: typeof parsed.reminderTime === 'string' ? parsed.reminderTime : '06:30',
      updatedAtMs: Number(parsed.updatedAtMs) || Date.now(),
    };
  } catch {
    return createDefaultDhikrProgress(today);
  }
}

export function saveLocalDhikrProgress(
  progress: DhikrDailyProgress,
  userId?: string | null,
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${DHIKR_STORAGE_PREFIX}:${userId || 'guest'}`,
      JSON.stringify(progress),
    );
  } catch {
    // ignore storage quota errors
  }
}
