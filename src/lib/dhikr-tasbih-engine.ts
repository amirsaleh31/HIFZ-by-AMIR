import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  type Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from './firebase';
import {
  ALL_WALLPAPER_STYLES,
  DEFAULT_VAULT_EQUIPPED,
  isCardPaletteUnlocked,
  type GiftCustomSnapshot,
  type TreasureTier,
  type VaultContentStatus,
  type VaultDownloadKind,
  type VaultEquipSlot,
  type VaultEquippedLoadout,
  type VaultWallpaperStyle,
} from './treasure-vault-assets';
import { TREASURE_VAULT_CATALOG } from './treasure-vault-catalog';
import type {
  MysteryBoxDesignId,
  MysteryBoxDuplicateAttempt,
  MysteryBoxHistoryEntry,
} from './mystery-boxes';

export const DHIKR_TASBIH_STORAGE_PREFIX = 'hifz_dhikr_tasbih_v1:';
export const DHIKR_TASBIH_NOTIFIED_PREFIX = 'hifz_dhikr_tasbih_notified_v1:';
export const MAX_SAFE_COUNTER = Number.MAX_SAFE_INTEGER;

export type DhikrGiftType = 'visual' | 'knowledge' | 'motivational' | 'media';
export type DhikrGoalPresetId = 'beginner' | 'intermediate' | 'advanced' | 'custom';
export type DhikrThemeId = 'royal-gold' | 'emerald-night' | 'ivory-dawn' | 'sapphire-calm' | 'obsidian-rose';
export type DhikrChallengePeriod = 'day' | 'week' | 'month';
export type DhikrGiftRightsStatus = 'original_generated' | 'internal_platform' | 'verified_public_source' | 'needs_review';
export type TasbihVisualMode = 'royal-circular' | 'royal-3d-beads' | 'royal-watch';
export type TasbihCounterSize = 'compact' | 'standard' | 'large';
export type TasbihGoldGlowLevel = 'subtle' | 'balanced' | 'radiant';

export interface TasbihPhraseItem {
  id: string;
  textAr: string;
  shortLabelAr: string;
  categoryLabelAr: string;
  isCustom: boolean;
  noteAr?: string;
  personalDefaultTarget?: number;
  createdAtIso?: string;
}

export interface TasbihHistoryEntry {
  id: string;
  phraseId: string;
  phraseTextAr: string;
  timestampIso: string;
  dateKey: string;
  delta: number;
  resultingTodayTotal: number;
}

export interface TasbihUndoFrame {
  phraseId: string;
  dateKey: string;
  historyEntryId: string;
  previousTodayItemCount: number;
  previousLifetimeItemCount: number;
  previousTodayTotal: number;
  previousLifetimeTotal: number;
  previousDailyDateTotal: number;
}

export interface DhikrGoalConfig {
  enabled: boolean;
  presetId: DhikrGoalPresetId;
  dailyGoal: number;
  milestones: number[];
}

export interface DhikrPersonalChallenge {
  id: string;
  period: DhikrChallengePeriod;
  titleAr: string;
  targetCount: number;
  startDateKey: string;
  active: boolean;
  completedAtIso?: string;
}

export interface DhikrGiftCatalogItem {
  id: string;
  titleAr: string;
  descriptionAr: string;
  type: DhikrGiftType;
  categoryAr: string;
  sourceLabelAr: string;
  rightsStatus: DhikrGiftRightsStatus;
  /** Aesthetic tier purely for organization (never religious rank) */
  tier?: TreasureTier;
  collectionNameAr?: string;
  status?: VaultContentStatus;
  downloadKind?: VaultDownloadKind;
  verifiedRefId?: string;
  packStyles?: VaultWallpaperStyle[];
  equipSlot?: VaultEquipSlot;
  equipValue?: string;
  isCustomizable?: boolean;
  /** Safe internal route (#/library) or verified https:// URL or empty for generated assets */
  actionUrl: string;
  actionLabelAr: string;
  /** Optional payload for visual SVG theme, unlocked Journey theme, or non-religious title */
  accentHex?: string;
  wallpaperStyle?: VaultWallpaperStyle;
  unlockThemeId?: DhikrThemeId;
  unlockTitleAr?: string;
  active: boolean;
  isBuiltIn?: boolean;
  updatedAtIso?: string;
}

export interface PendingGiftBox {
  id: string;
  milestoneCount: number;
  unlockedAtIso: string;
  status: 'closed' | 'opened';
  offeredGiftIds: string[];
  cycleAtOpen?: number;
  selectedBoxDesignId?: MysteryBoxDesignId;
  selectionConfirmedAtIso?: string;
  preDrawnGiftId?: string;
  preDrawnCycle?: number;
  preDrawnWasRepeat?: boolean;
  revealStartedAtIso?: string;
  giftRevealedAtIso?: string;
  addedToCabinet?: boolean;
}

export interface ClaimedDhikrGift {
  claimId: string;
  giftId: string;
  giftTitleAr: string;
  giftDescriptionAr: string;
  type: DhikrGiftType;
  tier?: TreasureTier;
  collectionNameAr?: string;
  categoryAr: string;
  sourceLabelAr: string;
  rightsStatus: DhikrGiftRightsStatus;
  downloadKind?: VaultDownloadKind;
  verifiedRefId?: string;
  packStyles?: VaultWallpaperStyle[];
  equipSlot?: VaultEquipSlot;
  equipValue?: string;
  isCustomizable?: boolean;
  actionUrl: string;
  actionLabelAr: string;
  accentHex?: string;
  wallpaperStyle?: VaultWallpaperStyle;
  unlockThemeId?: DhikrThemeId;
  unlockTitleAr?: string;
  milestoneCount: number;
  cycleNumber: number;
  claimedAtIso: string;
  usedCount?: number;
  lastUsedAtIso?: string;
  customSnapshot?: GiftCustomSnapshot;
  wasPreviouslyOwned?: boolean;
  boxDesignId?: MysteryBoxDesignId;
  boxNameAr?: string;
  rewardId?: string;
}

export interface DhikrTasbihSettings {
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  reminderEnabled: boolean;
  reminderTime: string;
  skipBoxAnimation?: boolean;
  tasbihVisualMode?: TasbihVisualMode;
  reduceMotion?: boolean;
  counterSize?: TasbihCounterSize;
  goldGlowLevel?: TasbihGoldGlowLevel;
  themeId: DhikrThemeId;
  unlockedThemeIds: DhikrThemeId[];
  unlockedTitlesAr: string[];
  activeTitleAr: string;
  equipped?: VaultEquippedLoadout;
  unlockedCollectibles?: Partial<Record<VaultEquipSlot, string[]>>;
}

export interface DhikrTasbihState {
  version: 1;
  activeDateKey: string;
  selectedPhraseId: string;
  customPhrases: TasbihPhraseItem[];
  favoriteIds: string[];
  orderedIds: string[];
  todayCounts: Record<string, number>;
  lifetimeCounts: Record<string, number>;
  todayTotal: number;
  totalLifetime: number;
  dailyTotals: Record<string, number>;
  history: TasbihHistoryEntry[];
  undoStack: TasbihUndoFrame[];
  goalConfig: DhikrGoalConfig;
  achievedMilestones: number[];
  challenges: DhikrPersonalChallenge[];
  pendingBoxes: PendingGiftBox[];
  cabinet: ClaimedDhikrGift[];
  mysteryBoxHistory?: MysteryBoxHistoryEntry[];
  mysteryBoxDuplicateAttempts?: MysteryBoxDuplicateAttempt[];
  currentCycle: number;
  claimedIdsInCycle: string[];
  lastOfferedIds: string[];
  settings: DhikrTasbihSettings;
  clientUpdatedAtMs: number;
}

/**
 * The 8 core tasbih phrases requested by the user.
 * No invented Sharia counts or unverified virtue claims are attached.
 */
export const DEFAULT_TASBIH_PHRASES: readonly TasbihPhraseItem[] = [
  {
    id: 'subhanallah',
    textAr: 'سبحان الله',
    shortLabelAr: 'تسبيح',
    categoryLabelAr: 'ذكر مأثور عام',
    isCustom: false,
    noteAr: 'ذكر مطلق عام دون تحديد عدد شرعي ملزم داخل العداد.',
  },
  {
    id: 'alhamdulillah',
    textAr: 'الحمد لله',
    shortLabelAr: 'تحميد',
    categoryLabelAr: 'ذكر مأثور عام',
    isCustom: false,
    noteAr: 'ذكر مطلق عام للحمد والثناء على الله.',
  },
  {
    id: 'la_ilaha_illallah',
    textAr: 'لا إله إلا الله',
    shortLabelAr: 'تهليل',
    categoryLabelAr: 'ذكر مأثور عام',
    isCustom: false,
    noteAr: 'كلمة التوحيد والذكر المطلق.',
  },
  {
    id: 'allahu_akbar',
    textAr: 'الله أكبر',
    shortLabelAr: 'تكبير',
    categoryLabelAr: 'ذكر مأثور عام',
    isCustom: false,
    noteAr: 'ذكر مطلق للتعظيم والتكبير.',
  },
  {
    id: 'astaghfirullah',
    textAr: 'أستغفر الله',
    shortLabelAr: 'استغفار',
    categoryLabelAr: 'استغفار',
    isCustom: false,
    noteAr: 'صيغة استغفار عامة، يمكن تحديد هدف شخصي اختياري للتحفيز فقط.',
  },
  {
    id: 'subhanallah_wabihamdihi',
    textAr: 'سبحان الله وبحمده',
    shortLabelAr: 'سبحان وبحمده',
    categoryLabelAr: 'ذكر مأثور عام',
    isCustom: false,
    noteAr: 'ذكر مأثور عام؛ الأعداد المعروضة بالعداد أهداف شخصية اختيارية.',
  },
  {
    id: 'subhanallah_alazim',
    textAr: 'سبحان الله العظيم',
    shortLabelAr: 'سبحان العظيم',
    categoryLabelAr: 'ذكر مأثور عام',
    isCustom: false,
    noteAr: 'ذكر مأثور عام لتعظيم الله تعالى.',
  },
  {
    id: 'salawat_nabi',
    textAr: 'اللهم صلِّ وسلم على نبينا محمد',
    shortLabelAr: 'الصلاة على النبي ﷺ',
    categoryLabelAr: 'صلاة على النبي ﷺ',
    isCustom: false,
    noteAr: 'صيغة عامة للصلاة والسلام على النبي ﷺ.',
  },
] as const;

export interface GoalPresetMeta {
  id: DhikrGoalPresetId;
  labelAr: string;
  descriptionAr: string;
  dailyGoal: number;
  milestones: number[];
}

export const GOAL_PRESETS: readonly GoalPresetMeta[] = [
  {
    id: 'beginner',
    labelAr: 'مبتدئ هادئ',
    descriptionAr: 'خطوات بسيطة وثابتة لبناء عادة الذكر اليومية.',
    dailyGoal: 50,
    milestones: [20, 50, 100],
  },
  {
    id: 'intermediate',
    labelAr: 'متوسط متوازن',
    descriptionAr: 'مناسب لمن اعتاد وردًا يوميًا منتظمًا.',
    dailyGoal: 250,
    milestones: [100, 250, 500],
  },
  {
    id: 'advanced',
    labelAr: 'متقدم مثابر',
    descriptionAr: 'أهداف شخصية عالية لتحفيز الاستمرار بهدوء.',
    dailyGoal: 1000,
    milestones: [500, 1000, 2000],
  },
  {
    id: 'custom',
    labelAr: 'هدف مخصص',
    descriptionAr: 'حدد هدفك اليومي ومحطاتك الشخصية بنفسك.',
    dailyGoal: 100,
    milestones: [33, 66, 99, 150],
  },
] as const;

