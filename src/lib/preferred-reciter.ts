import { VERIFIED_RECITERS, type ReciterSpec } from './audio-recitation';

/**
 * المصدر الموحد الوحيد (Single Source of Truth) للقارئ الافتراضي على مستوى التطبيق بالكامل.
 *
 * الأهداف:
 * 1. حفظ اختيار القارئ بشكل متسق ومفصول لكل مستخدم (uid) وللزائر (guest).
 * 2. ترحيل القيم القديمة من:
 *    - `hifz-preferred-reciter-folder` (RecitersPage القديم)
 *    - `hifz_recitation_settings_v1:${uid|guest}` (recitation-settings.ts القديم)
 *    دون فقدان أي اختيار سابق.
 * 3. المزامنة الفورية داخل نفس التبويب (CustomEvent) وبين التبويبات (`storage` event).
 * 4. مصالحة آمنة بين المحلي والسحابي (`user_settings.preferredReciter`) دون تعارض أو مسح تفضيل أحدث.
 * 5. قيمة افتراضية آمنة وموحدة: `Alafasy_128kbps` (`id: 'alafasy'`).
 */

export const DEFAULT_RECITER_ID = 'alafasy';
export const DEFAULT_RECITER_FOLDER = 'Alafasy_128kbps';
export const LEGACY_RECITER_STORAGE_KEY = 'hifz-preferred-reciter-folder';
export const RECITATION_SETTINGS_KEY_PREFIX = 'hifz_recitation_settings_v1:';
export const PREFERRED_RECITER_KEY_PREFIX = 'hifz_preferred_reciter_v1:';
export const PREFERRED_RECITER_EVENT = 'hifz:preferred-reciter-changed';

export type PreferredReciterSource =
  | 'local'
  | 'cloud'
  | 'migrated_legacy'
  | 'migrated_recitation_settings'
  | 'default';

export interface PreferredReciterRecord {
  folder: string;
  updatedAtMs: number;
  source: PreferredReciterSource;
}

export interface PreferredReciterChangeDetail {
  userId: string | null;
  storageKey: string;
  record: PreferredReciterRecord;
}

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem?: (key: string) => void;
}

export interface ReconcileResult {
  record: PreferredReciterRecord;
  shouldPersistLocal: boolean;
  shouldPushCloud: boolean;
}

export interface SavePreferredReciterOptions {
  storage?: StorageLike | null;
  source?: PreferredReciterSource;
  updatedAtMs?: number;
  skipRecitationMirror?: boolean;
  skipLegacyMirror?: boolean;
  emitEvent?: boolean;
}

function getSafeUserScope(userId?: string | null): string {
  const trimmed = (userId || '').trim();
  return trimmed.length > 0 ? trimmed : 'guest';
}

export function getPreferredReciterStorageKey(userId?: string | null): string {
  return `${PREFERRED_RECITER_KEY_PREFIX}${getSafeUserScope(userId)}`;
}

function getRecitationSettingsStorageKey(userId?: string | null): string {
  return `${RECITATION_SETTINGS_KEY_PREFIX}${getSafeUserScope(userId)}`;
}

function getDefaultStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage !== undefined) return storage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * يبحث عن القارئ بالاعتماد على folder أو id ضمن القراء الثمانية المعتمدين فقط.
 * يعيد null إذا كانت القيمة غير صالحة أو فارغة.
 */
export function findValidReciter(folderOrId?: string | null): ReciterSpec | null {
  if (!folderOrId || typeof folderOrId !== 'string') return null;
  const trimmed = folderOrId.trim();
  if (!trimmed) return null;
  return (
    VERIFIED_RECITERS.find(
      (r) => r.folder === trimmed || r.id === trimmed
    ) ?? null
  );
}

/**
 * يعيد كائن القارئ الصالح، أو القارئ الافتراضي الآمن (العفاسي - Alafasy_128kbps).
 */
export function resolveValidReciter(folderOrId?: string | null): ReciterSpec {
  const found = findValidReciter(folderOrId);
  if (found) return found;
  return (
    VERIFIED_RECITERS.find((r) => r.folder === DEFAULT_RECITER_FOLDER) ||
    VERIFIED_RECITERS.find((r) => r.id === DEFAULT_RECITER_ID) ||
    VERIFIED_RECITERS[0]
  );
}

export function makeDefaultPreferredReciterRecord(): PreferredReciterRecord {
  return {
    folder: DEFAULT_RECITER_FOLDER,
    updatedAtMs: 0,
    source: 'default',
  };
}

