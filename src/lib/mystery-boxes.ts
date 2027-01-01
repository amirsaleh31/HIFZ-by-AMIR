import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import type {
  ClaimedDhikrGift,
  DhikrGiftCatalogItem,
  DhikrGiftType,
  DhikrTasbihState,
  DhikrThemeId,
  PendingGiftBox,
} from './dhikr-tasbih-engine';
import type { TreasureTier, VaultEquipSlot } from './treasure-vault-assets';

export type MysteryBoxDesignId =
  | 'royal-gold-box'
  | 'golden-treasure-box'
  | 'mystery-night-box'
  | 'imperial-treasure-box'
  | 'legendary-secret-box';

export type MysteryBoxNonRepeatPolicy = 'strict_cycle' | 'allow_repeat_marked';

export interface MysteryBoxDesignMeta {
  id: MysteryBoxDesignId;
  englishName: string;
  arabicName: string;
  subtitleAr: string;
  descriptionAr: string;
  accentHex: string;
  secondaryHex: string;
  baseFromHex: string;
  baseToHex: string;
  lidAccentHex: string;
  emblemKind: 'crown' | 'filigree' | 'crescent' | 'frame' | 'radiance';
}

/**
 * The 5 equal-odds mystery treasure boxes.
 * Box shape and styling are purely aesthetic — every box draws from the exact
 * same eligible pool with identical uniform probability.
 */
export const DEFAULT_MYSTERY_BOX_DESIGNS: readonly MysteryBoxDesignMeta[] = [
  {
    id: 'royal-gold-box',
    englishName: 'Royal Gold Box',
    arabicName: 'صندوق الذهب الملكي',
    subtitleAr: 'أسود فاخر بحواف ذهبية وتاج صغير',
    descriptionAr: 'تصميم أسود ملكي مزين بحواف ذهبية متوازنة وتاج هندسي صغير.',
    accentHex: '#D4AF37',
    secondaryHex: '#F3D98C',
    baseFromHex: '#18140D',
    baseToHex: '#0A0907',
    lidAccentHex: '#E6C665',
    emblemKind: 'crown',
  },
  {
    id: 'golden-treasure-box',
    englishName: 'Golden Treasure Box',
    arabicName: 'صندوق الكنز الذهبي',
    subtitleAr: 'ذهبي مزخرف بتفاصيل دقيقة',
    descriptionAr: 'صندوق بنقوش ذهبية دقيقة مستوحاة من الزخرفة الهندسية الكلاسيكية.',
    accentHex: '#E3B94E',
    secondaryHex: '#FCE6A6',
    baseFromHex: '#463310',
    baseToHex: '#1F1606',
    lidAccentHex: '#F5D882',
    emblemKind: 'filigree',
  },
  {
    id: 'mystery-night-box',
    englishName: 'Mystery Night Box',
    arabicName: 'صندوق ليل الغموض',
    subtitleAr: 'أسود داكن مع إضاءة ذهبية خافتة',
    descriptionAr: 'طابع ليلي هادئ يحيط به وهج ذهبي خافت يمنح لحظة الفتح سكينة وأناقة.',
    accentHex: '#C7A652',
    secondaryHex: '#E8D5A3',
    baseFromHex: '#111218',
    baseToHex: '#07080B',
    lidAccentHex: '#B99848',
    emblemKind: 'crescent',
  },
  {
    id: 'imperial-treasure-box',
    englishName: 'Imperial Treasure Box',
    arabicName: 'صندوق القصر الإمبراطوري',
    subtitleAr: 'ملكي مزخرف بإطار ذهبي فاخر',
    descriptionAr: 'إطار هندسي مزدوج بزوايا مذهبة متناسقة وتفاصيل معمارية راقية.',
    accentHex: '#D9AE3E',
    secondaryHex: '#F7E3AA',
    baseFromHex: '#1E170F',
    baseToHex: '#0E0B07',
    lidAccentHex: '#EBC86E',
    emblemKind: 'frame',
  },
  {
    id: 'legendary-secret-box',
    englishName: 'Legendary Secret Box',
    arabicName: 'صندوق السر الأسطوري',
    subtitleAr: 'تأثير ضوئي ذهبي مميز',
    descriptionAr: 'تصميم ختامي بإضاءة محيطية ذهبية ناعمة ومتوازنة عند التحديد والفتح.',
    accentHex: '#ECC761',
    secondaryHex: '#FFF0C2',
    baseFromHex: '#1B160B',
    baseToHex: '#090805',
    lidAccentHex: '#F9E195',
    emblemKind: 'radiance',
  },
];