export interface DhikrThemeMeta {
  id: DhikrThemeId;
  nameAr: string;
  descAr: string;
  canvasDark: string;
  surfaceDark: string;
  accentHex: string;
  accentSoftHex: string;
  ringBgDark: string;
  lightSurface: string;
}

export const DHIKR_THEMES: Record<DhikrThemeId, DhikrThemeMeta> = {
  'royal-gold': {
    id: 'royal-gold',
    nameAr: 'الذهبي الملكي',
    descAr: 'أسود ليلي فاخر مع حلقات ذهبية هادئة.',
    canvasDark: '#09090B',
    surfaceDark: '#121216',
    accentHex: '#D4AF37',
    accentSoftHex: '#F3E5AB',
    ringBgDark: '#232018',
    lightSurface: '#FCFAF4',
  },
  'emerald-night': {
    id: 'emerald-night',
    nameAr: 'الزمردي الليلي',
    descAr: 'هدوء الزمرد الداكن مع بريق ذهبي خفيف.',
    canvasDark: '#061310',
    surfaceDark: '#0D211C',
    accentHex: '#5CC4A0',
    accentSoftHex: '#D4AF37',
    ringBgDark: '#17362E',
    lightSurface: '#F3FAF7',
  },
  'ivory-dawn': {
    id: 'ivory-dawn',
    nameAr: 'فجر العاج الهادئ',
    descAr: 'درجات دافئة ناعمة للذكر الصباحي.',
    canvasDark: '#14110E',
    surfaceDark: '#1F1A14',
    accentHex: '#E0BC6D',
    accentSoftHex: '#F7E7C4',
    ringBgDark: '#33291E',
    lightSurface: '#FDFBF7',
  },
  'sapphire-calm': {
    id: 'sapphire-calm',
    nameAr: 'الياقوتي المطمئن',
    descAr: 'أزرق ليلي عميق يبعث على السكينة والتركيز.',
    canvasDark: '#07111F',
    surfaceDark: '#0E1C31',
    accentHex: '#C9A24B',
    accentSoftHex: '#A7C7EE',
    ringBgDark: '#1A2D49',
    lightSurface: '#F4F7FC',
  },
  'obsidian-rose': {
    id: 'obsidian-rose',
    nameAr: 'السبج والذهب الوردي',
    descAr: 'مزيج استثنائي يجمع عمق السبج الأسود بدفء الذهب الوردي.',
    canvasDark: '#120D10',
    surfaceDark: '#1E1519',
    accentHex: '#E0A48A',
    accentSoftHex: '#F5D3C4',
    ringBgDark: '#302026',
    lightSurface: '#FCF7F5',
  },
};

export const GIFT_TYPE_LABELS_AR: Record<DhikrGiftType, string> = {
  visual: 'هدية بصرية وخلفية',
  knowledge: 'بطاقة معرفية ومصدر',
  motivational: 'تشجيع ولقب وثيم',
  media: 'صوتيات ومسارات تعليمية',
};

export const RIGHTS_STATUS_LABELS_AR: Record<DhikrGiftRightsStatus, string> = {
  original_generated: 'تصميم أصلي مولّد داخل التطبيق (مجاني بالكامل)',
  internal_platform: 'محتوى داخلي أصلي في HIFZ by AMIR',
  verified_public_source: 'رابط مرجعي عام موثق',
  needs_review: 'بانتظار مراجعة الحقوق',
};

/**
 * Curated HIFZ Treasure Vault catalog (52 unique free treasures).
 * Re-exported under DEFAULT_DHIKR_GIFTS_CATALOG for 100% backward compatibility.
 */
export const DEFAULT_DHIKR_GIFTS_CATALOG: readonly DhikrGiftCatalogItem[] = TREASURE_VAULT_CATALOG;

export const ALLOWED_INTERNAL_GIFT_ROUTES = new Set<string>([
  'library',
  'seerah',
  'tafsir',
  'hadith',
  'tajweed',
  'reciters',
  'courses',
  'listen',
  'mushaf',
  'memorize',
  'challenges',
  'sources',
  'home',
  'worship-hub',
  'learning-hub',
  'quran-hub',
]);

/**
 * Validates gift action URLs strictly:
 * - empty string (for generated SVG assets / themes / titles)
 * - safe internal hash routes (`#/library`) or root paths (`/library`)
 * - valid `https://` URLs with a non-empty hostname
 * Rejects `javascript:`, `data:`, `http:`, protocol-relative `//`, and unknown internal paths.
 */