function parseTimestampMs(iso?: unknown): number {
  if (typeof iso !== 'string' || !iso.trim()) return 0;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function parseCanonicalRecord(raw: string | null): PreferredReciterRecord | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<PreferredReciterRecord> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    const valid = findValidReciter(parsed.folder);
    if (!valid) return null;
    const updatedAtMs =
      typeof parsed.updatedAtMs === 'number' && Number.isFinite(parsed.updatedAtMs) && parsed.updatedAtMs >= 0
        ? Math.floor(parsed.updatedAtMs)
        : 0;
    const allowedSources: PreferredReciterSource[] = [
      'local',
      'cloud',
      'migrated_legacy',
      'migrated_recitation_settings',
      'default',
    ];
    const source: PreferredReciterSource =
      parsed.source && allowedSources.includes(parsed.source)
        ? parsed.source
        : 'local';
    return {
      folder: valid.folder,
      updatedAtMs,
      source,
    };
  } catch {
    return null;
  }
}

interface ParsedLegacyRecitationSettings {
  folder: string;
  hasExplicitTimestamp: boolean;
  updatedAtMs: number;
  isNonDefault: boolean;
}

function readLegacyRecitationSettings(
  store: StorageLike,
  userId?: string | null
): ParsedLegacyRecitationSettings | null {
  try {
    const raw = store.getItem(getRecitationSettingsStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      defaultReciterFolder?: unknown;
      updatedAtIso?: unknown;
    } | null;
    if (!parsed || typeof parsed !== 'object') return null;
    const valid = findValidReciter(
      typeof parsed.defaultReciterFolder === 'string' ? parsed.defaultReciterFolder : null
    );
    if (!valid) return null;
    const updatedAtMs = parseTimestampMs(parsed.updatedAtIso);
    const hasExplicitTimestamp =
      typeof parsed.updatedAtIso === 'string' && parsed.updatedAtIso.trim().length > 0;
    return {
      folder: valid.folder,
      hasExplicitTimestamp,
      updatedAtMs,
      isNonDefault: valid.folder !== DEFAULT_RECITER_FOLDER,
    };
  } catch {
    return null;
  }
}

function readLegacyGlobalReciter(store: StorageLike): ReciterSpec | null {
  try {
    const raw = store.getItem(LEGACY_RECITER_STORAGE_KEY);
    return findValidReciter(raw);
  } catch {
    return null;
  }
}

function mirrorIntoRecitationSettingsStorage(
  store: StorageLike,
  userId: string | null | undefined,
  folder: string,
  updatedAtMs: number
): void {
  try {
    const key = getRecitationSettingsStorageKey(userId);
    const raw = store.getItem(key);
    let current: Record<string, unknown> = {};
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        current = parsed as Record<string, unknown>;
      }
    }
    const nextIso =
      updatedAtMs > 0
        ? new Date(updatedAtMs).toISOString()
        : typeof current.updatedAtIso === 'string'
        ? current.updatedAtIso
        : '';
    store.setItem(
      key,
      JSON.stringify({
        ...current,
        defaultReciterFolder: folder,
        updatedAtIso: nextIso,
      })
    );
  } catch {
    // تجاهل أخطاء الحصة أو التخزين غير المتاح دون كسر المصدر الموحد
  }
}

function dispatchPreferredReciterEvent(detail: PreferredReciterChangeDetail): void {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
  try {
    window.dispatchEvent(
      new CustomEvent<PreferredReciterChangeDetail>(PREFERRED_RECITER_EVENT, { detail })
    );
  } catch {
    // بيئة اختبار بدون CustomEvent
  }
}

/**
 * يقرأ القارئ الافتراضي من المصدر الموحد مع ترحيل تلقائي لمرة واحدة من المفاتيح القديمة.
 *
 * ترتيب الأولوية عند عدم وجود المفتاح الموحد:
 * 1. `hifz_recitation_settings_v1:${scope}` إذا كان يحتوي على `updatedAtIso` صالح (أحدث تعديل صريح).
 * 2. المفتاح القديم `hifz-preferred-reciter-folder` (RecitersPage) إذا كان صالحاً.
 * 3. `hifz_recitation_settings_v1:${scope}` إذا كان غير افتراضي (حتى بدون timestamp).
 * 4. القيمة الافتراضية الآمنة `Alafasy_128kbps` (`source: 'default'`).
 */