export const MYSTERY_BOX_IDS: readonly MysteryBoxDesignId[] = DEFAULT_MYSTERY_BOX_DESIGNS.map((b) => b.id);

export const MYSTERY_BOX_CONFIG_STORAGE_KEY = 'hifz_mystery_boxes_config_v1';

export interface MysteryBoxAdminConfig {
  enabled: boolean;
  nonRepeatPolicy: MysteryBoxNonRepeatPolicy;
  boxNamesAr: Record<MysteryBoxDesignId, string>;
  boxSubtitlesAr: Record<MysteryBoxDesignId, string>;
  /** Optional milestone target -> allowed gift IDs whitelist (empty or missing means all active published gifts are eligible). */
  eligibleGiftIdsByMilestone: Record<string, string[]>;
  /** Optional global gift IDs excluded from mystery box random draws (still preserved in user cabinets!). */
  excludedGiftIds: string[];
  updatedAtIso?: string;
  updatedByUid?: string;
}

export interface MysteryBoxHistoryEntry {
  historyId: string;
  boxId: string;
  rewardId: string;
  milestoneCount: number;
  cycleNumber: number;
  boxDesignId: MysteryBoxDesignId;
  boxNameAr: string;
  giftId: string;
  giftTitleAr: string;
  giftType: DhikrGiftType;
  giftTier: TreasureTier;
  wasPreviouslyOwned: boolean;
  openedAtIso: string;
  addedToCabinetAtIso: string;
}

export interface MysteryBoxDuplicateAttempt {
  id: string;
  boxId: string;
  rewardId: string;
  reasonAr: string;
  attemptedAtIso: string;
}

function buildAuditNonce(): string {
  const c = globalThis.crypto;
  if (c && typeof c.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    c.getRandomValues(buf);
    return buf[0].toString(36).slice(0, 6);
  }
  return (Date.now() & 0xfffff).toString(36);
}

export function createDefaultMysteryBoxConfig(): MysteryBoxAdminConfig {
  const boxNamesAr = {} as Record<MysteryBoxDesignId, string>;
  const boxSubtitlesAr = {} as Record<MysteryBoxDesignId, string>;
  for (const box of DEFAULT_MYSTERY_BOX_DESIGNS) {
    boxNamesAr[box.id] = box.arabicName;
    boxSubtitlesAr[box.id] = box.subtitleAr;
  }
  return {
    enabled: true,
    nonRepeatPolicy: 'strict_cycle',
    boxNamesAr,
    boxSubtitlesAr,
    eligibleGiftIdsByMilestone: {},
    excludedGiftIds: [],
  };
}

export function isValidMysteryBoxDesignId(id: unknown): id is MysteryBoxDesignId {
  return typeof id === 'string' && (MYSTERY_BOX_IDS as readonly string[]).includes(id);
}