export function isSafeGiftUrl(rawUrl: string): boolean {
  const url = rawUrl.trim();
  if (!url) return true;
  if (url.startsWith('//')) return false;
  if (url.startsWith('#/')) {
    const slug = url.slice(2).split('?')[0].split('/')[0].trim();
    return ALLOWED_INTERNAL_GIFT_ROUTES.has(slug);
  }
  if (url.startsWith('/')) {
    const slug = url.slice(1).split('?')[0].split('/')[0].trim();
    return ALLOWED_INTERNAL_GIFT_ROUTES.has(slug);
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname.length > 0 && parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

export function getTasbihDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTasbihStorageKey(userId: string | null | undefined): string {
  return `${DHIKR_TASBIH_STORAGE_PREFIX}${userId || 'guest'}`;
}

export function getTasbihNotifiedStorageKey(userId: string | null | undefined): string {
  return `${DHIKR_TASBIH_NOTIFIED_PREFIX}${userId || 'guest'}`;
}

function clampSafeInt(value: unknown, min = 0, max = MAX_SAFE_COUNTER): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : 0;
  return Math.max(min, Math.min(max, n));
}

function clampMilestoneList(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [20, 50, 100];
  const unique = new Set<number>();
  for (const v of raw) {
    const n = clampSafeInt(v, 1, 10_000_000);
    if (n > 0) unique.add(n);
  }
  const sorted = Array.from(unique).sort((a, b) => a - b).slice(0, 12);
  return sorted.length > 0 ? sorted : [20, 50, 100];
}

export function createDefaultTasbihState(now: Date = new Date()): DhikrTasbihState {
  const dateKey = getTasbihDateKey(now);
  return {
    version: 1,
    activeDateKey: dateKey,
    selectedPhraseId: DEFAULT_TASBIH_PHRASES[0].id,
    customPhrases: [],
    favoriteIds: ['subhanallah', 'alhamdulillah', 'allahu_akbar'],
    orderedIds: DEFAULT_TASBIH_PHRASES.map((p) => p.id),
    todayCounts: {},
    lifetimeCounts: {},
    todayTotal: 0,
    totalLifetime: 0,
    dailyTotals: {},
    history: [],
    undoStack: [],
    goalConfig: {
      enabled: true,
      presetId: 'beginner',
      dailyGoal: 50,
      milestones: [20, 50, 100],
    },
    achievedMilestones: [],
    challenges: [],
    pendingBoxes: [],
    cabinet: [],
    mysteryBoxHistory: [],
    mysteryBoxDuplicateAttempts: [],
    currentCycle: 1,
    claimedIdsInCycle: [],
    lastOfferedIds: [],
    settings: {
      soundEnabled: false,
      vibrationEnabled: true,
      reminderEnabled: false,
      reminderTime: '20:30',
      skipBoxAnimation: false,
      themeId: 'royal-gold',
      unlockedThemeIds: ['royal-gold'],
      unlockedTitlesAr: [],
      activeTitleAr: '',
      equipped: { ...DEFAULT_VAULT_EQUIPPED },
      unlockedCollectibles: {
        theme: ['royal-gold'],
        counter_shape: ['classic-orb'],
        counter_frame: ['simple-ring'],
        tap_effect: ['soft-pulse'],
        cabinet_cover: ['classic-vault'],
        milestone_style: ['classic-cards'],
        profile_frame: ['plain-frame'],
        journey_bg: ['plain'],
        card_style: ['royal-obsidian'],
        title: [],
      },
      tasbihVisualMode: 'royal-circular',
      reduceMotion: false,
      counterSize: 'standard',
      goldGlowLevel: 'balanced',
    },
    clientUpdatedAtMs: now.getTime(),
  };
}

/**
 * Ensures day rollover resets only today's ephemeral counters while keeping
 * lifetime counts, history, cabinet, custom phrases, and settings untouched.
 */
export function normalizeStateForDate(state: DhikrTasbihState, now: Date = new Date()): DhikrTasbihState {
  const todayKey = getTasbihDateKey(now);
  if (state.activeDateKey === todayKey) return state;
  return {
    ...state,
    activeDateKey: todayKey,
    todayCounts: {},
    todayTotal: 0,
    undoStack: [],
    clientUpdatedAtMs: Math.max(state.clientUpdatedAtMs, now.getTime()),
  };
}

export function sanitizeTasbihState(raw: unknown, now: Date = new Date()): DhikrTasbihState {
  const fallback = createDefaultTasbihState(now);
  if (!raw || typeof raw !== 'object') return fallback;
  const src = raw as Partial<DhikrTasbihState>;

  const customPhrases: TasbihPhraseItem[] = Array.isArray(src.customPhrases)
    ? src.customPhrases
        .filter((item): item is TasbihPhraseItem => Boolean(item && typeof item.id === 'string' && typeof item.textAr === 'string'))
        .map((item) => ({
          id: item.id.slice(0, 64),
          textAr: item.textAr.trim().slice(0, 220),
          shortLabelAr: (item.shortLabelAr || item.textAr.trim()).slice(0, 40),
          categoryLabelAr: 'ذكر شخصي مخصص',
          isCustom: true,
          noteAr: typeof item.noteAr === 'string' ? item.noteAr.trim().slice(0, 180) : 'عبارة أضفتها بنفسك للمتابعة الشخصية.',
          personalDefaultTarget: item.personalDefaultTarget ? clampSafeInt(item.personalDefaultTarget, 1, 100_000) : undefined,
          createdAtIso: typeof item.createdAtIso === 'string' ? item.createdAtIso : now.toISOString(),
        }))
        .filter((p) => p.textAr.length > 0 && p.id.startsWith('custom_'))
        .slice(0, 40)
    : [];

  const todayCounts: Record<string, number> = {};
  if (src.todayCounts && typeof src.todayCounts === 'object') {
    for (const [k, v] of Object.entries(src.todayCounts)) {
      if (k && k.length <= 80) todayCounts[k] = clampSafeInt(v);
    }
  }

  const lifetimeCounts: Record<string, number> = {};
  if (src.lifetimeCounts && typeof src.lifetimeCounts === 'object') {
    for (const [k, v] of Object.entries(src.lifetimeCounts)) {
      if (k && k.length <= 80) lifetimeCounts[k] = clampSafeInt(v);
    }
  }

  const dailyTotals: Record<string, number> = {};
  if (src.dailyTotals && typeof src.dailyTotals === 'object') {
    for (const [k, v] of Object.entries(src.dailyTotals)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k)) dailyTotals[k] = clampSafeInt(v);
    }
  }

  const presetId: DhikrGoalPresetId =
    src.goalConfig?.presetId === 'beginner' ||
    src.goalConfig?.presetId === 'intermediate' ||
    src.goalConfig?.presetId === 'advanced' ||
    src.goalConfig?.presetId === 'custom'
      ? src.goalConfig.presetId
      : 'beginner';

  const unlockedThemes = new Set<DhikrThemeId>(['royal-gold']);
  if (Array.isArray(src.settings?.unlockedThemeIds)) {
    for (const id of src.settings.unlockedThemeIds) {
      if (id in DHIKR_THEMES) unlockedThemes.add(id);
    }
  }
  const requestedTheme = src.settings?.themeId;
  const themeId: DhikrThemeId =
    requestedTheme && unlockedThemes.has(requestedTheme) ? requestedTheme : 'royal-gold';

  const unlockedTitles = Array.isArray(src.settings?.unlockedTitlesAr)
    ? Array.from(new Set(src.settings.unlockedTitlesAr.filter((t) => typeof t === 'string' && t.trim().length > 0).map((t) => t.trim().slice(0, 40))))
    : [];

  const activeTitleAr =
    typeof src.settings?.activeTitleAr === 'string' && unlockedTitles.includes(src.settings.activeTitleAr)
      ? src.settings.activeTitleAr
      : '';

  const merged: DhikrTasbihState = {
    version: 1,
    activeDateKey: typeof src.activeDateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(src.activeDateKey) ? src.activeDateKey : fallback.activeDateKey,
    selectedPhraseId: typeof src.selectedPhraseId === 'string' && src.selectedPhraseId.length > 0 ? src.selectedPhraseId : fallback.selectedPhraseId,
    customPhrases,
    favoriteIds: Array.isArray(src.favoriteIds) ? Array.from(new Set(src.favoriteIds.filter((id) => typeof id === 'string'))) : fallback.favoriteIds,
    orderedIds: Array.isArray(src.orderedIds) ? Array.from(new Set(src.orderedIds.filter((id) => typeof id === 'string'))) : fallback.orderedIds,
    todayCounts,
    lifetimeCounts,
    todayTotal: clampSafeInt(src.todayTotal),
    totalLifetime: clampSafeInt(src.totalLifetime),
    dailyTotals,
    history: Array.isArray(src.history) ? src.history.slice(0, 500) : [],
    undoStack: Array.isArray(src.undoStack) ? src.undoStack.slice(-40) : [],
    goalConfig: {
      enabled: typeof src.goalConfig?.enabled === 'boolean' ? src.goalConfig.enabled : true,
      presetId,
      dailyGoal: clampSafeInt(src.goalConfig?.dailyGoal ?? 50, 1, 1_000_000),
      milestones: clampMilestoneList(src.goalConfig?.milestones ?? [20, 50, 100]),
    },
    achievedMilestones: Array.isArray(src.achievedMilestones)
      ? Array.from(new Set(src.achievedMilestones.map((n) => clampSafeInt(n, 1, 10_000_000)).filter((n) => n > 0))).sort((a, b) => a - b)
      : [],
    challenges: Array.isArray(src.challenges) ? src.challenges.slice(0, 20) : [],
    pendingBoxes: Array.isArray(src.pendingBoxes) ? src.pendingBoxes.slice(0, 30) : [],
    cabinet: Array.isArray(src.cabinet) ? src.cabinet.slice(0, 500) : [],
    mysteryBoxHistory: Array.isArray(src.mysteryBoxHistory)
      ? src.mysteryBoxHistory
          .filter(
            (h): h is MysteryBoxHistoryEntry =>
              Boolean(
                h &&
                  typeof h.historyId === 'string' &&
                  typeof h.boxId === 'string' &&
                  typeof h.rewardId === 'string' &&
                  typeof h.giftId === 'string' &&
                  typeof h.giftTitleAr === 'string',
              ),
          )
          .slice(0, 500)
      : [],
    mysteryBoxDuplicateAttempts: Array.isArray(src.mysteryBoxDuplicateAttempts)
      ? src.mysteryBoxDuplicateAttempts
          .filter(
            (d): d is MysteryBoxDuplicateAttempt =>
              Boolean(d && typeof d.id === 'string' && typeof d.boxId === 'string' && typeof d.reasonAr === 'string'),
          )
          .slice(0, 50)
      : [],
    currentCycle: Math.max(1, clampSafeInt(src.currentCycle ?? 1, 1, 100_000)),
    claimedIdsInCycle: Array.isArray(src.claimedIdsInCycle)
      ? Array.from(new Set(src.claimedIdsInCycle.filter((id) => typeof id === 'string')))
      : [],
    lastOfferedIds: Array.isArray(src.lastOfferedIds)
      ? Array.from(new Set(src.lastOfferedIds.filter((id) => typeof id === 'string')))
      : [],
    settings: {
      soundEnabled: Boolean(src.settings?.soundEnabled),
      vibrationEnabled: src.settings?.vibrationEnabled !== false,
      reminderEnabled: Boolean(src.settings?.reminderEnabled),
      reminderTime: typeof src.settings?.reminderTime === 'string' && /^\d{1,2}:\d{2}$/.test(src.settings.reminderTime) ? src.settings.reminderTime : '20:30',
      skipBoxAnimation: Boolean(src.settings?.skipBoxAnimation),
      tasbihVisualMode:
        src.settings?.tasbihVisualMode === 'royal-3d-beads' ||
        src.settings?.tasbihVisualMode === 'royal-watch' ||
        src.settings?.tasbihVisualMode === 'royal-circular'
          ? src.settings.tasbihVisualMode
          : 'royal-circular',
      reduceMotion: Boolean(src.settings?.reduceMotion),
      counterSize:
        src.settings?.counterSize === 'compact' ||
        src.settings?.counterSize === 'large' ||
        src.settings?.counterSize === 'standard'
          ? src.settings.counterSize
          : 'standard',
      goldGlowLevel:
        src.settings?.goldGlowLevel === 'subtle' ||
        src.settings?.goldGlowLevel === 'radiant' ||
        src.settings?.goldGlowLevel === 'balanced'
          ? src.settings.goldGlowLevel
          : 'balanced',
      themeId,
      unlockedThemeIds: Array.from(unlockedThemes),
      unlockedTitlesAr: unlockedTitles,
      activeTitleAr,
      equipped: {
        ...DEFAULT_VAULT_EQUIPPED,
        ...(src.settings?.equipped && typeof src.settings.equipped === 'object' ? src.settings.equipped : {}),
        theme: themeId,
        title: activeTitleAr,
      },
      unlockedCollectibles: {
        theme: Array.from(unlockedThemes),
        counter_shape: Array.from(new Set(['classic-orb', ...(src.settings?.unlockedCollectibles?.counter_shape ?? [])])),
        counter_frame: Array.from(new Set(['simple-ring', ...(src.settings?.unlockedCollectibles?.counter_frame ?? [])])),
        tap_effect: Array.from(new Set(['soft-pulse', ...(src.settings?.unlockedCollectibles?.tap_effect ?? [])])),
        cabinet_cover: Array.from(new Set(['classic-vault', ...(src.settings?.unlockedCollectibles?.cabinet_cover ?? [])])),
        milestone_style: Array.from(new Set(['classic-cards', ...(src.settings?.unlockedCollectibles?.milestone_style ?? [])])),
        profile_frame: Array.from(new Set(['plain-frame', ...(src.settings?.unlockedCollectibles?.profile_frame ?? [])])),
        journey_bg: Array.from(new Set(['plain', ...(src.settings?.unlockedCollectibles?.journey_bg ?? [])])),
        card_style: Array.from(new Set(['royal-obsidian', ...(src.settings?.unlockedCollectibles?.card_style ?? [])])),
        title: unlockedTitles,
      },
    },
    clientUpdatedAtMs: clampSafeInt(src.clientUpdatedAtMs ?? now.getTime()),
  };

  return normalizeStateForDate(merged, now);
}

export function loadLocalTasbihState(userId: string | null | undefined, now: Date = new Date()): DhikrTasbihState {
  if (typeof localStorage === 'undefined') return createDefaultTasbihState(now);
  try {
    const raw = localStorage.getItem(getTasbihStorageKey(userId));
    if (!raw) return createDefaultTasbihState(now);
    return sanitizeTasbihState(JSON.parse(raw), now);
  } catch {
    return createDefaultTasbihState(now);
  }
}

export function saveLocalTasbihState(state: DhikrTasbihState, userId: string | null | undefined): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(getTasbihStorageKey(userId), JSON.stringify(state));
  } catch {
    // Storage quota or private mode; keep in-memory state responsive
  }
}

export function getAllTasbihPhrases(state: DhikrTasbihState): TasbihPhraseItem[] {
  return [...DEFAULT_TASBIH_PHRASES, ...state.customPhrases];
}

export function getOrderedTasbihPhrases(state: DhikrTasbihState): TasbihPhraseItem[] {
  const all = getAllTasbihPhrases(state);
  const byId = new Map(all.map((p) => [p.id, p]));
  const ordered: TasbihPhraseItem[] = [];
  const seen = new Set<string>();

  for (const id of state.orderedIds) {
    const item = byId.get(id);
    if (item && !seen.has(id)) {
      ordered.push(item);
      seen.add(id);
    }
  }
  for (const item of all) {
    if (!seen.has(item.id)) ordered.push(item);
  }
  return ordered;
}

export function getFavoriteTasbihPhrases(state: DhikrTasbihState): TasbihPhraseItem[] {
  const favSet = new Set(state.favoriteIds);
  return getOrderedTasbihPhrases(state).filter((p) => favSet.has(p.id));
}