export function loadPreferredReciterRecord(
  userId?: string | null,
  storage?: StorageLike | null
): PreferredReciterRecord {
  const store = getDefaultStorage(storage);
  if (!store) return makeDefaultPreferredReciterRecord();

  const canonicalKey = getPreferredReciterStorageKey(userId);
  try {
    const canonical = parseCanonicalRecord(store.getItem(canonicalKey));
    if (canonical) return canonical;
  } catch {
    // تابع للترحيل
  }

  const fromRecSettings = readLegacyRecitationSettings(store, userId);
  const fromLegacyGlobal = readLegacyGlobalReciter(store);

  // نمنح المفتاح العالمي القديم (hifz-preferred-reciter-folder) صلاحية الترحيل
  // للزائر دائماً، وللمستخدم المسجل فقط إن لم يكن لديه سجل خاص في recitation-settings
  // أو إذا كان recitation-settings بلا طابع زمني وصُبط سابقاً على القارئ الافتراضي فقط.
  let migrated: PreferredReciterRecord | null = null;

  if (fromRecSettings && fromRecSettings.hasExplicitTimestamp) {
    migrated = {
      folder: fromRecSettings.folder,
      updatedAtMs: fromRecSettings.updatedAtMs || Date.now(),
      source: 'migrated_recitation_settings',
    };
  } else if (fromLegacyGlobal && (!userId || !fromRecSettings?.isNonDefault)) {
    migrated = {
      folder: fromLegacyGlobal.folder,
      updatedAtMs: 0,
      source: 'migrated_legacy',
    };
  } else if (fromRecSettings && fromRecSettings.isNonDefault) {
    migrated = {
      folder: fromRecSettings.folder,
      updatedAtMs: fromRecSettings.updatedAtMs || 0,
      source: 'migrated_recitation_settings',
    };
  } else if (fromLegacyGlobal) {
    migrated = {
      folder: fromLegacyGlobal.folder,
      updatedAtMs: 0,
      source: 'migrated_legacy',
    };
  }

  if (migrated) {
    try {
      store.setItem(canonicalKey, JSON.stringify(migrated));
    } catch {
      // ignore quota error
    }
    return migrated;
  }

  return makeDefaultPreferredReciterRecord();
}

export function loadPreferredReciter(
  userId?: string | null,
  storage?: StorageLike | null
): ReciterSpec {
  const record = loadPreferredReciterRecord(userId, storage);
  return resolveValidReciter(record.folder);
}

/**
 * يحفظ القارئ الافتراضي في المصدر الموحد، ويمرر التحديث اختيارياً إلى
 * `hifz_recitation_settings_v1:*` وإلى المفتاح القديم للزائر فقط لمنع التلوث بين الحسابات.
 */
export function savePreferredReciter(
  userId: string | null | undefined,
  folderOrId: string,
  options: SavePreferredReciterOptions = {}
): PreferredReciterRecord {
  const validReciter = resolveValidReciter(folderOrId);
  const store = getDefaultStorage(options.storage);
  const nowMs =
    typeof options.updatedAtMs === 'number' && Number.isFinite(options.updatedAtMs) && options.updatedAtMs >= 0
      ? Math.floor(options.updatedAtMs)
      : options.source === 'default'
      ? 0
      : Date.now();
  const source: PreferredReciterSource = options.source ?? 'local';

  const record: PreferredReciterRecord = {
    folder: validReciter.folder,
    updatedAtMs: nowMs,
    source,
  };

  const canonicalKey = getPreferredReciterStorageKey(userId);
  if (store) {
    try {
      store.setItem(canonicalKey, JSON.stringify(record));
    } catch {
      // ignore quota errors
    }

    if (!options.skipRecitationMirror) {
      mirrorIntoRecitationSettingsStorage(store, userId, record.folder, record.updatedAtMs);
    }

    // نبقي المفتاح العالمي القديم محدثاً للزائر فقط للتوافق الخلفي
    // دون تلويث اختيار الزائر عند تبديل حسابات مسجّلة متعددة على نفس المتصفح.
    if (!options.skipLegacyMirror && (!userId || !userId.trim())) {
      try {
        store.setItem(LEGACY_RECITER_STORAGE_KEY, record.folder);
      } catch {
        // ignore quota errors
      }
    }
  }

  if (options.emitEvent !== false) {
    dispatchPreferredReciterEvent({
      userId: userId ?? null,
      storageKey: canonicalKey,
      record,
    });
  }

  return record;
}

/**
 * يعيد ضبط القارئ الافتراضي إلى القيمة الآمنة (العفاسي - Alafasy_128kbps).
 */
export function resetPreferredReciter(
  userId: string | null | undefined,
  options: SavePreferredReciterOptions = {}
): PreferredReciterRecord {
  return savePreferredReciter(userId, DEFAULT_RECITER_FOLDER, {
    ...options,
    source: 'default',
    updatedAtMs: 0,
  });
}

/**
 * مصالحة آمنة بين الاختيار المحلي والسحابي عند تحميل `user_settings/{uid}`:
 * - إذا كان السحابي غير صالح: يُتجاهل، ويُحافظ على المحلي (ويدفع للسحابي إذا كان محلياً صريحاً).
 * - إذا كان المحلي افتراضياً (`source === 'default'`): يعتمد السحابي فوراً.
 * - إذا كان المحلي مرحّلاً من مفتاح قديم بلا طابع زمني: يعتمد السحابي إن وُجد (لأن السحابي يمثل حساب المستخدم).
 * - إذا كان المحلي تعديلاً صريحاً أحدث من `cloudUpdatedAtMs`: يفوز المحلي ويُطلب رفعه للسحابي.
 * - إذا كان السحابي أحدث أو مساوياً: يفوز السحابي ويُحفظ محلياً.
 */