export function sanitizeMysteryBoxConfig(raw: unknown): MysteryBoxAdminConfig {
  const defaults = createDefaultMysteryBoxConfig();
  if (!raw || typeof raw !== 'object') return defaults;
  const src = raw as Partial<MysteryBoxAdminConfig>;

  const boxNamesAr = { ...defaults.boxNamesAr };
  if (src.boxNamesAr && typeof src.boxNamesAr === 'object') {
    for (const id of MYSTERY_BOX_IDS) {
      const val = (src.boxNamesAr as Record<string, unknown>)[id];
      if (typeof val === 'string' && val.trim().length >= 2) {
        boxNamesAr[id] = val.trim().slice(0, 60);
      }
    }
  }

  const boxSubtitlesAr = { ...defaults.boxSubtitlesAr };
  if (src.boxSubtitlesAr && typeof src.boxSubtitlesAr === 'object') {
    for (const id of MYSTERY_BOX_IDS) {
      const val = (src.boxSubtitlesAr as Record<string, unknown>)[id];
      if (typeof val === 'string' && val.trim().length >= 2) {
        boxSubtitlesAr[id] = val.trim().slice(0, 100);
      }
    }
  }

  const eligibleGiftIdsByMilestone: Record<string, string[]> = {};
  if (src.eligibleGiftIdsByMilestone && typeof src.eligibleGiftIdsByMilestone === 'object') {
    const entries = Object.entries(src.eligibleGiftIdsByMilestone).slice(0, 20);
    for (const [k, list] of entries) {
      if (/^\d{1,7}$/.test(k) && Array.isArray(list)) {
        const cleanIds = Array.from(
          new Set(
            list
              .filter((g): g is string => typeof g === 'string' && /^[a-zA-Z0-9_-]{2,80}$/.test(g))
              .slice(0, 200),
          ),
        );
        if (cleanIds.length > 0) {
          eligibleGiftIdsByMilestone[k] = cleanIds;
        }
      }
    }
  }

  const excludedGiftIds = Array.isArray(src.excludedGiftIds)
    ? Array.from(
        new Set(
          src.excludedGiftIds
            .filter((g): g is string => typeof g === 'string' && /^[a-zA-Z0-9_-]{2,80}$/.test(g))
            .slice(0, 200),
        ),
      )
    : [];

  return {
    enabled: src.enabled !== false,
    nonRepeatPolicy: src.nonRepeatPolicy === 'allow_repeat_marked' ? 'allow_repeat_marked' : 'strict_cycle',
    boxNamesAr,
    boxSubtitlesAr,
    eligibleGiftIdsByMilestone,
    excludedGiftIds,
    updatedAtIso: typeof src.updatedAtIso === 'string' ? src.updatedAtIso : undefined,
    updatedByUid: typeof src.updatedByUid === 'string' ? src.updatedByUid : undefined,
  };
}

export function getResolvedMysteryBoxes(config: MysteryBoxAdminConfig): MysteryBoxDesignMeta[] {
  return DEFAULT_MYSTERY_BOX_DESIGNS.map((box) => ({
    ...box,
    arabicName: config.boxNamesAr[box.id] || box.arabicName,
    subtitleAr: config.boxSubtitlesAr[box.id] || box.subtitleAr,
  }));
}

export function getMysteryBoxMeta(
  designId: MysteryBoxDesignId | undefined,
  config?: MysteryBoxAdminConfig,
): MysteryBoxDesignMeta {
  const base =
    DEFAULT_MYSTERY_BOX_DESIGNS.find((b) => b.id === designId) ?? DEFAULT_MYSTERY_BOX_DESIGNS[0];
  if (!config) return base;
  return {
    ...base,
    arabicName: config.boxNamesAr[base.id] || base.arabicName,
    subtitleAr: config.boxSubtitlesAr[base.id] || base.subtitleAr,
  };
}

/**
 * Generates an unbiased uniform random index in [0, length - 1].
 * Uses Web Crypto API (`crypto.getRandomValues`) with rejection sampling when available
 * so every eligible treasure has strictly identical probability regardless of box design.
 */
export function selectFairRandomIndex(length: number, injectedRandomInt?: (max: number) => number): number {
  if (!Number.isFinite(length) || length <= 1) return 0;
  const max = Math.floor(length);
  if (injectedRandomInt) {
    const raw = Math.floor(injectedRandomInt(max));
    return ((raw % max) + max) % max;
  }
  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / max) * max;
    for (let i = 0; i < 32; i++) {
      cryptoObj.getRandomValues(buf);
      if (buf[0] < limit) return buf[0] % max;
    }
  }
  return Math.floor(Math.random() * max);
}

/**
 * Builds the deterministic unique reward ID binding a pending box & milestone.
 * Prevents duplicate claims across reloads, double-clicks, or re-synced offline states.
 */
export function buildMysteryRewardId(box: Pick<PendingGiftBox, 'id' | 'milestoneCount'>): string {
  return `mrew_${box.milestoneCount}_${box.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48)}`;
}