export function addCustomTasbihPhrase(
  state: DhikrTasbihState,
  input: { textAr: string; shortLabelAr?: string; noteAr?: string; personalDefaultTarget?: number },
  now: Date = new Date(),
): { state: DhikrTasbihState; created: TasbihPhraseItem | null; errorAr?: string } {
  const cleanText = input.textAr.trim().replace(/\s+/g, ' ');
  if (cleanText.length < 2) {
    return { state, created: null, errorAr: 'يرجى كتابة نص ذكر واضح (حرفان على الأقل).' };
  }
  if (cleanText.length > 220) {
    return { state, created: null, errorAr: 'الحد الأقصى للذكر المخصص هو 220 حرفًا.' };
  }
  const id = `custom_${now.getTime().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const item: TasbihPhraseItem = {
    id,
    textAr: cleanText,
    shortLabelAr: (input.shortLabelAr?.trim() || cleanText).slice(0, 40),
    categoryLabelAr: 'ذكر شخصي مخصص',
    isCustom: true,
    noteAr: input.noteAr?.trim().slice(0, 180) || 'عبارة شخصية أضفتها بنفسك للمتابعة (ليست من القائمة الموثقة المسبقة).',
    personalDefaultTarget: input.personalDefaultTarget ? clampSafeInt(input.personalDefaultTarget, 1, 100_000) : undefined,
    createdAtIso: now.toISOString(),
  };
  return {
    created: item,
    state: {
      ...state,
      customPhrases: [...state.customPhrases, item],
      orderedIds: [...state.orderedIds, id],
      selectedPhraseId: id,
      clientUpdatedAtMs: now.getTime(),
    },
  };
}

export function updateCustomTasbihPhrase(
  state: DhikrTasbihState,
  phraseId: string,
  patch: { textAr?: string; shortLabelAr?: string; noteAr?: string },
  now: Date = new Date(),
): DhikrTasbihState {
  if (!phraseId.startsWith('custom_')) return state;
  const customPhrases = state.customPhrases.map((p) => {
    if (p.id !== phraseId) return p;
    const nextText = typeof patch.textAr === 'string' && patch.textAr.trim().length >= 2
      ? patch.textAr.trim().slice(0, 220)
      : p.textAr;
    return {
      ...p,
      textAr: nextText,
      shortLabelAr: typeof patch.shortLabelAr === 'string' && patch.shortLabelAr.trim()
        ? patch.shortLabelAr.trim().slice(0, 40)
        : p.shortLabelAr,
      noteAr: typeof patch.noteAr === 'string' ? patch.noteAr.trim().slice(0, 180) : p.noteAr,
    };
  });
  return { ...state, customPhrases, clientUpdatedAtMs: now.getTime() };
}

export function deleteCustomTasbihPhrase(
  state: DhikrTasbihState,
  phraseId: string,
  now: Date = new Date(),
): DhikrTasbihState {
  // Never allow deleting any built-in phrase
  if (!phraseId.startsWith('custom_')) return state;
  const customPhrases = state.customPhrases.filter((p) => p.id !== phraseId);
  const favoriteIds = state.favoriteIds.filter((id) => id !== phraseId);
  const orderedIds = state.orderedIds.filter((id) => id !== phraseId);
  const selectedPhraseId = state.selectedPhraseId === phraseId ? DEFAULT_TASBIH_PHRASES[0].id : state.selectedPhraseId;
  return {
    ...state,
    customPhrases,
    favoriteIds,
    orderedIds,
    selectedPhraseId,
    clientUpdatedAtMs: now.getTime(),
  };
}

export function toggleTasbihFavorite(
  state: DhikrTasbihState,
  phraseId: string,
  now: Date = new Date(),
): DhikrTasbihState {
  const exists = state.favoriteIds.includes(phraseId);
  const favoriteIds = exists
    ? state.favoriteIds.filter((id) => id !== phraseId)
    : [...state.favoriteIds, phraseId];
  return { ...state, favoriteIds, clientUpdatedAtMs: now.getTime() };
}

export function moveTasbihItem(
  state: DhikrTasbihState,
  phraseId: string,
  direction: 'up' | 'down',
  now: Date = new Date(),
): DhikrTasbihState {
  const current = getOrderedTasbihPhrases(state).map((p) => p.id);
  const idx = current.indexOf(phraseId);
  if (idx === -1) return state;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= current.length) return state;
  const next = [...current];
  [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
  return { ...state, orderedIds: next, clientUpdatedAtMs: now.getTime() };
}

/**
 * Generates adaptive milestones extending smoothly beyond the preset list.
 * E.g. [20, 50, 100] -> next adaptive steps: 200, 300, 500, 750, 1000, 1500, 2000...
 */
export function getAdaptiveMilestones(config: DhikrGoalConfig, currentTotal: number): number[] {
  const set = new Set<number>(clampMilestoneList(config.milestones));
  const maxPreset = Math.max(...set);
  const stepBase =
    config.presetId === 'beginner'
      ? 100
      : config.presetId === 'intermediate'
        ? 250
        : config.presetId === 'advanced'
          ? 500
          : Math.max(50, Math.round(maxPreset / 2));

  let candidate = maxPreset + stepBase;
  const upperLimit = Math.max(currentTotal + stepBase * 4, maxPreset + stepBase * 5);
  let guard = 0;
  while (candidate <= upperLimit && guard < 120) {
    set.add(candidate);
    if (candidate >= 2000 && stepBase < 500) {
      candidate += 500;
    } else if (candidate >= 5000) {
      candidate += 1000;
    } else {
      candidate += stepBase;
    }
    guard += 1;
  }
  return Array.from(set).sort((a, b) => a - b);
}

export function getNextMilestone(state: DhikrTasbihState): {
  target: number;
  previous: number;
  remaining: number;
  percent: number;
} {
  const milestones = getAdaptiveMilestones(state.goalConfig, state.totalLifetime);
  let previous = 0;
  let target = milestones[0] ?? 50;
  for (const m of milestones) {
    if (state.totalLifetime < m) {
      target = m;
      break;
    }
    previous = m;
    target = m + 100;
  }
  const span = Math.max(1, target - previous);
  const doneInSpan = Math.max(0, state.totalLifetime - previous);
  return {
    target,
    previous,
    remaining: Math.max(0, target - state.totalLifetime),
    percent: Math.min(100, Math.round((doneInSpan / span) * 100)),
  };
}

function getDateRangeSum(dailyTotals: Record<string, number>, daysBack: number, now: Date): number {
  let total = 0;
  for (let i = 0; i < daysBack; i += 1) {
    const dt = new Date(now);
    dt.setDate(now.getDate() - i);
    total += dailyTotals[getTasbihDateKey(dt)] ?? 0;
  }
  return total;
}

export function getPeriodProgressForChallenge(
  state: DhikrTasbihState,
  period: DhikrChallengePeriod,
  now: Date = new Date(),
): number {
  if (period === 'day') return state.todayTotal;
  if (period === 'week') return getDateRangeSum(state.dailyTotals, 7, now);
  return getDateRangeSum(state.dailyTotals, 30, now);
}

/**
 * Primary counter increment action (+1).
 * Auto-detects milestone crossings and queues closed golden gift boxes.
 */
export function tapTasbihCounter(
  state: DhikrTasbihState,
  phraseId: string,
  now: Date = new Date(),
): {
  state: DhikrTasbihState;
  unlockedMilestones: number[];
  completedChallenges: DhikrPersonalChallenge[];
} {
  const normalized = normalizeStateForDate(state, now);
  const allPhrases = getAllTasbihPhrases(normalized);
  const phrase = allPhrases.find((p) => p.id === phraseId) ?? DEFAULT_TASBIH_PHRASES[0];
  const dateKey = normalized.activeDateKey;

  const prevTodayItem = normalized.todayCounts[phrase.id] ?? 0;
  const prevLifetimeItem = normalized.lifetimeCounts[phrase.id] ?? 0;
  const prevTodayTotal = normalized.todayTotal;
  const prevLifetimeTotal = normalized.totalLifetime;
  const prevDailyDateTotal = normalized.dailyTotals[dateKey] ?? 0;

  const nextTodayItem = Math.min(MAX_SAFE_COUNTER, prevTodayItem + 1);
  const nextLifetimeItem = Math.min(MAX_SAFE_COUNTER, prevLifetimeItem + 1);
  const nextTodayTotal = Math.min(MAX_SAFE_COUNTER, prevTodayTotal + 1);
  const nextLifetimeTotal = Math.min(MAX_SAFE_COUNTER, prevLifetimeTotal + 1);
  const nextDailyDateTotal = Math.min(MAX_SAFE_COUNTER, prevDailyDateTotal + 1);

  const historyEntryId = `h_${now.getTime().toString(36)}_${nextLifetimeTotal.toString(36)}`;
  const entry: TasbihHistoryEntry = {
    id: historyEntryId,
    phraseId: phrase.id,
    phraseTextAr: phrase.textAr,
    timestampIso: now.toISOString(),
    dateKey,
    delta: 1,
    resultingTodayTotal: nextTodayTotal,
  };

  const undoFrame: TasbihUndoFrame = {
    phraseId: phrase.id,
    dateKey,
    historyEntryId,
    previousTodayItemCount: prevTodayItem,
    previousLifetimeItemCount: prevLifetimeItem,
    previousTodayTotal: prevTodayTotal,
    previousLifetimeTotal: prevLifetimeTotal,
    previousDailyDateTotal: prevDailyDateTotal,
  };

  const dailyTotals = { ...normalized.dailyTotals, [dateKey]: nextDailyDateTotal };

  // Milestone detection (only when goals are active)
  const unlockedMilestones: number[] = [];
  let achievedMilestones = normalized.achievedMilestones;
  let pendingBoxes = normalized.pendingBoxes;

  if (normalized.goalConfig.enabled) {
    const milestones = getAdaptiveMilestones(normalized.goalConfig, nextLifetimeTotal);
    const achievedSet = new Set(achievedMilestones);
    for (const m of milestones) {
      if (nextLifetimeTotal >= m && !achievedSet.has(m)) {
        unlockedMilestones.push(m);
        achievedSet.add(m);
        pendingBoxes = [
          ...pendingBoxes,
          {
            id: `box_${m}_${now.getTime().toString(36)}`,
            milestoneCount: m,
            unlockedAtIso: now.toISOString(),
            status: 'closed',
            offeredGiftIds: [],
          },
        ];
      }
    }
    if (unlockedMilestones.length > 0) {
      achievedMilestones = Array.from(achievedSet).sort((a, b) => a - b);
    }
  }

  // Optional personal challenges (never penalize missed days)
  const completedChallenges: DhikrPersonalChallenge[] = [];
  const nextTempState: DhikrTasbihState = {
    ...normalized,
    todayTotal: nextTodayTotal,
    dailyTotals,
  };
  const challenges = normalized.challenges.map((ch) => {
    if (!ch.active || ch.completedAtIso) return ch;
    const progress = getPeriodProgressForChallenge(nextTempState, ch.period, now);
    if (progress >= ch.targetCount) {
      const done = { ...ch, completedAtIso: now.toISOString() };
      completedChallenges.push(done);
      return done;
    }
    return ch;
  });

  const nextState: DhikrTasbihState = {
    ...normalized,
    selectedPhraseId: phrase.id,
    todayCounts: { ...normalized.todayCounts, [phrase.id]: nextTodayItem },
    lifetimeCounts: { ...normalized.lifetimeCounts, [phrase.id]: nextLifetimeItem },
    todayTotal: nextTodayTotal,
    totalLifetime: nextLifetimeTotal,
    dailyTotals,
    history: [entry, ...normalized.history].slice(0, 500),
    undoStack: [...normalized.undoStack, undoFrame].slice(-40),
    achievedMilestones,
    challenges,
    pendingBoxes: pendingBoxes.slice(-30),
    clientUpdatedAtMs: now.getTime(),
  };

  return { state: nextState, unlockedMilestones, completedChallenges };
}

/**
 * Safely undoes the most recent tap without ever producing negative values
 * and without touching already-claimed gifts in the cabinet.
 */
export function undoLastTasbihTap(
  state: DhikrTasbihState,
  now: Date = new Date(),
): { state: DhikrTasbihState; undone: boolean } {
  if (state.undoStack.length === 0) return { state, undone: false };
  const frame = state.undoStack[state.undoStack.length - 1];
  const undoStack = state.undoStack.slice(0, -1);
  const history = state.history.filter((h) => h.id !== frame.historyEntryId);

  return {
    undone: true,
    state: {
      ...state,
      todayCounts: {
        ...state.todayCounts,
        [frame.phraseId]: Math.max(0, frame.previousTodayItemCount),
      },
      lifetimeCounts: {
        ...state.lifetimeCounts,
        [frame.phraseId]: Math.max(0, frame.previousLifetimeItemCount),
      },
      todayTotal: Math.max(0, frame.previousTodayTotal),
      totalLifetime: Math.max(0, frame.previousLifetimeTotal),
      dailyTotals: {
        ...state.dailyTotals,
        [frame.dateKey]: Math.max(0, frame.previousDailyDateTotal),
      },
      history,
      undoStack,
      clientUpdatedAtMs: now.getTime(),
    },
  };
}

export function resetTasbihItem(
  state: DhikrTasbihState,
  phraseId: string,
  options: { includeLifetime?: boolean } = {},
  now: Date = new Date(),
): DhikrTasbihState {
  const prevToday = state.todayCounts[phraseId] ?? 0;
  const nextTodayCounts = { ...state.todayCounts, [phraseId]: 0 };
  const nextTodayTotal = Math.max(0, state.todayTotal - prevToday);
  const nextLifetimeCounts = options.includeLifetime
    ? { ...state.lifetimeCounts, [phraseId]: 0 }
    : state.lifetimeCounts;
  const prevLifetime = options.includeLifetime ? state.lifetimeCounts[phraseId] ?? 0 : 0;
  const nextTotalLifetime = Math.max(0, state.totalLifetime - prevLifetime);

  return {
    ...state,
    todayCounts: nextTodayCounts,
    todayTotal: nextTodayTotal,
    lifetimeCounts: nextLifetimeCounts,
    totalLifetime: nextTotalLifetime,
    dailyTotals: {
      ...state.dailyTotals,
      [state.activeDateKey]: nextTodayTotal,
    },
    undoStack: state.undoStack.filter((f) => f.phraseId !== phraseId),
    clientUpdatedAtMs: now.getTime(),
  };
}

export function resetTodayTasbihCounters(
  state: DhikrTasbihState,
  now: Date = new Date(),
): DhikrTasbihState {
  return {
    ...state,
    todayCounts: {},
    todayTotal: 0,
    dailyTotals: {
      ...state.dailyTotals,
      [state.activeDateKey]: 0,
    },
    undoStack: [],
    clientUpdatedAtMs: now.getTime(),
  };
}

/**
 * Resets ONLY tasbih counters/history (preserves custom phrases, settings, and optionally cabinet).
 * Never touches Quran data, verified Adhkar, or other user records.
 */
export function resetAllTasbihProgress(
  state: DhikrTasbihState,
  options: { preserveCabinet?: boolean } = { preserveCabinet: true },
  now: Date = new Date(),
): DhikrTasbihState {
  const fresh = createDefaultTasbihState(now);
  return {
    ...fresh,
    customPhrases: state.customPhrases,
    favoriteIds: state.favoriteIds,
    orderedIds: state.orderedIds,
    selectedPhraseId: state.selectedPhraseId,
    goalConfig: state.goalConfig,
    settings: state.settings,
    cabinet: options.preserveCabinet !== false ? state.cabinet : [],
    mysteryBoxHistory: options.preserveCabinet !== false ? (state.mysteryBoxHistory ?? []) : [],
    mysteryBoxDuplicateAttempts: options.preserveCabinet !== false ? (state.mysteryBoxDuplicateAttempts ?? []) : [],
    currentCycle: options.preserveCabinet !== false ? state.currentCycle : 1,
    claimedIdsInCycle: options.preserveCabinet !== false ? state.claimedIdsInCycle : [],
    clientUpdatedAtMs: now.getTime(),
  };
}

export function clearTasbihHistory(state: DhikrTasbihState, now: Date = new Date()): DhikrTasbihState {
  return { ...state, history: [], clientUpdatedAtMs: now.getTime() };
}

export function setGoalPreset(
  state: DhikrTasbihState,
  presetId: DhikrGoalPresetId,
  now: Date = new Date(),
): DhikrTasbihState {
  const preset = GOAL_PRESETS.find((p) => p.id === presetId) ?? GOAL_PRESETS[0];
  return {
    ...state,
    goalConfig: {
      ...state.goalConfig,
      presetId: preset.id,
      dailyGoal: preset.dailyGoal,
      milestones: [...preset.milestones],
    },
    clientUpdatedAtMs: now.getTime(),
  };
}

export function setCustomGoalConfig(
  state: DhikrTasbihState,
  dailyGoal: number,
  milestones: number[],
  now: Date = new Date(),
): DhikrTasbihState {
  return {
    ...state,
    goalConfig: {
      ...state.goalConfig,
      presetId: 'custom',
      dailyGoal: clampSafeInt(dailyGoal, 1, 1_000_000),
      milestones: clampMilestoneList(milestones),
    },
    clientUpdatedAtMs: now.getTime(),
  };
}

export function toggleGoalsEnabled(
  state: DhikrTasbihState,
  enabled: boolean,
  now: Date = new Date(),
): DhikrTasbihState {
  return {
    ...state,
    goalConfig: { ...state.goalConfig, enabled },
    clientUpdatedAtMs: now.getTime(),
  };
}

export function upsertPersonalChallenge(
  state: DhikrTasbihState,
  input: { period: DhikrChallengePeriod; titleAr: string; targetCount: number },
  now: Date = new Date(),
): DhikrTasbihState {
  const cleanTitle = input.titleAr.trim().slice(0, 80) || 'تحدٍ شخصي هادئ';
  const targetCount = clampSafeInt(input.targetCount, 10, 1_000_000);
  const existingIdx = state.challenges.findIndex((c) => c.period === input.period && !c.completedAtIso);
  const challenge: DhikrPersonalChallenge = {
    id: `ch_${input.period}_${now.getTime().toString(36)}`,
    period: input.period,
    titleAr: cleanTitle,
    targetCount,
    startDateKey: getTasbihDateKey(now),
    active: true,
  };
  const next =
    existingIdx >= 0
      ? state.challenges.map((c, idx) => (idx === existingIdx ? challenge : c))
      : [challenge, ...state.challenges].slice(0, 12);
  return { ...state, challenges: next, clientUpdatedAtMs: now.getTime() };
}

export function removePersonalChallenge(
  state: DhikrTasbihState,
  challengeId: string,
  now: Date = new Date(),
): DhikrTasbihState {
  return {
    ...state,
    challenges: state.challenges.filter((c) => c.id !== challengeId),
    clientUpdatedAtMs: now.getTime(),
  };
}

export function mergeGiftCatalogs(
  remoteItems: DhikrGiftCatalogItem[],
  hiddenBuiltInIds: string[] = [],
): DhikrGiftCatalogItem[] {
  const map = new Map<string, DhikrGiftCatalogItem>();
  const hiddenSet = new Set(hiddenBuiltInIds);
  for (const item of DEFAULT_DHIKR_GIFTS_CATALOG) {
    map.set(item.id, { ...item, active: !hiddenSet.has(item.id) });
  }
  for (const remote of remoteItems) {
    if (!remote.id || !isSafeGiftUrl(remote.actionUrl)) continue;
    map.set(remote.id, { ...remote });
  }
  return Array.from(map.values());
}

/**
 * Non-repeating gift choice selector:
 * 1. Uses only active gifts NOT claimed in `state.currentCycle`.
 * 2. Prefers gifts NOT in `state.lastOfferedIds` when enough remain.
 * 3. Diversifies across the 4 categories before picking extras.
 * 4. Honestly reports `cycleCompleted: true` when the cycle is exhausted.
 */
export function isGiftPublishedAndActive(gift: DhikrGiftCatalogItem): boolean {
  if (!gift.active) return false;
  if (gift.status && gift.status !== 'published') return false;
  return isSafeGiftUrl(gift.actionUrl);
}

export function isGiftPreviouslyOwned(state: DhikrTasbihState, giftId: string): boolean {
  return state.cabinet.some((c) => c.giftId === giftId);
}

export function getGiftChoicesForBox(
  state: DhikrTasbihState,
  catalog: DhikrGiftCatalogItem[],
  maxChoices = 4,
): {
  choices: DhikrGiftCatalogItem[];
  cycleCompleted: boolean;
  remainingInCycle: number;
  totalActive: number;
} {
  const activeCatalog = catalog.filter(isGiftPublishedAndActive);
  const claimedSet = new Set(state.claimedIdsInCycle);
  const available = activeCatalog.filter((g) => !claimedSet.has(g.id));

  if (available.length === 0) {
    return {
      choices: [],
      cycleCompleted: activeCatalog.length > 0,
      remainingInCycle: 0,
      totalActive: activeCatalog.length,
    };
  }

  const lastSet = new Set(state.lastOfferedIds);
  const freshPool = available.filter((g) => !lastSet.has(g.id));
  const candidatePool = freshPool.length >= Math.min(maxChoices, available.length) ? freshPool : available;

  // Deterministic rotation seed based on cycle & cabinet length to prevent stale exact repeats
  const seed = state.currentCycle * 7 + state.cabinet.length * 13 + state.pendingBoxes.length * 3;
  const rotate = <T,>(arr: T[]): T[] => {
    if (arr.length <= 1) return arr;
    const offset = seed % arr.length;
    return [...arr.slice(offset), ...arr.slice(0, offset)];
  };

  const typeOrder: DhikrGiftType[] = ['visual', 'knowledge', 'motivational', 'media'];
  const picked: DhikrGiftCatalogItem[] = [];
  const pickedIds = new Set<string>();

  for (const type of rotate(typeOrder)) {
    if (picked.length >= maxChoices) break;
    const byType = rotate(candidatePool.filter((g) => g.type === type && !pickedIds.has(g.id)));
    if (byType.length > 0) {
      picked.push(byType[0]);
      pickedIds.add(byType[0].id);
    }
  }

  for (const item of rotate(candidatePool)) {
    if (picked.length >= maxChoices) break;
    if (!pickedIds.has(item.id)) {
      picked.push(item);
      pickedIds.add(item.id);
    }
  }

  // If fresh pool was slightly short, top up from remaining available gifts
  if (picked.length < maxChoices && picked.length < available.length) {
    for (const item of rotate(available)) {
      if (picked.length >= maxChoices) break;
      if (!pickedIds.has(item.id)) {
        picked.push(item);
        pickedIds.add(item.id);
      }
    }
  }

  return {
    choices: picked,
    cycleCompleted: false,
    remainingInCycle: available.length,
    totalActive: activeCatalog.length,
  };
}

export function openPendingGiftBox(
  state: DhikrTasbihState,
  boxId: string,
  catalog: DhikrGiftCatalogItem[],
  now: Date = new Date(),
): {
  state: DhikrTasbihState;
  choices: DhikrGiftCatalogItem[];
  cycleCompleted: boolean;
} {
  const target = state.pendingBoxes.find((b) => b.id === boxId);
  if (!target) {
    return { state, choices: [], cycleCompleted: false };
  }

  // Preserve previously generated valid choices if box was already opened in the same cycle
  if (target.status === 'opened' && target.cycleAtOpen === state.currentCycle && target.offeredGiftIds.length > 0) {
    const claimedSet = new Set(state.claimedIdsInCycle);
    const catalogMap = new Map(catalog.filter((g) => g.active).map((g) => [g.id, g]));
    const stillValid = target.offeredGiftIds
      .filter((id) => !claimedSet.has(id) && catalogMap.has(id))
      .map((id) => catalogMap.get(id)!);
    if (stillValid.length > 0) {
      return { state, choices: stillValid, cycleCompleted: false };
    }
  }

  const selection = getGiftChoicesForBox(state, catalog, 4);
  const offeredGiftIds = selection.choices.map((g) => g.id);

  const pendingBoxes = state.pendingBoxes.map((b) =>
    b.id === boxId
      ? {
          ...b,
          status: 'opened' as const,
          offeredGiftIds,
          cycleAtOpen: state.currentCycle,
        }
      : b,
  );

  return {
    state: {
      ...state,
      pendingBoxes,
      lastOfferedIds: offeredGiftIds.length > 0 ? offeredGiftIds : state.lastOfferedIds,
      clientUpdatedAtMs: now.getTime(),
    },
    choices: selection.choices,
    cycleCompleted: selection.cycleCompleted,
  };
}

export function claimGiftForBox(
  state: DhikrTasbihState,
  boxId: string,
  giftId: string,
  catalog: DhikrGiftCatalogItem[],
  now: Date = new Date(),
): { state: DhikrTasbihState; claimed: ClaimedDhikrGift | null; errorAr?: string } {
  const box = state.pendingBoxes.find((b) => b.id === boxId);
  if (!box) return { state, claimed: null, errorAr: 'صندوق الهدية غير موجود أو تم فتحه مسبقًا.' };
  const gift = catalog.find((g) => g.id === giftId && isGiftPublishedAndActive(g));
  if (!gift) return { state, claimed: null, errorAr: 'هذه الهدية غير متاحة حاليًا.' };
  if (state.claimedIdsInCycle.includes(gift.id)) {
    return { state, claimed: null, errorAr: 'تم استلام هذه الهدية في الدورة الحالية بالفعل. اختر هدية أخرى.' };
  }
  if (!isSafeGiftUrl(gift.actionUrl)) {
    return { state, claimed: null, errorAr: 'رابط الهدية غير آمن ولا يمكن اعتماده.' };
  }

  const wasPreviouslyOwned = isGiftPreviouslyOwned(state, gift.id);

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
    claimedAtIso: now.toISOString(),
    usedCount: 0,
    wasPreviouslyOwned,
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

  return {
    claimed,
    state: {
      ...state,
      pendingBoxes: state.pendingBoxes.filter((b) => b.id !== boxId),
      cabinet: [claimed, ...state.cabinet],
      claimedIdsInCycle: [...state.claimedIdsInCycle, gift.id],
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

/**
 * Starts a brand-new reward cycle while preserving 100% of prior cabinet history.
 */
export function startNewGiftCycle(
  state: DhikrTasbihState,
  now: Date = new Date(),
): DhikrTasbihState {
  return {
    ...state,
    currentCycle: state.currentCycle + 1,
    claimedIdsInCycle: [],
    lastOfferedIds: [],
    pendingBoxes: state.pendingBoxes.map((b) => ({
      ...b,
      offeredGiftIds: [],
      cycleAtOpen: undefined,
    })),
    clientUpdatedAtMs: now.getTime(),
  };
}

export function applyUnlockedTheme(
  state: DhikrTasbihState,
  themeId: DhikrThemeId,
  now: Date = new Date(),
): DhikrTasbihState {
  if (!state.settings.unlockedThemeIds.includes(themeId)) return state;
  return {
    ...state,
    settings: {
      ...state.settings,
      themeId,
      equipped: { ...(state.settings.equipped ?? DEFAULT_VAULT_EQUIPPED), theme: themeId },
    },
    clientUpdatedAtMs: now.getTime(),
  };
}

export function applyUnlockedTitle(
  state: DhikrTasbihState,
  titleAr: string,
  now: Date = new Date(),
): DhikrTasbihState {
  if (titleAr && !state.settings.unlockedTitlesAr.includes(titleAr)) return state;
  return {
    ...state,
    settings: {
      ...state.settings,
      activeTitleAr: titleAr,
      equipped: { ...(state.settings.equipped ?? DEFAULT_VAULT_EQUIPPED), title: titleAr },
    },
    clientUpdatedAtMs: now.getTime(),
  };
}

export function equipVaultCollectible(
  state: DhikrTasbihState,
  slot: VaultEquipSlot,
  value: string,
  now: Date = new Date(),
): DhikrTasbihState {
  if (slot === 'theme' && value in DHIKR_THEMES) {
    return applyUnlockedTheme(state, value as DhikrThemeId, now);
  }
  if (slot === 'title') {
    return applyUnlockedTitle(state, value, now);
  }
  const unlocked = state.settings.unlockedCollectibles?.[slot] ?? [];
  const defaultVal = DEFAULT_VAULT_EQUIPPED[slot];
  if (value !== defaultVal && !unlocked.includes(value)) return state;

  const equipped = { ...(state.settings.equipped ?? DEFAULT_VAULT_EQUIPPED), [slot]: value };
  const cabinet = state.cabinet.map((c) =>
    c.equipSlot === slot && c.equipValue === value
      ? { ...c, usedCount: (c.usedCount ?? 0) + 1, lastUsedAtIso: now.toISOString() }
      : c,
  );
  return {
    ...state,
    cabinet,
    settings: { ...state.settings, equipped },
    clientUpdatedAtMs: now.getTime(),
  };
}

export function unequipVaultCollectible(
  state: DhikrTasbihState,
  slot: VaultEquipSlot,
  now: Date = new Date(),
): DhikrTasbihState {
  const defaultVal = DEFAULT_VAULT_EQUIPPED[slot];
  if (slot === 'theme') {
    return {
      ...state,
      settings: {
        ...state.settings,
        themeId: 'royal-gold',
        equipped: { ...(state.settings.equipped ?? DEFAULT_VAULT_EQUIPPED), theme: 'royal-gold' },
      },
      clientUpdatedAtMs: now.getTime(),
    };
  }
  if (slot === 'title') {
    return applyUnlockedTitle(state, '', now);
  }
  return {
    ...state,
    settings: {
      ...state.settings,
      equipped: { ...(state.settings.equipped ?? DEFAULT_VAULT_EQUIPPED), [slot]: defaultVal },
    },
    clientUpdatedAtMs: now.getTime(),
  };
}

export function resetVaultVisualsToDefault(
  state: DhikrTasbihState,
  now: Date = new Date(),
): DhikrTasbihState {
  return {
    ...state,
    settings: {
      ...state.settings,
      themeId: 'royal-gold',
      activeTitleAr: '',
      equipped: { ...DEFAULT_VAULT_EQUIPPED },
    },
    clientUpdatedAtMs: now.getTime(),
  };
}

export function markCabinetGiftUsed(
  state: DhikrTasbihState,
  claimId: string,
  now: Date = new Date(),
): DhikrTasbihState {
  return {
    ...state,
    cabinet: state.cabinet.map((item) =>
      item.claimId === claimId
        ? { ...item, usedCount: (item.usedCount ?? 0) + 1, lastUsedAtIso: now.toISOString() }
        : item,
    ),
    clientUpdatedAtMs: now.getTime(),
  };
}

export function saveGiftCustomization(
  state: DhikrTasbihState,
  claimId: string,
  snapshot: GiftCustomSnapshot,
  now: Date = new Date(),
): DhikrTasbihState {
  const unlockedCardStyles = state.settings.unlockedCollectibles?.card_style ?? [];
  const requestedPalette = snapshot.paletteId || 'royal-gold';
  const safePaletteId = isCardPaletteUnlocked(unlockedCardStyles, requestedPalette)
    ? requestedPalette
    : 'royal-gold';
  const cleanSnapshot: GiftCustomSnapshot = {
    includeName: Boolean(snapshot.includeName),
    customName: snapshot.customName.trim().slice(0, 42),
    paletteId: safePaletteId,
    customAccentHex:
      snapshot.customAccentHex && /^#[0-9a-fA-F]{6}$/.test(snapshot.customAccentHex)
        ? snapshot.customAccentHex
        : undefined,
  };
  return {
    ...state,
    cabinet: state.cabinet.map((item) =>
      item.claimId === claimId
        ? {
            ...item,
            customSnapshot: cleanSnapshot,
            usedCount: (item.usedCount ?? 0) + 1,
            lastUsedAtIso: now.toISOString(),
          }
        : item,
    ),
    clientUpdatedAtMs: now.getTime(),
  };
}

export function isClaimedGiftCurrentlyEquipped(
  state: DhikrTasbihState,
  item: ClaimedDhikrGift,
): boolean {
  if (!item.equipSlot || !item.equipValue) return false;
  const equipped = state.settings.equipped ?? DEFAULT_VAULT_EQUIPPED;
  if (item.equipSlot === 'theme') return state.settings.themeId === item.equipValue;
  if (item.equipSlot === 'title') return state.settings.activeTitleAr === item.equipValue;
  return equipped[item.equipSlot] === item.equipValue;
}

export function searchCabinetGifts(
  state: DhikrTasbihState,
  filters: {
    query?: string;
    type?: 'all' | DhikrGiftType;
    tier?: 'all' | TreasureTier;
    usage?: 'all' | 'unused' | 'equipped' | 'used' | 'previous_cycle';
  },
): ClaimedDhikrGift[] {
  const q = (filters.query ?? '').trim().toLowerCase();
  return state.cabinet.filter((item) => {
    if (filters.type && filters.type !== 'all' && item.type !== filters.type) return false;
    if (filters.tier && filters.tier !== 'all' && (item.tier ?? 'daily') !== filters.tier) return false;
    if (filters.usage === 'unused' && ((item.usedCount ?? 0) > 0 || isClaimedGiftCurrentlyEquipped(state, item))) {
      return false;
    }
    if (filters.usage === 'equipped' && !isClaimedGiftCurrentlyEquipped(state, item)) return false;
    if (filters.usage === 'used' && (item.usedCount ?? 0) === 0 && !isClaimedGiftCurrentlyEquipped(state, item)) {
      return false;
    }
    if (filters.usage === 'previous_cycle' && item.cycleNumber >= state.currentCycle) return false;
    if (q) {
      const hay = `${item.giftTitleAr} ${item.giftDescriptionAr} ${item.categoryAr} ${item.collectionNameAr ?? ''} ${item.sourceLabelAr}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function updateTasbihSettings(
  state: DhikrTasbihState,
  patch: Partial<
    Pick<
      DhikrTasbihSettings,
      | 'soundEnabled'
      | 'vibrationEnabled'
      | 'reminderEnabled'
      | 'reminderTime'
      | 'skipBoxAnimation'
      | 'tasbihVisualMode'
      | 'reduceMotion'
      | 'counterSize'
      | 'goldGlowLevel'
    >
  >,
  now: Date = new Date(),
): DhikrTasbihState {
  return {
    ...state,
    settings: {
      ...state.settings,
      ...patch,
    },
    clientUpdatedAtMs: now.getTime(),
  };
}

/** Prevents simultaneous synthetic touch + mouse events from incrementing twice. */
export function isDuplicateTasbihTapEvent(
  lastTapMs: number,
  nowMs: number,
  minGapMs = 60,
): boolean {
  if (lastTapMs <= 0) return false;
  return nowMs - lastTapMs >= 0 && nowMs - lastTapMs < minGapMs;
}

/** Determines whether the 3D bead simulation should gracefully fall back to the circular mode. */
export function shouldFallbackToCircularTasbih(params: {
  reduceMotionSetting?: boolean;
  osPrefersReducedMotion?: boolean;
  hardwareConcurrency?: number;
  saveData?: boolean;
}): { shouldFallback: boolean; reasonAr: string } {
  if (params.reduceMotionSetting) {
    return { shouldFallback: true, reasonAr: 'تم اختيار تقليل الحركة في الإعدادات.' };
  }
  if (params.osPrefersReducedMotion) {
    return { shouldFallback: true, reasonAr: 'جهازك يفضّل تقليل الحركة، فتم استخدام الشكل الدائري الهادئ تلقائيًا.' };
  }
  if (params.saveData) {
    return { shouldFallback: true, reasonAr: 'وضع توفير البيانات مفعّل على الجهاز.' };
  }
  if (typeof params.hardwareConcurrency === 'number' && params.hardwareConcurrency > 0 && params.hardwareConcurrency <= 2) {
    return { shouldFallback: true, reasonAr: 'تم اختيار الشكل الدائري لضمان أفضل سلاسة وأداء على الجهاز.' };
  }
  return { shouldFallback: false, reasonAr: '' };
}

// ---- Analytics & Stats ----

export function getWeeklyStats(
  state: DhikrTasbihState,
  now: Date = new Date(),
): Array<{ dateKey: string; labelAr: string; count: number; isToday: boolean }> {
  const formatter = new Intl.DateTimeFormat('ar-EG', { weekday: 'short' });
  const days: Array<{ dateKey: string; labelAr: string; count: number; isToday: boolean }> = [];
  const todayKey = getTasbihDateKey(now);
  for (let i = 6; i >= 0; i -= 1) {
    const dt = new Date(now);
    dt.setDate(now.getDate() - i);
    const key = getTasbihDateKey(dt);
    days.push({
      dateKey: key,
      labelAr: formatter.format(dt),
      count: state.dailyTotals[key] ?? 0,
      isToday: key === todayKey,
    });
  }
  return days;
}

export function getMonthlyTotal(state: DhikrTasbihState, now: Date = new Date()): number {
  return getDateRangeSum(state.dailyTotals, 30, now);
}

export function getMostUsedPhrases(
  state: DhikrTasbihState,
  limitCount = 5,
): Array<{ phrase: TasbihPhraseItem; count: number; sharePct: number }> {
  const all = getAllTasbihPhrases(state);
  const rows = all
    .map((phrase) => ({
      phrase,
      count: state.lifetimeCounts[phrase.id] ?? 0,
    }))
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, limitCount);

  const sum = rows.reduce((acc, r) => acc + r.count, 0) || 1;
  return rows.map((r) => ({
    ...r,
    sharePct: Math.round((r.count / sum) * 100),
  }));
}