export function reconcileCloudAndLocalPreferredReciter(params: {
  localRecord: PreferredReciterRecord;
  cloudFolder?: string | null;
  cloudUpdatedAtMs?: number;
}): ReconcileResult {
  const { localRecord, cloudFolder, cloudUpdatedAtMs = 0 } = params;
  const validCloud = findValidReciter(cloudFolder);

  if (!validCloud) {
    const shouldPushCloud =
      localRecord.source === 'local' ||
      localRecord.source === 'migrated_legacy' ||
      localRecord.source === 'migrated_recitation_settings';
    return {
      record: {
        ...localRecord,
        folder: resolveValidReciter(localRecord.folder).folder,
      },
      shouldPersistLocal: false,
      shouldPushCloud,
    };
  }

  const normalizedCloudTs =
    typeof cloudUpdatedAtMs === 'number' && Number.isFinite(cloudUpdatedAtMs) && cloudUpdatedAtMs > 0
      ? Math.floor(cloudUpdatedAtMs)
      : 0;

  // إن كانا متطابقين بالفعل: نضمن حفظه كمصدر موثوق دون إعادة دفع غير ضرورية
  if (localRecord.folder === validCloud.folder) {
    const bestTs = Math.max(localRecord.updatedAtMs, normalizedCloudTs);
    return {
      record: {
        folder: validCloud.folder,
        updatedAtMs: bestTs,
        source: 'cloud',
      },
      shouldPersistLocal:
        localRecord.source !== 'cloud' || localRecord.updatedAtMs !== bestTs,
      shouldPushCloud: false,
    };
  }

  // جهاز جديد أو اختيار افتراضي -> اعتمد السحابي فوراً
  if (localRecord.source === 'default') {
    return {
      record: {
        folder: validCloud.folder,
        updatedAtMs: normalizedCloudTs,
        source: 'cloud',
      },
      shouldPersistLocal: true,
      shouldPushCloud: false,
    };
  }

  // اختيار محلي صريح أحدث من السحابي (مثلاً غيّره المستخدم وهو دون إنترنت) -> يفوز المحلي
  if (
    localRecord.source === 'local' &&
    localRecord.updatedAtMs > 0 &&
    (normalizedCloudTs === 0 || localRecord.updatedAtMs > normalizedCloudTs)
  ) {
    return {
      record: localRecord,
      shouldPersistLocal: false,
      shouldPushCloud: true,
    };
  }

  // خلاف ذلك -> السحابي هو المرجع الأحدث لحساب المستخدم
  return {
    record: {
      folder: validCloud.folder,
      updatedAtMs: normalizedCloudTs,
      source: 'cloud',
    },
    shouldPersistLocal: true,
    shouldPushCloud: false,
  };
}

/**
 * الاشتراك في تغيرات القارئ الافتراضي لنفس المستخدم:
 * - داخل نفس التبويب عبر `PREFERRED_RECITER_EVENT`
 * - عبر التبويبات الأخرى عبر حدث `storage`
 */
export function subscribePreferredReciter(
  userId: string | null | undefined,
  onChange: (record: PreferredReciterRecord, reciter: ReciterSpec) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const targetKey = getPreferredReciterStorageKey(userId);

  const handleCustomEvent = (ev: Event) => {
    const custom = ev as CustomEvent<PreferredReciterChangeDetail>;
    const detail = custom.detail;
    if (!detail || detail.storageKey !== targetKey) return;
    const rec = detail.record;
    onChange(rec, resolveValidReciter(rec.folder));
  };

  const handleStorageEvent = (ev: StorageEvent) => {
    if (ev.key !== targetKey) return;
    const rec = loadPreferredReciterRecord(userId);
    onChange(rec, resolveValidReciter(rec.folder));
  };

  window.addEventListener(PREFERRED_RECITER_EVENT, handleCustomEvent);
  window.addEventListener('storage', handleStorageEvent);
  return () => {
    window.removeEventListener(PREFERRED_RECITER_EVENT, handleCustomEvent);
    window.removeEventListener('storage', handleStorageEvent);
  };
}

/**
 * حارس نقي للتحقق من تقادم طلب تشغيل صوتي غير متزامن (لمنع تداخل الأصوات عند تبديل القارئ بسرعة).
 */
export function isStalePlayRequest(requestId: number, currentRequestId: number): boolean {
  return requestId !== currentRequestId;
}