export interface EligibleMysteryPoolResult {
  pool: DhikrGiftCatalogItem[];
  cycleCompleted: boolean;
  isRepeatFallback: boolean;
  totalConfiguredEligible: number;
}

export function getEligibleGiftsForMysteryBox(
  state: DhikrTasbihState,
  catalog: readonly DhikrGiftCatalogItem[],
  milestoneCount: number,
  config: MysteryBoxAdminConfig,
  isPublishedFn: (gift: DhikrGiftCatalogItem) => boolean,
): EligibleMysteryPoolResult {
  const excludedSet = new Set(config.excludedGiftIds);
  const milestoneWhitelist = config.eligibleGiftIdsByMilestone[String(milestoneCount)];
  const whitelistSet =
    Array.isArray(milestoneWhitelist) && milestoneWhitelist.length > 0
      ? new Set(milestoneWhitelist)
      : null;

  const baseEligible = catalog.filter((g) => {
    if (!isPublishedFn(g)) return false;
    if (excludedSet.has(g.id)) return false;
    if (whitelistSet && !whitelistSet.has(g.id)) return false;
    return true;
  });

  if (baseEligible.length === 0) {
    return {
      pool: [],
      cycleCompleted: false,
      isRepeatFallback: false,
      totalConfiguredEligible: 0,
    };
  }

  const claimedSet = new Set(state.claimedIdsInCycle);
  const unownedInCycle = baseEligible.filter((g) => !claimedSet.has(g.id));

  if (unownedInCycle.length > 0) {
    return {
      pool: unownedInCycle,
      cycleCompleted: false,
      isRepeatFallback: false,
      totalConfiguredEligible: baseEligible.length,
    };
  }

  if (config.nonRepeatPolicy === 'allow_repeat_marked') {
    return {
      pool: baseEligible,
      cycleCompleted: true,
      isRepeatFallback: true,
      totalConfiguredEligible: baseEligible.length,
    };
  }

  return {
    pool: [],
    cycleCompleted: true,
    isRepeatFallback: false,
    totalConfiguredEligible: baseEligible.length,
  };
}

export interface LockMysteryBoxResult {
  state: DhikrTasbihState;
  lockedBox: PendingGiftBox | null;
  drawnGift: DhikrGiftCatalogItem | null;
  alreadyLocked: boolean;
  cycleCompleted: boolean;
  isRepeat: boolean;
  errorAr?: string;
}

/**
 * Atomically locks the user's chosen box design and commits a fair random gift BEFORE reveal.
 * Re-calling for the same box NEVER re-rolls the prize and NEVER changes the chosen box design.
 */
