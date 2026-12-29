/**
 * Free, non-gambling, deterministic encouragement rewards, 100-point Gift Boxes & «كنوزي» shelf.
 *
 * IMPORTANT TRUST NOTICE (Firebase Spark Free Tier):
 * Client-recorded points, entitlements, and gift deliveries are `client-reported` and NOT
 * tamper-proof without server-side validation. They MUST NEVER be linked to religious reward (أجر),
 * faith (إيمان), official certificates, luck/gambling, or monetary value.
 */
export type GiftKind = 'wallpaper' | 'card' | 'book_link' | 'educational_material' | 'kids_card';
export type GiftInterest = 'reading' | 'planning' | 'encouragement' | 'cards';

export const GIFT_BOX_POINTS_THRESHOLD = 100;
export const GIFT_BOX_MIN_CHOICES = 3;
export const GIFT_BOX_MAX_CHOICES = 6;

export interface RewardGiftItem {
  id: string;
  kind: GiftKind;
  interest: GiftInterest;
  titleAr: string;
  descriptionAr: string;
  /** Minimum deterministic milestone required for direct legacy claim (no luck, no loot-box RNG). */
  requiredMilestoneLabelAr: string;
  requiredPoints: number;
  /** Safe internal route or verified official external URL only. */
  previewRouteOrUrl: string;
  isExternalUrl: boolean;
  audience: 'all' | 'kids';
  licenseNoteAr: string;
  /** Honest inventory classification — never pretend sample/local cards are physical stock. */
  inventoryMode: 'local_digital_catalog';
}

