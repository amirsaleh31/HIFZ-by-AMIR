/**
 * Accessibility, Elder-Friendly, High Contrast, and Calm Focus Mode preferences.
 * Persisted locally per user scope and applied as non-destructive root CSS classes.
 */

export type AccessibilityFontScale = 'normal' | 'large' | 'xlarge';

export interface AccessibilityPrefs {
  fontScale: AccessibilityFontScale;
  highContrast: boolean;
  calmFocusMode: boolean;
  elderFriendlyMode: boolean;
  updatedAtIso: string;
}

export const ACCESSIBILITY_PREFS_PREFIX = 'hifz_accessibility_prefs_v1:';
export const ACCESSIBILITY_PREFS_EVENT = 'hifz:accessibility-prefs-changed';

export function getDefaultAccessibilityPrefs(): AccessibilityPrefs {
  return {
    fontScale: 'normal',
    highContrast: false,
    calmFocusMode: false,
    elderFriendlyMode: false,
    updatedAtIso: '',
  };
}

function getKey(userId: string | null): string {
  return `${ACCESSIBILITY_PREFS_PREFIX}${userId || 'guest'}`;
}

export function normalizeAccessibilityPrefs(raw: Partial<AccessibilityPrefs> | null | undefined): AccessibilityPrefs {
  const base = getDefaultAccessibilityPrefs();
  if (!raw || typeof raw !== 'object') return base;
  const fontScale: AccessibilityFontScale =
    raw.fontScale === 'large' || raw.fontScale === 'xlarge' ? raw.fontScale : 'normal';
  return {
    fontScale,
    highContrast: Boolean(raw.highContrast),
    calmFocusMode: Boolean(raw.calmFocusMode),
    elderFriendlyMode: Boolean(raw.elderFriendlyMode),
    updatedAtIso: typeof raw.updatedAtIso === 'string' ? raw.updatedAtIso : '',
  };
}

export function loadAccessibilityPrefs(userId: string | null): AccessibilityPrefs {
  if (typeof window === 'undefined') return getDefaultAccessibilityPrefs();
  try {
    const raw = window.localStorage.getItem(getKey(userId));
    if (!raw) return getDefaultAccessibilityPrefs();
    return normalizeAccessibilityPrefs(JSON.parse(raw) as Partial<AccessibilityPrefs>);
  } catch {
    return getDefaultAccessibilityPrefs();
  }
}

export function saveAccessibilityPrefs(
  userId: string | null,
  patch: Partial<AccessibilityPrefs>,
): AccessibilityPrefs {
  const current = loadAccessibilityPrefs(userId);
  const next: AccessibilityPrefs = normalizeAccessibilityPrefs({
    ...current,
    ...patch,
    updatedAtIso: new Date().toISOString(),
  });
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(getKey(userId), JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    applyAccessibilityPrefsToDocument(next);
    window.dispatchEvent(
      new CustomEvent(ACCESSIBILITY_PREFS_EVENT, { detail: { userId: userId || 'guest', prefs: next } }),
    );
  }
  return next;
}

export function applyAccessibilityPrefsToDocument(prefs: AccessibilityPrefs): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.remove('hifz-font-large', 'hifz-font-xlarge', 'hifz-high-contrast', 'hifz-elder-mode', 'hifz-calm-focus');
  if (prefs.fontScale === 'large') root.classList.add('hifz-font-large');
  if (prefs.fontScale === 'xlarge') root.classList.add('hifz-font-xlarge');
  if (prefs.highContrast) root.classList.add('hifz-high-contrast');
  if (prefs.elderFriendlyMode) root.classList.add('hifz-elder-mode');
  if (prefs.calmFocusMode) root.classList.add('hifz-calm-focus');
}