export function lockMysteryBoxSelection(
  state: DhikrTasbihState,
  boxId: string,
  boxDesignId: MysteryBoxDesignId,
  catalog: readonly DhikrGiftCatalogItem[],
  config: MysteryBoxAdminConfig,
  isPublishedFn: (gift: DhikrGiftCatalogItem) => boolean,
  now: Date = new Date(),
  injectedRandomInt?: (max: number) => number,
): LockMysteryBoxResult {
  const existingBox = state.pendingBoxes.find((b) => b.id === boxId);
  if (!existingBox) {
    return {
      state,
      lockedBox: null,
      drawnGift: null,
      alreadyLocked: false,
      cycleCompleted: false,
      isRepeat: false,
      errorAr: 'هذا الصندوق غير متاح أو سبق فتحه وإضافته إلى خزانة كنوزك.',
    };
  }

  if (!isValidMysteryBoxDesignId(boxDesignId)) {
    return {
      state,
      lockedBox: null,
      drawnGift: null,
      alreadyLocked: false,
      cycleCompleted: false,
      isRepeat: false,
      errorAr: 'تصميم الصندوق المختار غير صالح.',
    };
  }

  // If a reward is already committed on this box in the current cycle, NEVER re-roll!
  if (existingBox.preDrawnGiftId && existingBox.preDrawnCycle === state.currentCycle) {
    const lockedGift =
      catalog.find((g) => g.id === existingBox.preDrawnGiftId && isPublishedFn(g)) ??
      catalog.find((g) => g.id === existingBox.preDrawnGiftId) ??
      null;
    if (lockedGift) {
      return {
        state,
        lockedBox: existingBox,
        drawnGift: lockedGift,
        alreadyLocked: true,
        cycleCompleted: false,
        isRepeat: Boolean(existingBox.preDrawnWasRepeat),
      };
    }
  }

  // Also prevent re-drawing if already recorded in mysteryBoxHistory
  const rewardId = buildMysteryRewardId(existingBox);
  if ((state.mysteryBoxHistory ?? []).some((h) => h.boxId === boxId || h.rewardId === rewardId)) {
    return {
      state: {
        ...state,
        pendingBoxes: state.pendingBoxes.filter((b) => b.id !== boxId),
        mysteryBoxDuplicateAttempts: [
          {
            id: `dup_${now.getTime().toString(36)}_${buildAuditNonce()}`,
            boxId,
            rewardId,
            reasonAr: 'محاولة إعادة فتح صندوق تم صرف مكافأته مسبقًا.',
            attemptedAtIso: now.toISOString(),
          },
          ...(state.mysteryBoxDuplicateAttempts ?? []),
        ].slice(0, 50),
        clientUpdatedAtMs: now.getTime(),
      },
      lockedBox: null,
      drawnGift: null,
      alreadyLocked: true,
      cycleCompleted: false,
      isRepeat: false,
      errorAr: 'تم صرف مكافأة هذا الصندوق مسبقًا وهي محفوظة في خزانة كنوزك.',
    };
  }

  const eligible = getEligibleGiftsForMysteryBox(
    state,
    catalog,
    existingBox.milestoneCount,
    config,
    isPublishedFn,
  );

  if (eligible.pool.length === 0) {
    return {
      state,
      lockedBox: existingBox,
      drawnGift: null,
      alreadyLocked: false,
      cycleCompleted: eligible.cycleCompleted,
      isRepeat: false,
      errorAr: eligible.cycleCompleted
        ? 'اكتملت جميع الكنوز المتاحة في الدورة الحالية. يمكنك بدء دورة جديدة دون فقد أي هدية سابقة.'
        : 'لا توجد هدايا مؤهلة ومنشورة لهذا الصندوق حاليًا.',
    };
  }

  // Strictly uniform fair draw independent of `boxDesignId`!
  const chosenIndex = selectFairRandomIndex(eligible.pool.length, injectedRandomInt);
  const drawnGift = eligible.pool[chosenIndex];
  const wasPreviouslyOwned =
    eligible.isRepeatFallback || state.cabinet.some((c) => c.giftId === drawnGift.id);
  const confirmedIso = now.toISOString();

  const lockedBox: PendingGiftBox = {
    ...existingBox,
    status: 'opened',
    offeredGiftIds: [drawnGift.id],
    cycleAtOpen: state.currentCycle,
    selectedBoxDesignId: existingBox.selectedBoxDesignId ?? boxDesignId,
    selectionConfirmedAtIso: existingBox.selectionConfirmedAtIso ?? confirmedIso,
    preDrawnGiftId: drawnGift.id,
    preDrawnCycle: state.currentCycle,
    preDrawnWasRepeat: wasPreviouslyOwned,
    revealStartedAtIso: confirmedIso,
    addedToCabinet: false,
  };

  return {
    state: {
      ...state,
      pendingBoxes: state.pendingBoxes.map((b) => (b.id === boxId ? lockedBox : b)),
      lastOfferedIds: [drawnGift.id],
      clientUpdatedAtMs: now.getTime(),
    },
    lockedBox,
    drawnGift,
    alreadyLocked: false,
    cycleCompleted: eligible.cycleCompleted,
    isRepeat: wasPreviouslyOwned,
  };
}

export function markMysteryBoxRevealed(
  state: DhikrTasbihState,
  boxId: string,
  now: Date = new Date(),
): DhikrTasbihState {
  const target = state.pendingBoxes.find((b) => b.id === boxId);
  if (!target || target.giftRevealedAtIso) return state;
  return {
    ...state,
    pendingBoxes: state.pendingBoxes.map((b) =>
      b.id === boxId ? { ...b, giftRevealedAtIso: now.toISOString() } : b,
    ),
    clientUpdatedAtMs: now.getTime(),
  };
}