export const REWARD_GIFTS_CATALOG: readonly RewardGiftItem[] = [
  {
    id: 'gift-card-consistency',
    kind: 'card',
    interest: 'encouragement',
    titleAr: 'بطاقة تذكير: الثبات على القليل الدائم',
    descriptionAr: 'بطاقة تشجيعية مصممة للطباعة أو الحفظ على جهازك للاستمرارية الهادئة.',
    requiredMilestoneLabelAr: 'إكمال أول جلسة مراجعة أو درس',
    requiredPoints: 10,
    previewRouteOrUrl: '#/review',
    isExternalUrl: false,
    audience: 'all',
    licenseNoteAr: 'إنتاج خاص مجاني لمنصة HIFZ by AMIR.',
    inventoryMode: 'local_digital_catalog',
  },
  {
    id: 'gift-wallpaper-emerald',
    kind: 'wallpaper',
    interest: 'cards',
    titleAr: 'خلفية هادئة بألوان المصحف والزمرد',
    descriptionAr: 'خلفية رقمية بسيطة عالية الوضوح للجوال والحاسوب بدون إعلانات.',
    requiredMilestoneLabelAr: 'إتمام 30 نقطة تحفيزية',
    requiredPoints: 30,
    previewRouteOrUrl: '/hifz-icon.svg',
    isExternalUrl: false,
    audience: 'all',
    licenseNoteAr: 'مجانية للاستخدام الشخصي ضمن منصة HIFZ.',
    inventoryMode: 'local_digital_catalog',
  },
  {
    id: 'gift-book-islamhouse',
    kind: 'book_link',
    interest: 'reading',
    titleAr: 'دليل قراءة مجاني: مراجع إسلامية موثوقة',
    descriptionAr: 'رابط مباشر إلى المكتبة الإسلامية الموثوقة للوصول إلى كتب مرخصة للقراءة المجانية.',
    requiredMilestoneLabelAr: 'إتمام 50 نقطة تحفيزية',
    requiredPoints: 50,
    previewRouteOrUrl: '#/library',
    isExternalUrl: false,
    audience: 'all',
    licenseNoteAr: 'روابط لمواقع رسمية ومجانية دون إعادة نشر.',
    inventoryMode: 'local_digital_catalog',
  },
  {
    id: 'gift-kids-sticker-set',
    kind: 'kids_card',
    interest: 'cards',
    titleAr: 'بطاقات تشجيعية لطيفة لبراعم الإيمان',
    descriptionAr: 'بطاقات تهنئة هادئة للأطفال لا ترتبط بالحظ ولا بالمقارنة مع الآخرين.',
    requiredMilestoneLabelAr: 'إتمام نشاطين في مسار التأسيس',
    requiredPoints: 20,
    previewRouteOrUrl: '#/kids',
    isExternalUrl: false,
    audience: 'kids',
    licenseNoteAr: 'محتوى تشجيعي مجاني مناسب للأطفال.',
    inventoryMode: 'local_digital_catalog',
  },
  {
    id: 'gift-material-study-plan',
    kind: 'educational_material',
    interest: 'planning',
    titleAr: 'خطة مراجعة أسبوعية منظّمة',
    descriptionAr: 'الوصول السريع إلى مخطط المراجعة المتباعدة لبناء ورد ثابت ومريح.',
    requiredMilestoneLabelAr: 'إتمام 80 نقطة تحفيزية',
    requiredPoints: 80,
    previewRouteOrUrl: '#/planner',
    isExternalUrl: false,
    audience: 'all',
    licenseNoteAr: 'مادة تعليمية مجانية داخل المنصة.',
    inventoryMode: 'local_digital_catalog',
  },
  {
    id: 'gift-card-calm-memorize',
    kind: 'card',
    interest: 'encouragement',
    titleAr: 'بطاقة: همّة هادئة في الحفظ والمراجعة',
    descriptionAr: 'تذكير عملي بتقسيم السور إلى مقاطع قصيرة ميسرة مع تثبيت المراجعة السابقة أولًا.',
    requiredMilestoneLabelAr: 'صندوق هدايا 100 نقطة',
    requiredPoints: 100,
    previewRouteOrUrl: '#/memorize',
    isExternalUrl: false,
    audience: 'all',
    licenseNoteAr: 'إنتاج خاص مجاني لمنصة HIFZ by AMIR.',
    inventoryMode: 'local_digital_catalog',
  },
  {
    id: 'gift-guide-tafsir',
    kind: 'book_link',
    interest: 'reading',
    titleAr: 'دليل تدبّر الآيات عبر التفسير الموثوق',
    descriptionAr: 'انتقال مباشر إلى التفاسير المعتمدة لربط الحفظ بالفهم الصحيح المنسوب لمصدره.',
    requiredMilestoneLabelAr: 'صندوق هدايا 100 نقطة',
    requiredPoints: 100,
    previewRouteOrUrl: '#/tafsir',
    isExternalUrl: false,
    audience: 'all',
    licenseNoteAr: 'ميزة داخلية مجانية متصلة بمصادرها الرسمية.',
    inventoryMode: 'local_digital_catalog',
  },
  {
    id: 'gift-guide-hadith-check',
    kind: 'book_link',
    interest: 'reading',
    titleAr: 'دليل التحقق من الحديث ودرجاته',
    descriptionAr: 'بطاقة إرشادية تذكّر بالرجوع إلى الدواوين الموثقة ومصدر الحكم قبل نقل أي حديث.',
    requiredMilestoneLabelAr: 'صندوق هدايا 100 نقطة',
    requiredPoints: 100,
    previewRouteOrUrl: '#/hadith',
    isExternalUrl: false,
    audience: 'all',
    licenseNoteAr: 'ميزة داخلية مجانية داخل المنصة.',
    inventoryMode: 'local_digital_catalog',
  },
  {
    id: 'gift-plan-dhikr-daily',
    kind: 'educational_material',
    interest: 'planning',
    titleAr: 'نموذج ترتيب ورد الأذكار اليومي',
    descriptionAr: 'انتقال إلى رحلة الذكر لمتابعة الأهداف الشخصية المنفصلة عن العدد الشرعي الثابت.',
    requiredMilestoneLabelAr: 'صندوق هدايا 100 نقطة',
    requiredPoints: 100,
    previewRouteOrUrl: '#/dhikr',
    isExternalUrl: false,
    audience: 'all',
    licenseNoteAr: 'مادة تنظيمية مجانية داخل المنصة.',
    inventoryMode: 'local_digital_catalog',
  },
  {
    id: 'gift-kids-reading-card',
    kind: 'kids_card',
    interest: 'encouragement',
    titleAr: 'بطاقة تشجيع لرحلة التأسيس الهادئة',
    descriptionAr: 'رسالة تقدير للطفل وولي الأمر على الالتزام اليومي دون مقارنة أو تنافس سلبي.',
    requiredMilestoneLabelAr: 'صندوق هدايا 100 نقطة',
    requiredPoints: 100,
    previewRouteOrUrl: '#/kids',
    isExternalUrl: false,
    audience: 'kids',
    licenseNoteAr: 'محتوى تشجيعي مجاني مناسب للأطفال.',
    inventoryMode: 'local_digital_catalog',
  },
  {
    id: 'gift-material-tajweed',
    kind: 'educational_material',
    interest: 'planning',
    titleAr: 'دليل مراجعة أحكام التجويد الثمانية',
    descriptionAr: 'وصول منظم لوحدات التجويد التطبيقية برواية حفص عن عاصم مع الاختبار الذاتي.',
    requiredMilestoneLabelAr: 'صندوق هدايا 100 نقطة',
    requiredPoints: 100,
    previewRouteOrUrl: '#/tajweed',
    isExternalUrl: false,
    audience: 'all',
    licenseNoteAr: 'مادة تعليمية مجانية داخل المنصة.',
    inventoryMode: 'local_digital_catalog',
  },
  {
    id: 'gift-card-sources',
    kind: 'card',
    interest: 'cards',
    titleAr: 'بطاقة الأمانة العلمية والتحقق من المصدر',
    descriptionAr: 'تذكير مصغر بضوابط المصادر الموثوقة والمراجعة البشرية في منصة HIFZ.',
    requiredMilestoneLabelAr: 'صندوق هدايا 100 نقطة',
    requiredPoints: 100,
    previewRouteOrUrl: '#/sources',
    isExternalUrl: false,
    audience: 'all',
    licenseNoteAr: 'إنتاج خاص مجاني لمنصة HIFZ by AMIR.',
    inventoryMode: 'local_digital_catalog',
  },
];

