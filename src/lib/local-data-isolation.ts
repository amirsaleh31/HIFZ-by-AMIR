/**
 * Unified localStorage key contract, per-user isolation, and live restore notification.
 * Single source of truth shared by `data-freedom.ts`, `AuthContext.tsx`, `AuthPage.tsx`,
 * and verification tests so key mismatches cannot silently break backups or cleanup.
 */

export const DATA_RESTORED_EVENT = 'hifz:data-restored';

export interface DataRestoredEventDetail {
  mode: 'merge' | 'replace';
  appliedCount: number;
  skippedCount: number;
  restoredKeys: string[];
}

/**
 * Exact prefixes for every user-scoped localStorage record in the application.
 * Matches the actual runtime prefixes defined in:
 * - `dhikr-journey.ts` (`hifz_dhikr_journey_v1:`)
 * - `DhikrPage.tsx` (`hifz_dhikr_notified_date_v1:`)
 * - `rewards-system.ts` (`hifz_rewards_v1:`)
 * - `islamic-library.ts` (`hifz_library_state_v1:`)
 * - `challenges-groups.ts` (`hifz_challenges_v1:`)
 * - `certificates.ts` (`hifz_certificates_v1:`)
 * - `kids-progress.ts` (`hifz-baraem-progress-`)
 * - `preferred-reciter.ts` (`hifz_recitation_settings_v1:`, `hifz_preferred_reciter_v1:`)
 * - `curriculum-engine.ts` (`hifz_curriculum_progress_v1:`)
 * - `accessibility-prefs.ts` (`hifz_accessibility_prefs_v1:`)
 * - `recitation-sync.ts` (`hifz_cloud_prompted_words_v1_`, `hifz_cloud_outcome_totals_v1_`)
 */
export const USER_SCOPED_KEY_PREFIXES = [
  'hifz_dhikr_journey_v1:',
  'hifz_dhikr_notified_date_v1:',
  'hifz_dhikr_tasbih_v1:',
  'hifz_dhikr_tasbih_notified_v1:',
  'hifz_rewards_v1:',
  'hifz_library_state_v1:',
  'hifz_challenges_v1:',
  'hifz_certificates_v1:',
  'hifz-baraem-progress-',
  'hifz_recitation_settings_v1:',
  'hifz_preferred_reciter_v1:',
  'hifz_curriculum_progress_v1:',
  'hifz_accessibility_prefs_v1:',
  'hifz_cloud_prompted_words_v1_',
  'hifz_cloud_outcome_totals_v1_',
  'hifz_study_groups_v1:',
  'hifz-ask-religion-history-v1:',
  'hifz-mushaf-progress-v1:',
  'hifz-parent-pin-lockout-v1:',
] as const;

/**
 * User-scoped prefixes eligible for JSON backup export/import.
 * Ephemeral notification flags (`hifz_dhikr_notified_date_v1:`) and PIN lockout state
 * (`hifz-parent-pin-lockout-v1:`) are intentionally excluded so backups cannot reset lockouts.
 */
export const BACKUP_ALLOWED_KEY_PREFIXES = [
  'hifz_dhikr_journey_v1:',
  'hifz_dhikr_tasbih_v1:',
  'hifz_rewards_v1:',
  'hifz_library_state_v1:',
  'hifz_challenges_v1:',
  'hifz_certificates_v1:',
  'hifz-baraem-progress-',
  'hifz_recitation_settings_v1:',
  'hifz_preferred_reciter_v1:',
  'hifz_curriculum_progress_v1:',
  'hifz_accessibility_prefs_v1:',
  'hifz_cloud_prompted_words_v1_',
  'hifz_cloud_outcome_totals_v1_',
  'hifz_study_groups_v1:',
  'hifz-ask-religion-history-v1:',
  'hifz-mushaf-progress-v1:',
] as const;

/**
 * Exact non-prefixed localStorage keys eligible for JSON backup export/import.
 * Every name matches the real runtime constant in `src/`.
 */
export const BACKUP_EXACT_KEYS = [
  'hifz-guest-store-v1',
  'hifz-mushaf-progress-v1',
  'hifz-mushaf-autocache-v1',
  'hifz-mushaf-visited-v1',
  'hifz_memorize_plan_v1',
  'hifz_revision_metrics_overlay_v1',
  'hifz_recite_tutorial_seen_v1',
  'hifz-tafsir-last-read',
  'hifz-guest-tafsir-favorites-v1',
  'hifz-hadith-last-read',
  'hifz-guest-hadith-favorites-v1',
  'hifz-guest-hadith-progress-v1',
  'hifz-seerah-last-lesson',
  'hifz-guest-seerah-progress-v1',
  'hifz-preferred-reciter-folder',
  'hifz-theme',
  'hifz-sidebar-collapsed',
  'hifz_study_groups_v1',
  'hifz-ask-religion-history-v1',
] as const;

const BACKUP_EXACT_KEY_SET: ReadonlySet<string> = new Set(BACKUP_EXACT_KEYS);

/**
 * IndexedDB databases maintained locally by the app (documented for inventory/transparency).
 * Quran text cache (`hifz_verified_quran_v1`) is read-only verified Tanzil v1.1 data.
 */