export interface CommitMysteryClaimResult {
  state: DhikrTasbihState;
  claimed: ClaimedDhikrGift | null;
  historyEntry: MysteryBoxHistoryEntry | null;
  duplicateBlocked: boolean;
  errorAr?: string;
}

/**
 * Atomically & idempotently claims the pre-drawn reward into `cabinet` and `mysteryBoxHistory`.
 * Rejects any duplicate request for the same `boxId` or `rewardId` and records an audit entry.
 */
export function commitMysteryBoxGiftToCabinet(
  state: DhikrTasbihState,
  boxId: string,
  catalog: readonly DhikrGiftCatalogItem[],
  config: MysteryBoxAdminConfig,
  isPublishedFn: (gift: DhikrGiftCatalogItem) => boolean,
  isSafeUrlFn: (url: string) => boolean,
  now: Date = new Date(),
): CommitMysteryClaimResult {
  const existingHistory = state.mysteryBoxHistory ?? [];
  const box = state.pendingBoxes.find((b) => b.id === boxId);

  if (!box) {
    const alreadyInHistory = existingHistory.find((h) => h.boxId === boxId);
    const reasonAr = alreadyInHistory
      ? 'محاولة إضافة هدية صندوق تم صرفها مسبقًا.'
      : 'محاولة صرف صندوق غير موجود في قائمة الصناديق المستحقة.';
    return {
      state: {
        ...state,
        mysteryBoxDuplicateAttempts: [
          {
            id: `dup_${now.getTime().toString(36)}_${buildAuditNonce()}`,
            boxId,
            rewardId: alreadyInHistory?.rewardId ?? boxId,
            reasonAr,
            attemptedAtIso: now.toISOString(),
          },
          ...(state.mysteryBoxDuplicateAttempts ?? []),
        ].slice(0, 50),
        clientUpdatedAtMs: now.getTime(),
      },
      claimed: null,
      historyEntry: null,
      duplicateBlocked: true,
      errorAr: alreadyInHistory
        ? 'تمت إضافة هذه الهدية إلى خزانة كنوزك بالفعل.'
        : 'الصندوق غير متاح أو سبق صرفه.',
    };
  }

  const rewardId = buildMysteryRewardId(box);
  if (existingHistory.some((h) => h.boxId === boxId || h.rewardId === rewardId)) {
    return {
      state: {
        ...state,
        pendingBoxes: state.pendingBoxes.filter((b) => b.id !== boxId),
        mysteryBoxDuplicateAttempts: [
          {
            id: `dup_${now.getTime().toString(36)}_${buildAuditNonce()}`,
            boxId,
            rewardId,
            reasonAr: 'تم منع صرف مكافأة مكررة لنفس معرف المكافأة الفريد.',
            attemptedAtIso: now.toISOString(),
          },
          ...(state.mysteryBoxDuplicateAttempts ?? []),
        ].slice(0, 50),
        clientUpdatedAtMs: now.getTime(),
      },
      claimed: null,
      historyEntry: null,
      duplicateBlocked: true,
      errorAr: 'هذه المكافأة أُضيفت مسبقًا إلى خزانة كنوزك.',
    };
  }

  if (!box.preDrawnGiftId || !box.selectedBoxDesignId) {
    return {
      state,
      claimed: null,
      historyEntry: null,
      duplicateBlocked: false,
      errorAr: 'يجب اختيار أحد الصناديق الخمسة وفتحه أولًا قبل إضافة الهدية.',
    };
  }

  // Strictly use the pre-drawn committed gift (never trust any UI-passed gift ID)
  const gift =
    catalog.find((g) => g.id === box.preDrawnGiftId && isPublishedFn(g)) ??
    catalog.find((g) => g.id === box.preDrawnGiftId);
  if (!gift) {
    return {
      state,
      claimed: null,
      historyEntry: null,
      duplicateBlocked: false,
      errorAr: 'هذه الهدية لم تعد متاحة في الكتالوج حاليًا.',
    };
  }
  if (!isSafeUrlFn(gift.actionUrl)) {
    return {
      state,
      claimed: null,
      historyEntry: null,
      duplicateBlocked: false,
      errorAr: 'رابط الهدية غير آمن ولا يمكن اعتماده.',
    };
  }

  const boxMeta = getMysteryBoxMeta(box.selectedBoxDesignId, config);
  const wasPreviouslyOwned =
    Boolean(box.preDrawnWasRepeat) || state.cabinet.some((c) => c.giftId === gift.id);
  const nowIso = now.toISOString();

  const claimed: ClaimedDhikrGift = {
    claimId: `cl_${now.getTime().toString(36)}_${gift.id.slice(0, 14)}`,
    giftId: gift.id,
    giftTitleAr: gift.titleAr,
    giftDescriptionAr: gift.descriptionAr,
    type: gift.type,
    tier: gift.tier ?? 'daily',
    collectionNameAr: gift.collectionNameAr,
    categoryAr: gift.categoryAr,
    sourceLabelAr: gift.sourceLabelAr,
    rightsStatus: gift.rightsStatus,
    downloadKind: gift.downloadKind,
    verifiedRefId: gift.verifiedRefId,
    packStyles: gift.packStyles,
    equipSlot: gift.equipSlot,
    equipValue: gift.equipValue,
    isCustomizable: gift.isCustomizable,
    actionUrl: gift.actionUrl,
    actionLabelAr: gift.actionLabelAr,
    accentHex: gift.accentHex,
    wallpaperStyle: gift.wallpaperStyle,
    unlockThemeId: gift.unlockThemeId,
    unlockTitleAr: gift.unlockTitleAr,
    milestoneCount: box.milestoneCount,
    cycleNumber: state.currentCycle,
    claimedAtIso: nowIso,
    usedCount: 0,
    wasPreviouslyOwned,
    boxDesignId: boxMeta.id,
    boxNameAr: boxMeta.arabicName,
    rewardId,
  };

  const historyEntry: MysteryBoxHistoryEntry = {
    historyId: `mbh_${now.getTime().toString(36)}_${box.id.slice(-8)}`,
    boxId: box.id,
    rewardId,
    milestoneCount: box.milestoneCount,
    cycleNumber: state.currentCycle,
    boxDesignId: boxMeta.id,
    boxNameAr: boxMeta.arabicName,
    giftId: gift.id,
    giftTitleAr: gift.titleAr,
    giftType: gift.type,
    giftTier: gift.tier ?? 'daily',
    wasPreviouslyOwned,
    openedAtIso: box.selectionConfirmedAtIso ?? nowIso,
    addedToCabinetAtIso: nowIso,
  };

  const unlockedThemes = new Set<DhikrThemeId>(state.settings.unlockedThemeIds);
  if (gift.unlockThemeId) unlockedThemes.add(gift.unlockThemeId);

  const unlockedTitles = new Set<string>(state.settings.unlockedTitlesAr);
  if (gift.unlockTitleAr) unlockedTitles.add(gift.unlockTitleAr);

  const unlockedCollectibles: Partial<Record<VaultEquipSlot, string[]>> = {
    ...(state.settings.unlockedCollectibles ?? {}),
  };
  if (gift.equipSlot && gift.equipValue) {
    const slotSet = new Set<string>(unlockedCollectibles[gift.equipSlot] ?? []);
    slotSet.add(gift.equipValue);
    unlockedCollectibles[gift.equipSlot] = Array.from(slotSet);
  }
  unlockedCollectibles.theme = Array.from(unlockedThemes);
  unlockedCollectibles.title = Array.from(unlockedTitles);

  const nextClaimedIdsInCycle = state.claimedIdsInCycle.includes(gift.id)
    ? state.claimedIdsInCycle
    : [...state.claimedIdsInCycle, gift.id];

  return {
    claimed,
    historyEntry,
    duplicateBlocked: false,
    state: {
      ...state,
      pendingBoxes: state.pendingBoxes.filter((b) => b.id !== boxId),
      cabinet: [claimed, ...state.cabinet],
      mysteryBoxHistory: [historyEntry, ...existingHistory].slice(0, 500),
      claimedIdsInCycle: nextClaimedIdsInCycle,
      settings: {
        ...state.settings,
        unlockedThemeIds: Array.from(unlockedThemes),
        unlockedTitlesAr: Array.from(unlockedTitles),
        unlockedCollectibles,
        activeTitleAr: state.settings.activeTitleAr || gift.unlockTitleAr || '',
      },
      clientUpdatedAtMs: now.getTime(),
    },
  };
}