export interface GiftPreferences {
  audience: 'all' | 'kids';
  preferredInterest: GiftInterest | 'all';
}

export interface TreasureItemRecord {
  id: string;
  giftId: string;
  titleAr: string;
  kind: GiftKind;
  previewRouteOrUrl: string;
  licenseNoteAr: string;
  sourceBoxNumber?: number;
  deliveredAtIso: string;
  idempotencyKey: string;
}

export interface RewardHistoryEntry {
  id: string;
  type: 'points_earned' | 'box_unlocked' | 'gift_claimed_legacy' | 'gift_delivered' | 'inventory_preserved';
  labelAr: string;
  points: number;
  createdAtIso: string;
  idempotencyKey?: string;
}

export interface LocalRewardProfile {
  /** Explicitly flagged as client-reported (never claim tamper-proof on Spark). */
  trustLevel: 'client_reported_not_tamper_proof';
  motivationalPoints: number;
  /** Number of 100-point gift boxes whose delivery has been CONFIRMED (deducted ONLY after delivery). */
  redeemedBoxesCount: number;
  claimedGiftIds: string[];
  treasures: TreasureItemRecord[];
  preferences: GiftPreferences;
  events: RewardHistoryEntry[];
}

const REWARDS_STORAGE_PREFIX = 'hifz_rewards_v1';

export function createDefaultRewardProfile(): LocalRewardProfile {
  return {
    trustLevel: 'client_reported_not_tamper_proof',
    motivationalPoints: 0,
    redeemedBoxesCount: 0,
    claimedGiftIds: [],
    treasures: [],
    preferences: { audience: 'all', preferredInterest: 'all' },
    events: [],
  };
}

/** Total 100-point gift boxes earned strictly from deterministic motivational points. */
export function getEarnedGiftBoxesCount(profile: LocalRewardProfile): number {
  return Math.floor(Math.max(0, profile.motivationalPoints) / GIFT_BOX_POINTS_THRESHOLD);
}

/** Available unspent gift boxes (preserved if digital inventory is temporarily exhausted). */
export function getAvailableGiftBoxesCount(profile: LocalRewardProfile): number {
  return Math.max(0, getEarnedGiftBoxesCount(profile) - Math.max(0, profile.redeemedBoxesCount));
}

/** Progress toward the next 100-point gift box (0..99). */
export function getPointsToNextGiftBox(profile: LocalRewardProfile): number {
  const earned = Math.max(0, profile.motivationalPoints);
  const rem = earned % GIFT_BOX_POINTS_THRESHOLD;
  return rem === 0 ? GIFT_BOX_POINTS_THRESHOLD : GIFT_BOX_POINTS_THRESHOLD - rem;
}