// ---- Gentle Optional Sound & Vibration ----

let sharedAudioCtx: AudioContext | null = null;

export function playSoftTasbihChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    if (!sharedAudioCtx) sharedAudioCtx = new Ctor();
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    const now = sharedAudioCtx.currentTime;
    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(528, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.08);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  } catch {
    // Web Audio not available or blocked by autoplay policy
  }
}

export function triggerSoftVibration(): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(14);
  } catch {
    // Ignore unsupported devices
  }
}

// ---- Original Generated Luxury SVG Assets (Zero Copyrighted External Media) ----

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function generateGiftWallpaperSvg(
  gift: { titleAr: string; wallpaperStyle?: string; accentHex?: string },
  orientation: 'mobile' | 'desktop' = 'mobile',
): string {
  const w = orientation === 'mobile' ? 1080 : 1920;
  const h = orientation === 'mobile' ? 1920 : 1080;
  const cx = w / 2;
  const cy = orientation === 'mobile' ? h * 0.44 : h * 0.48;
  const accent = gift.accentHex && /^#[0-9a-fA-F]{6}$/.test(gift.accentHex) ? gift.accentHex : '#D4AF37';

  let bgStart = '#09090B';
  let bgEnd = '#15120D';
  if (gift.wallpaperStyle === 'emerald-star') {
    bgStart = '#051410';
    bgEnd = '#0C2A22';
  } else if (gift.wallpaperStyle === 'dawn-geometry') {
    bgStart = '#17120D';
    bgEnd = '#2B2114';
  } else if (gift.wallpaperStyle === 'sapphire-rings') {
    bgStart = '#06111F';
    bgEnd = '#0F2540';
  }

  const r1 = orientation === 'mobile' ? 320 : 280;
  const r2 = orientation === 'mobile' ? 230 : 200;
  const title = escapeXml(gift.titleAr.slice(0, 42));

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" direction="rtl">
  <defs>
    <radialGradient id="bg" cx="50%" cy="42%" r="75%">
      <stop offset="0%" stop-color="${bgEnd}" />
      <stop offset="100%" stop-color="${bgStart}" />
    </radialGradient>
    <linearGradient id="gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#F6E6B4" />
      <stop offset="50%" stop-color="${accent}" />
      <stop offset="100%" stop-color="#9A7221" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)" />
  <rect x="48" y="48" width="${w - 96}" height="${h - 96}" rx="36" fill="none" stroke="url(#gold)" stroke-opacity="0.28" stroke-width="2" />
  <g transform="translate(${cx}, ${cy})" fill="none" stroke="url(#gold)">
    <circle r="${r1}" stroke-opacity="0.22" stroke-width="2" />
    <circle r="${r2}" stroke-opacity="0.45" stroke-width="3" />
    <rect x="${-r2 * 0.7}" y="${-r2 * 0.7}" width="${r2 * 1.4}" height="${r2 * 1.4}" stroke-opacity="0.32" stroke-width="2" />
    <rect x="${-r2 * 0.7}" y="${-r2 * 0.7}" width="${r2 * 1.4}" height="${r2 * 1.4}" transform="rotate(45)" stroke-opacity="0.32" stroke-width="2" />
    <circle r="${r2 * 0.34}" stroke-opacity="0.65" stroke-width="2" />
  </g>
  <text x="${cx}" y="${cy + r1 + 110}" text-anchor="middle" fill="#F5E9C8" font-family="system-ui, -apple-system, sans-serif" font-size="${orientation === 'mobile' ? 46 : 42}" font-weight="700">${title}</text>
  <text x="${cx}" y="${cy + r1 + 170}" text-anchor="middle" fill="${accent}" font-family="system-ui, -apple-system, sans-serif" font-size="${orientation === 'mobile' ? 28 : 24}" opacity="0.88">HIFZ by AMIR · رحلة الذكر</text>