export function loadLocalMysteryBoxConfig(): MysteryBoxAdminConfig {
  if (typeof localStorage === 'undefined') return createDefaultMysteryBoxConfig();
  try {
    const raw = localStorage.getItem(MYSTERY_BOX_CONFIG_STORAGE_KEY);
    if (!raw) return createDefaultMysteryBoxConfig();
    return sanitizeMysteryBoxConfig(JSON.parse(raw));
  } catch {
    return createDefaultMysteryBoxConfig();
  }
}

export function saveLocalMysteryBoxConfig(config: MysteryBoxAdminConfig): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(MYSTERY_BOX_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Non-fatal storage fallback
  }
}

export async function fetchMysteryBoxConfig(): Promise<{
  config: MysteryBoxAdminConfig;
  source: 'cloud' | 'local_fallback';
}> {
  const localFallback = loadLocalMysteryBoxConfig();
  try {
    const snap = await getDoc(doc(db, 'dhikr_mystery_boxes_config', 'settings'));
    if (!snap.exists()) {
      return { config: localFallback, source: 'local_fallback' };
    }
    const raw = snap.data() as Record<string, unknown>;
    const parsed = sanitizeMysteryBoxConfig({
      enabled: raw.enabled,
      nonRepeatPolicy: raw.nonRepeatPolicy,
      boxNamesAr: raw.boxNamesAr,
      boxSubtitlesAr: raw.boxSubtitlesAr,
      eligibleGiftIdsByMilestone:
        typeof raw.eligibleGiftIdsByMilestoneJson === 'string'
          ? JSON.parse(raw.eligibleGiftIdsByMilestoneJson)
          : raw.eligibleGiftIdsByMilestone,
      excludedGiftIds: raw.excludedGiftIds,
      updatedByUid: raw.updatedByUid,
      updatedAtIso:
        raw.updatedAt && typeof (raw.updatedAt as { toDate?: () => Date }).toDate === 'function'
          ? (raw.updatedAt as { toDate: () => Date }).toDate().toISOString()
          : undefined,
    });
    saveLocalMysteryBoxConfig(parsed);
    return { config: parsed, source: 'cloud' };
  } catch {
    return { config: localFallback, source: 'local_fallback' };
  }
}