/**
 * Returns 3 to 6 deterministic, NON-REPEATING gift options for the next Gift Box.
 * - Excludes every gift already claimed or delivered into «كنوزي».
 * - Applies minimal-data optional preferences (audience/interest) as priority sorting first.
 * - If fewer than 1 unowned item remains, returns [] so the caller preserves the entitlement safely.
 */
export function getGiftBoxChoices(
  profile: LocalRewardProfile,
  options?: { maxChoices?: number },
): RewardGiftItem[] {
  const maxChoices = Math.max(
    GIFT_BOX_MIN_CHOICES,
    Math.min(GIFT_BOX_MAX_CHOICES, options?.maxChoices ?? GIFT_BOX_MAX_CHOICES),
  );
  const ownedSet = new Set([
    ...profile.claimedGiftIds,
    ...profile.treasures.map((t) => t.giftId),
  ]);

  const unowned = REWARD_GIFTS_CATALOG.filter((gift) => {
    if (ownedSet.has(gift.id)) return false;
    if (profile.preferences.audience === 'kids' && gift.audience !== 'kids' && gift.audience !== 'all') {
      return false;
    }
    return true;
  });

  if (unowned.length === 0) {
    return [];
  }

  // Deterministic preference ordering (preferred interest and audience first; ZERO randomness!)
  const sorted = [...unowned].sort((a, b) => {
    const aInterest =
      profile.preferences.preferredInterest !== 'all' && a.interest === profile.preferences.preferredInterest
        ? 1
        : 0;
    const bInterest =
      profile.preferences.preferredInterest !== 'all' && b.interest === profile.preferences.preferredInterest
        ? 1
        : 0;
    if (bInterest !== aInterest) return bInterest - aInterest;

    const aAudience = profile.preferences.audience === 'kids' && a.audience === 'kids' ? 1 : 0;
    const bAudience = profile.preferences.audience === 'kids' && b.audience === 'kids' ? 1 : 0;
    if (bAudience !== aAudience) return bAudience - aAudience;

    return a.id.localeCompare(b.id);
  });

  return sorted.slice(0, maxChoices);
}

/**
 * Confirms delivery of a chosen Gift Box item into «كنوزي».
 * CRITICAL INVARIANTS:
 * 1. Deduplicates using `idempotencyKey` (safe against double clicks / reloads).
 * 2. Never deducts/consumes the box entitlement if item is missing, already owned, or not delivered.
 * 3. If inventory pool is exhausted, preserves the unspent box entitlement untouched.
 */