</svg>`;
}

export function generateCertificateSvg(params: {
  recipientName: string;
  titleAr: string;
  milestoneCount: number;
  issuedDateIso: string;
}): string {
  const safeName = escapeXml((params.recipientName.trim() || 'مستخدم HIFZ by AMIR').slice(0, 48));
  const safeTitle = escapeXml((params.titleAr.trim() || 'المثابر').slice(0, 40));
  const dateLabel = new Date(params.issuedDateIso).toLocaleDateString('ar-EG');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1060" viewBox="0 0 1600 1060" direction="rtl">
  <defs>
    <linearGradient id="certBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0A0A0D" />
      <stop offset="100%" stop-color="#171410" />
    </linearGradient>
    <linearGradient id="goldBorder" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#F7E8BD" />
      <stop offset="50%" stop-color="#D4AF37" />
      <stop offset="100%" stop-color="#8C6720" />
    </linearGradient>
  </defs>
  <rect width="1600" height="1060" fill="url(#certBg)" />
  <rect x="44" y="44" width="1512" height="972" rx="28" fill="none" stroke="url(#goldBorder)" stroke-width="4" />
  <rect x="66" y="66" width="1468" height="928" rx="20" fill="none" stroke="url(#goldBorder)" stroke-opacity="0.45" stroke-width="1.5" />
  <text x="800" y="185" text-anchor="middle" fill="#D4AF37" font-family="system-ui, sans-serif" font-size="30" font-weight="600">HIFZ by AMIR · رحلة الذكر</text>
  <text x="800" y="290" text-anchor="middle" fill="#F8EED1" font-family="system-ui, sans-serif" font-size="58" font-weight="700">شهادة تقدير معنوية للاستمرار</text>
  <text x="800" y="385" text-anchor="middle" fill="#C7C0AE" font-family="system-ui, sans-serif" font-size="28">تُمنح تقديرًا للمواظبة الشخصية الهادئة إلى</text>
  <text x="800" y="495" text-anchor="middle" fill="#F3D88B" font-family="system-ui, sans-serif" font-size="64" font-weight="700">${safeName}</text>
  <line x1="420" y1="530" x2="1180" y2="530" stroke="url(#goldBorder)" stroke-opacity="0.55" stroke-width="2" />
  <text x="800" y="625" text-anchor="middle" fill="#E8E1CE" font-family="system-ui, sans-serif" font-size="32">لوصوله إلى محطة ${params.milestoneCount.toLocaleString('ar-EG')} تسبيحة ضمن أهدافه الشخصية</text>
  <text x="800" y="705" text-anchor="middle" fill="#D4AF37" font-family="system-ui, sans-serif" font-size="34" font-weight="600">اللقب التحفيزي: ${safeTitle}</text>
  <text x="800" y="835" text-anchor="middle" fill="#A9A292" font-family="system-ui, sans-serif" font-size="22">تاريخ الإصدار: ${escapeXml(dateLabel)}</text>
  <text x="800" y="905" text-anchor="middle" fill="#8C8575" font-family="system-ui, sans-serif" font-size="20">ملاحظة: هذه بطاقة تحفيزية شخصية وليست تقييمًا دينيًا أو شهادةً شرعية رسمية.</text>
</svg>`;
}