export async function saveMysteryBoxConfigAdmin(
  adminUid: string,
  config: MysteryBoxAdminConfig,
): Promise<{ ok: boolean; errorAr?: string }> {
  if (!adminUid) {
    return { ok: false, errorAr: 'يجب تسجيل الدخول بحساب مشرف مخوّل.' };
  }
  const clean = sanitizeMysteryBoxConfig(config);
  const milestoneJson = JSON.stringify(clean.eligibleGiftIdsByMilestone);
  if (milestoneJson.length > 20_000) {
    return { ok: false, errorAr: 'قائمة التخصيص للمحطات كبيرة جدًا.' };
  }

  try {
    await setDoc(doc(db, 'dhikr_mystery_boxes_config', 'settings'), {
      enabled: clean.enabled,
      nonRepeatPolicy: clean.nonRepeatPolicy,
      boxNamesAr: clean.boxNamesAr,
      boxSubtitlesAr: clean.boxSubtitlesAr,
      eligibleGiftIdsByMilestoneJson: milestoneJson,
      excludedGiftIds: clean.excludedGiftIds.slice(0, 200),
      updatedByUid: adminUid,
      updatedAt: serverTimestamp(),
    });
    saveLocalMysteryBoxConfig({ ...clean, updatedByUid: adminUid, updatedAtIso: new Date().toISOString() });
    return { ok: true };
  } catch {
    // Do NOT silently claim cloud success when Firestore rules reject or aren't deployed yet
    return {
      ok: false,
      errorAr:
        'تعذر حفظ إعدادات الصناديق في السحابة (تحقق من صلاحية المشرف أو نشر قواعد Firestore المحدثة). لم يتم تعديل السحابة الحية.',
    };
  }
}