export function redeemGiftBoxChoice(
  profile: LocalRewardProfile,
  giftId: string,
  options?: { idempotencyKey?: string; nowIso?: string },
): { ok: boolean; profile: LocalRewardProfile; errorAr?: string; alreadyProcessed?: boolean } {
  const nowIso = options?.nowIso ?? new Date().toISOString();
  const boxNumber = profile.redeemedBoxesCount + 1;
  const idempotencyKey = options?.idempotencyKey?.trim() || `box_${boxNumber}_${giftId}`;

  // Idempotency check: prevent duplicate deduction on repeated calls
  if (
    profile.treasures.some((t) => t.idempotencyKey === idempotencyKey) ||
    profile.events.some((e) => e.idempotencyKey === idempotencyKey)
  ) {
    return { ok: true, profile, alreadyProcessed: true };
  }

  const availableBoxes = getAvailableGiftBoxesCount(profile);
  if (availableBoxes <= 0) {
    return {
      ok: false,
      profile,
      errorAr: `لا يوجد صندوق هدايا متاح حاليًا. كل ${GIFT_BOX_POINTS_THRESHOLD} نقطة تحفيزية تمنحك صندوقًا واحدًا.`,
    };
  }

  const choices = getGiftBoxChoices(profile);
  if (choices.length === 0) {
    return {
      ok: false,
      profile: {
        ...profile,
        events: [
          {
            id: `inv_${Date.now()}`,
            type: 'inventory_preserved' as const,
            labelAr: 'تم الاحتفاظ باستحقاق صندوق الهدايا لحين إضافة هدايا جديدة دون خصم.',
            points: 0,
            createdAtIso: nowIso,
          },
          ...profile.events,
        ].slice(0, 80),
      },
      errorAr: 'استنفدت قائمة الهدايا الرقمية الحالية. تم حفظ استحقاق الصندوق ولن يُخصم حتى تُضاف عناصر جديدة.',
    };
  }

  const gift = REWARD_GIFTS_CATALOG.find((g) => g.id === giftId);
  if (!gift) {
    return { ok: false, profile, errorAr: 'الهدية المختارة غير موجودة؛ لم يُخصم أي صندوق.' };
  }

  const ownedSet = new Set([
    ...profile.claimedGiftIds,
    ...profile.treasures.map((t) => t.giftId),
  ]);
  if (ownedSet.has(giftId)) {
    return { ok: false, profile, errorAr: 'هذه الهدية موجودة بالفعل في «كنوزي»؛ اختر هدية غير مكررة.' };
  }

  // Construct delivered treasure FIRST, then increment redeemedBoxesCount (atomic local delivery)
  const deliveredTreasure: TreasureItemRecord = {
    id: `tr_${boxNumber}_${gift.id}`,
    giftId: gift.id,
    titleAr: gift.titleAr,
    kind: gift.kind,
    previewRouteOrUrl: gift.previewRouteOrUrl,
    licenseNoteAr: gift.licenseNoteAr,
    sourceBoxNumber: boxNumber,
    deliveredAtIso: nowIso,
    idempotencyKey,
  };

  return {
    ok: true,
    profile: {
      ...profile,
      trustLevel: 'client_reported_not_tamper_proof',
      redeemedBoxesCount: profile.redeemedBoxesCount + 1,
      claimedGiftIds: Array.from(new Set([...profile.claimedGiftIds, gift.id])),
      treasures: [deliveredTreasure, ...profile.treasures],
      events: [
        {
          id: `box_deliv_${Date.now()}`,
          type: 'gift_delivered' as const,
          labelAr: `تسليم هدية الصندوق #${boxNumber} إلى «كنوزي»: ${gift.titleAr}`,
          points: 0,
          createdAtIso: nowIso,
          idempotencyKey,
        },
        ...profile.events,
      ].slice(0, 80),
    },
  };
}

/**
 * Returns selectable gifts not yet claimed that meet the user's deterministic points milestone.
 * Zero randomness / zero gambling / zero repeated duplicate claims.
 */
export function getAvailableSelectableGifts(
  profile: LocalRewardProfile,
  isKid = false,
): RewardGiftItem[] {
  const claimedSet = new Set([
    ...profile.claimedGiftIds,
    ...profile.treasures.map((t) => t.giftId),
  ]);
  return REWARD_GIFTS_CATALOG.filter((gift) => {
    if (claimedSet.has(gift.id)) return false;
    if (isKid && gift.audience !== 'all' && gift.audience !== 'kids') return false;
    return profile.motivationalPoints >= gift.requiredPoints;
  });
}

export function claimDeterministicGift(
  profile: LocalRewardProfile,
  giftId: string,
): { ok: boolean; profile: LocalRewardProfile; errorAr?: string } {
  const gift = REWARD_GIFTS_CATALOG.find((g) => g.id === giftId);
  if (!gift) {
    return { ok: false, profile, errorAr: 'الهدية غير موجودة.' };
  }
  if (
    profile.claimedGiftIds.includes(giftId) ||
    profile.treasures.some((t) => t.giftId === giftId)
  ) {
    return { ok: false, profile, errorAr: 'تم اختيار هذه الهدية مسبقًا.' };
  }
  if (profile.motivationalPoints < gift.requiredPoints) {
    return {
      ok: false,
      profile,
      errorAr: `يلزم ${gift.requiredPoints} نقطة تحفيزية لاختيار هذه الهدية.`,
    };
  }
  const nowIso = new Date().toISOString();
  const idempotencyKey = `legacy_gift_${giftId}`;
  const deliveredTreasure: TreasureItemRecord = {
    id: `tr_legacy_${gift.id}`,
    giftId: gift.id,
    titleAr: gift.titleAr,
    kind: gift.kind,
    previewRouteOrUrl: gift.previewRouteOrUrl,
    licenseNoteAr: gift.licenseNoteAr,
    deliveredAtIso: nowIso,
    idempotencyKey,
  };
  return {
    ok: true,
    profile: {
      ...profile,
      trustLevel: 'client_reported_not_tamper_proof',
      claimedGiftIds: [...profile.claimedGiftIds, giftId],
      treasures: [deliveredTreasure, ...profile.treasures],
      events: [
        {
          id: `gift_${Date.now()}`,
          type: 'gift_claimed_legacy' as const,
          labelAr: `اختيار وحفظ هدية في «كنوزي»: ${gift.titleAr}`,
          points: 0,
          createdAtIso: nowIso,
          idempotencyKey,
        },
        ...profile.events,
      ].slice(0, 80),
    },
  };
}