export function downloadSvgFile(svgMarkup: string, fileName: string): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.svg') ? fileName : `${fileName}.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---- Optional Cloud Sync & Admin Gift Catalog CRUD ----

export async function syncDhikrTasbihWithCloud(
  user: User | null,
  localState: DhikrTasbihState,
): Promise<{ data: DhikrTasbihState; synced: boolean; messageAr: string }> {
  if (!user || !user.emailVerified) {
    return {
      data: localState,
      synced: false,
      messageAr: user
        ? 'محفوظ محليًا. وثّق بريدك الإلكتروني لتفعيل المزامنة السحابية الاختيارية.'
        : 'محفوظ محليًا على جهازك (وضع الزائر).',
    };
  }
  try {
    const ref = doc(db, 'dhikr_tasbih_state', user.uid);
    const snap = await getDoc(ref);
    let merged = localState;

    if (snap.exists()) {
      const remote = snap.data() as Partial<{
        totalLifetime: number;
        todayTotal: number;
        activeDateKey: string;
        currentCycle: number;
        cabinetCount: number;
        payloadJson: string;
        clientUpdatedAtMs: number;
      }>;
      if (remote.payloadJson) {
        try {
          const parsed = sanitizeTasbihState(JSON.parse(remote.payloadJson));
          const remoteIsNewer = (remote.clientUpdatedAtMs ?? 0) > localState.clientUpdatedAtMs;
          // Prefer whichever snapshot has greater progress (or newer timestamp on equal totals)
          const base =
            parsed.totalLifetime > localState.totalLifetime ||
            (parsed.totalLifetime === localState.totalLifetime && remoteIsNewer)
              ? parsed
              : {
                  ...localState,
                  clientUpdatedAtMs: Math.max(localState.clientUpdatedAtMs, Date.now()),
                };
          const other = base === parsed ? localState : parsed;
          // Union mysteryBoxHistory by rewardId so no claimed reward is ever dropped
          const historyMap = new Map<string, MysteryBoxHistoryEntry>();
          for (const entry of [...(base.mysteryBoxHistory ?? []), ...(other.mysteryBoxHistory ?? [])]) {
            if (!historyMap.has(entry.rewardId)) historyMap.set(entry.rewardId, entry);
          }
          const mergedHistory = Array.from(historyMap.values())
            .sort((a, b) => b.addedToCabinetAtIso.localeCompare(a.addedToCabinetAtIso))
            .slice(0, 500);
          // Union cabinet items by claimId so no claimed treasure is lost on offline-to-online merge
          const cabinetMap = new Map<string, ClaimedDhikrGift>();
          for (const c of [...base.cabinet, ...other.cabinet]) {
            if (!cabinetMap.has(c.claimId)) cabinetMap.set(c.claimId, c);
          }
          const mergedCabinet = Array.from(cabinetMap.values()).sort((a, b) =>
            b.claimedAtIso.localeCompare(a.claimedAtIso),
          );
          const claimedRewardIds = new Set(mergedHistory.map((h) => h.rewardId));
          const claimedBoxIds = new Set(mergedHistory.map((h) => h.boxId));
          // Merge pendingBoxes and never drop a locally locked pre-drawn gift
          const pendingMap = new Map<string, PendingGiftBox>();
          for (const b of [...base.pendingBoxes, ...other.pendingBoxes]) {
            if (claimedBoxIds.has(b.id)) continue;
            if (claimedRewardIds.has(`mrew_${b.milestoneCount}_${b.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48)}`)) {
              continue;
            }
            const existing = pendingMap.get(b.id);
            if (!existing || (!existing.preDrawnGiftId && b.preDrawnGiftId)) {
              pendingMap.set(b.id, b);
            }
          }
          merged = {
            ...base,
            cabinet: mergedCabinet,
            pendingBoxes: Array.from(pendingMap.values()),
            mysteryBoxHistory: mergedHistory,
          };
        } catch {
          merged = localState;
        }
      }
    }

    const serialized = JSON.stringify({
      ...merged,
      // Trim undoStack/history slightly to stay well below Firestore doc size limits
      history: merged.history.slice(0, 120),
      undoStack: [],
    });

    if (serialized.length <= 180_000) {
      await setDoc(
        ref,
        {
          ownerId: user.uid,
          totalLifetime: merged.totalLifetime,
          todayTotal: merged.todayTotal,
          activeDateKey: merged.activeDateKey,
          currentCycle: merged.currentCycle,
          cabinetCount: merged.cabinet.length,
          payloadJson: serialized,
          clientUpdatedAtMs: merged.clientUpdatedAtMs,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    }
    saveLocalTasbihState(merged, user.uid);
    return {
      data: merged,
      synced: true,
      messageAr: 'تمت مزامنة رحلة الذكر مع حسابك السحابي بنجاح.',
    };
  } catch {
    return {
      data: localState,
      synced: false,
      messageAr: 'تعذر الاتصال بالمزامنة السحابية حاليًا (أو بانتظار نشر قواعد Firestore). تقدمك محفوظ محليًا بالكامل.',
    };
  }
}

export async function fetchDhikrGiftsCatalog(): Promise<{
  items: DhikrGiftCatalogItem[];
  source: 'cloud_merged' | 'local_fallback';
}> {
  try {
    const snap = await getDocs(query(collection(db, 'dhikr_gifts_catalog'), limit(200)));
    const remoteItems: DhikrGiftCatalogItem[] = [];
    snap.forEach((d) => {
      const data = d.data() as Record<string, unknown>;
      const type = data.type;
      const rightsStatus = data.rightsStatus;
      if (
        typeof data.titleAr === 'string' &&
        typeof data.descriptionAr === 'string' &&
        (type === 'visual' || type === 'knowledge' || type === 'motivational' || type === 'media')
      ) {
        remoteItems.push({
          id: d.id,
          titleAr: data.titleAr,
          descriptionAr: data.descriptionAr,
          type,
          categoryAr: typeof data.categoryAr === 'string' ? data.categoryAr : GIFT_TYPE_LABELS_AR[type],
          sourceLabelAr: typeof data.sourceLabelAr === 'string' ? data.sourceLabelAr : 'كتالوج المنصة',
          rightsStatus:
            rightsStatus === 'original_generated' ||
            rightsStatus === 'internal_platform' ||
            rightsStatus === 'verified_public_source' ||
            rightsStatus === 'needs_review'
              ? rightsStatus
              : 'needs_review',
          tier:
            data.tier === 'daily' ||
            data.tier === 'featured' ||
            data.tier === 'rare' ||
            data.tier === 'royal' ||
            data.tier === 'exceptional'
              ? data.tier
              : 'daily',
          collectionNameAr: typeof data.collectionNameAr === 'string' ? data.collectionNameAr : undefined,
          status:
            data.status === 'published' || data.status === 'hidden' || data.status === 'in_review'
              ? data.status
              : data.active === false
                ? 'hidden'
                : 'published',
          downloadKind: typeof data.downloadKind === 'string' ? (data.downloadKind as VaultDownloadKind) : undefined,
          verifiedRefId: typeof data.verifiedRefId === 'string' ? data.verifiedRefId : undefined,
          equipSlot: typeof data.equipSlot === 'string' ? (data.equipSlot as VaultEquipSlot) : undefined,
          equipValue: typeof data.equipValue === 'string' ? data.equipValue : undefined,
          isCustomizable: Boolean(data.isCustomizable),
          actionUrl: typeof data.actionUrl === 'string' ? data.actionUrl : '',
          actionLabelAr: typeof data.actionLabelAr === 'string' ? data.actionLabelAr : 'فتح الهدية',
          accentHex: typeof data.accentHex === 'string' ? data.accentHex : undefined,
          wallpaperStyle:
            typeof data.wallpaperStyle === 'string' &&
            ALL_WALLPAPER_STYLES.includes(data.wallpaperStyle as VaultWallpaperStyle)
              ? (data.wallpaperStyle as VaultWallpaperStyle)
              : undefined,
          packStyles: Array.isArray(data.packStyles)
            ? data.packStyles
                .filter(
                  (s): s is VaultWallpaperStyle =>
                    typeof s === 'string' && ALL_WALLPAPER_STYLES.includes(s as VaultWallpaperStyle),
                )
                .slice(0, 3)
            : undefined,
          unlockThemeId:
            typeof data.unlockThemeId === 'string' && data.unlockThemeId in DHIKR_THEMES
              ? (data.unlockThemeId as DhikrThemeId)
              : undefined,
          unlockTitleAr: typeof data.unlockTitleAr === 'string' ? data.unlockTitleAr : undefined,
          active: data.active !== false && data.status !== 'hidden',
          isBuiltIn: DEFAULT_DHIKR_GIFTS_CATALOG.some((b) => b.id === d.id),
          updatedAtIso:
            data.updatedAt && typeof (data.updatedAt as Timestamp).toDate === 'function'
              ? (data.updatedAt as Timestamp).toDate().toISOString()
              : undefined,
        });
      }
    });
    return {
      items: mergeGiftCatalogs(remoteItems),
      source: 'cloud_merged',
    };
  } catch {
    return {
      items: [...DEFAULT_DHIKR_GIFTS_CATALOG],
      source: 'local_fallback',
    };
  }
}

export async function saveDhikrGiftAdmin(
  adminUid: string,
  gift: DhikrGiftCatalogItem,
): Promise<{ ok: boolean; errorAr?: string }> {
  if (!adminUid) return { ok: false, errorAr: 'يجب تسجيل الدخول بحساب المشرف المعتمد.' };
  const cleanId = gift.id.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  if (cleanId.length < 3) return { ok: false, errorAr: 'معرّف الهدية غير صالح.' };
  if (gift.titleAr.trim().length < 2) return { ok: false, errorAr: 'يرجى كتابة عنوان واضح للهدية.' };
  if (!isSafeGiftUrl(gift.actionUrl)) {
    return { ok: false, errorAr: 'الرابط غير مسموح به. يُقبل فقط رابط داخلي يبدأ بـ #/ أو رابط https:// موثق.' };
  }
  const status: VaultContentStatus =
    gift.status === 'published' || gift.status === 'hidden' || gift.status === 'in_review'
      ? gift.status
      : gift.active
        ? 'published'
        : 'hidden';

  if (gift.rightsStatus === 'needs_review' && status === 'published') {
    return {
      ok: false,
      errorAr: 'لا يمكن نشر هدية حالتها «قيد المراجعة القانونية/الشرعية» قبل إتمام المراجعة البشرية وتحديث حالة الحقوق.',
    };
  }

  const payload: Record<string, unknown> = {
    titleAr: gift.titleAr.trim().slice(0, 120),
    descriptionAr: gift.descriptionAr.trim().slice(0, 400),
    type: gift.type,
    tier: gift.tier ?? 'daily',
    collectionNameAr: (gift.collectionNameAr?.trim() || 'مجموعة عامة').slice(0, 80),
    categoryAr: (gift.categoryAr.trim() || GIFT_TYPE_LABELS_AR[gift.type]).slice(0, 60),
    sourceLabelAr: (gift.sourceLabelAr.trim() || 'HIFZ by AMIR').slice(0, 120),
    rightsStatus: gift.rightsStatus,
    status,
    isCustomizable: Boolean(gift.isCustomizable),
    actionUrl: gift.actionUrl.trim().slice(0, 400),
    actionLabelAr: (gift.actionLabelAr.trim() || 'فتح الهدية').slice(0, 60),
    accentHex: gift.accentHex && /^#[0-9a-fA-F]{6}$/.test(gift.accentHex) ? gift.accentHex : '#D4AF37',
    active: status === 'published',
    updatedByUid: adminUid,
    updatedAt: serverTimestamp(),
  };
  if (gift.equipSlot) payload.equipSlot = gift.equipSlot;
  if (gift.equipValue) payload.equipValue = gift.equipValue.slice(0, 60);
  if (gift.downloadKind) payload.downloadKind = gift.downloadKind;
  if (gift.verifiedRefId) payload.verifiedRefId = gift.verifiedRefId.slice(0, 80);
  if (gift.wallpaperStyle) payload.wallpaperStyle = gift.wallpaperStyle;
  if (Array.isArray(gift.packStyles) && gift.packStyles.length > 0) {
    const validPack = gift.packStyles
      .filter((s): s is VaultWallpaperStyle => ALL_WALLPAPER_STYLES.includes(s))
      .slice(0, 3);
    if (validPack.length > 0) payload.packStyles = validPack;
  }
  if (gift.unlockThemeId) payload.unlockThemeId = gift.unlockThemeId;
  if (gift.unlockTitleAr) payload.unlockTitleAr = gift.unlockTitleAr.slice(0, 40);

  try {
    await setDoc(doc(db, 'dhikr_gifts_catalog', cleanId), payload);
    return { ok: true };
  } catch {
    return {
      ok: false,
      errorAr: 'تعذر حفظ الهدية في السحابة (تحقق من صلاحية المشرف أو نشر قواعد Firestore المحدثة).',
    };
  }
}

export async function deleteDhikrGiftAdmin(giftId: string): Promise<{ ok: boolean; errorAr?: string }> {
  try {
    await deleteDoc(doc(db, 'dhikr_gifts_catalog', giftId));
    return { ok: true };
  } catch {
    return {
      ok: false,
      errorAr: 'تعذر حذف الهدية من السحابة (تحقق من صلاحية المشرف أو نشر قواعد Firestore).',
    };
  }
}