export const KNOWN_INDEXED_DB_NAMES = [
  'hifz_verified_quran_v1',
  'hifz_mushaf_assets',
  'hifz_offline_surahs',
  'hifz_audio_segments',
  'hifz_local_recitations',
] as const;

/**
 * User-owned IndexedDB databases deleted during explicit account/data deletion.
 * `hifz_verified_quran_v1` (read-only verified Tanzil v1.1 Quran text) is strictly preserved.
 */
export const DELETABLE_USER_INDEXED_DB_NAMES = [
  'hifz_mushaf_assets',
  'hifz_offline_surahs',
  'hifz_audio_segments',
  'hifz_local_recitations',
] as const;

let activeLocalScope = 'guest';

/**
 * Updates the active local storage isolation scope (`uid` for signed-in users, `'guest'` otherwise).
 * Called by AuthContext whenever auth state changes so shared-device accounts stay isolated.
 */
export function setActiveLocalScope(uid: string | null | undefined): void {
  const clean = typeof uid === 'string' ? uid.trim() : '';
  activeLocalScope = clean && clean !== 'guest' ? clean : 'guest';
}

export function getActiveLocalScope(): string {
  return activeLocalScope;
}

/**
 * Resolves a storage key under the active (or explicitly provided) user scope.
 * Guest mode keeps legacy unprefixed names so existing offline guest data is preserved;
 * authenticated users always receive a private `${baseKey}:${uid}` namespace.
 */
export function getScopedStorageKey(baseKey: string, explicitUid?: string | null): string {
  const uid =
    explicitUid !== undefined
      ? explicitUid && explicitUid.trim() && explicitUid.trim() !== 'guest'
        ? explicitUid.trim()
        : 'guest'
      : activeLocalScope;
  return uid === 'guest' ? baseKey : `${baseKey}:${uid}`;
}

export function getScopedNotifiedDateKey(userId: string | null): string {
  return `hifz_dhikr_notified_date_v1:${userId || 'guest'}`;
}

export function isExactBackupKey(key: string): boolean {
  return BACKUP_EXACT_KEY_SET.has(key);
}

/**
 * Parses a key to determine if it belongs to a specific scoped owner (`uid` or `'guest'`).
 * Returns `null` for shared/global app keys (e.g., `hifz-theme`, `hifz-guest-store-v1`).
 */
export function extractScopedOwnerId(key: string): string | null {
  for (const prefix of USER_SCOPED_KEY_PREFIXES) {
    if (key.startsWith(prefix)) {
      const owner = key.slice(prefix.length);
      return owner.length > 0 ? owner : null;
    }
  }
  return null;
}

/**
 * Returns true if `key` may be exported/imported when operating under `activeUserId`.
 * Prevents a user on a shared device from exporting or overwriting another user's private keys.
 */
export function isKeyOwnedByScope(key: string, activeUserId: string | null): boolean {
  const owner = extractScopedOwnerId(key);
  if (owner === null) {
    return isExactBackupKey(key);
  }
  const expectedOwner = activeUserId && activeUserId.trim() ? activeUserId.trim() : 'guest';
  return owner === expectedOwner;
}

export function clearUserLocalData(userId: string): { removedKeys: string[] } {
  const removedKeys: string[] = [];
  const trimmedUid = userId ? userId.trim() : '';
  // Never clear 'guest' or empty ids when cleaning up an authenticated user session
  if (!trimmedUid || trimmedUid === 'guest' || typeof window === 'undefined') {
    return { removedKeys };
  }
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k) continue;
      const matchesUidSuffix = USER_SCOPED_KEY_PREFIXES.some(
        (prefix) => k === `${prefix}${trimmedUid}`,
      );
      if (matchesUidSuffix) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
      removedKeys.push(k);
    }
  } catch {
    // Gracefully ignore storage errors in restricted browsers
  }
  if (activeLocalScope === trimmedUid) {
    activeLocalScope = 'guest';
  }
  return { removedKeys };
}

/**
 * Removes user-owned IndexedDB databases during explicit full account/data deletion.
 * NEVER touches `hifz_verified_quran_v1` (verified read-only Tanzil v1.1 Quran text).
 */
export async function clearUserIndexedDbStores(): Promise<{ deleted: string[]; failed: string[] }> {
  const deleted: string[] = [];
  const failed: string[] = [];
  if (typeof indexedDB === 'undefined' || typeof indexedDB.deleteDatabase !== 'function') {
    return { deleted, failed };
  }
  for (const dbName of DELETABLE_USER_INDEXED_DB_NAMES) {
    try {
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.deleteDatabase(dbName);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error ?? new Error(`Failed to delete ${dbName}`));
        req.onblocked = () => resolve();
      });
      deleted.push(dbName);
    } catch {
      failed.push(dbName);
    }
  }
  return { deleted, failed };
}

export function listStoredHifzKeys(): string[] {
  if (typeof window === 'undefined') return [];
  const out: string[] = [];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && (k.startsWith('hifz_') || k.startsWith('hifz-'))) {
        out.push(k);
      }
    }
  } catch {
    // Ignore storage access errors
  }
  return out.sort();
}

export function notifyDataRestored(detail: DataRestoredEventDetail): void {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
  try {
    window.dispatchEvent(new CustomEvent<DataRestoredEventDetail>(DATA_RESTORED_EVENT, { detail }));
  } catch {
    // Ignore in environments without CustomEvent
  }
}