export function updateGiftPreferences(
  profile: LocalRewardProfile,
  prefs: Partial<GiftPreferences>,
): LocalRewardProfile {
  return {
    ...profile,
    preferences: {
      audience: prefs.audience === 'kids' ? 'kids' : prefs.audience === 'all' ? 'all' : profile.preferences.audience,
      preferredInterest: prefs.preferredInterest ?? profile.preferences.preferredInterest,
    },
  };
}

export function loadLocalRewardProfile(userId?: string | null): LocalRewardProfile {
  if (typeof window === 'undefined') return createDefaultRewardProfile();
  try {
    const raw = window.localStorage.getItem(`${REWARDS_STORAGE_PREFIX}:${userId || 'guest'}`);
    if (!raw) return createDefaultRewardProfile();
    const parsed = JSON.parse(raw) as Partial<LocalRewardProfile>;
    const claimedGiftIds = Array.isArray(parsed.claimedGiftIds)
      ? parsed.claimedGiftIds.filter((x): x is string => typeof x === 'string')
      : [];
    const treasures: TreasureItemRecord[] = Array.isArray(parsed.treasures)
      ? parsed.treasures.filter(
          (t): t is TreasureItemRecord =>
            Boolean(t && typeof t === 'object' && typeof t.giftId === 'string' && typeof t.titleAr === 'string'),
        )
      : claimedGiftIds
          .map((gid) => {
            const g = REWARD_GIFTS_CATALOG.find((item) => item.id === gid);
            if (!g) return null;
            return {
              id: `tr_migrated_${gid}`,
              giftId: g.id,
              titleAr: g.titleAr,
              kind: g.kind,
              previewRouteOrUrl: g.previewRouteOrUrl,
              licenseNoteAr: g.licenseNoteAr,
              deliveredAtIso: new Date(0).toISOString(),
              idempotencyKey: `migrated_${gid}`,
            } as TreasureItemRecord;
          })
          .filter((x): x is TreasureItemRecord => x !== null);
    const events: RewardHistoryEntry[] = Array.isArray(parsed.events)
      ? parsed.events.slice(0, 80).map((e) => ({
          id: typeof e.id === 'string' ? e.id : `ev_${Math.random()}`,
          type: e.type ?? 'points_earned',
          labelAr: typeof e.labelAr === 'string' ? e.labelAr : '',
          points: Number(e.points) || 0,
          createdAtIso: typeof e.createdAtIso === 'string' ? e.createdAtIso : new Date(0).toISOString(),
          ...(typeof e.idempotencyKey === 'string' ? { idempotencyKey: e.idempotencyKey } : {}),
        }))
      : [];

    return {
      trustLevel: 'client_reported_not_tamper_proof',
      motivationalPoints: Math.max(0, Math.floor(Number(parsed.motivationalPoints) || 0)),
      redeemedBoxesCount: Math.max(0, Math.floor(Number(parsed.redeemedBoxesCount) || 0)),
      claimedGiftIds,
      treasures,
      preferences: {
        audience: parsed.preferences?.audience === 'kids' ? 'kids' : 'all',
        preferredInterest:
          parsed.preferences?.preferredInterest === 'reading' ||
          parsed.preferences?.preferredInterest === 'planning' ||
          parsed.preferences?.preferredInterest === 'encouragement' ||
          parsed.preferences?.preferredInterest === 'cards'
            ? parsed.preferences.preferredInterest
            : 'all',
      },
      events,
    };
  } catch {
    return createDefaultRewardProfile();
  }
}

export function saveLocalRewardProfile(
  profile: LocalRewardProfile,
  userId?: string | null,
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${REWARDS_STORAGE_PREFIX}:${userId || 'guest'}`,
      JSON.stringify({
        ...profile,
        trustLevel: 'client_reported_not_tamper_proof',
      }),
    );
  } catch {
    // ignore storage errors
  }
}
