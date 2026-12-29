import { VERIFIED_RECITERS, getReciterByFolder } from './audio-recitation';
import {
  DEFAULT_RECITER_FOLDER as UNIFIED_DEFAULT_RECITER_FOLDER,
  loadPreferredReciter,
  resetPreferredReciter,
  savePreferredReciter,
} from './preferred-reciter';
import type { CorrectionTriggerMode } from './smart-recitation-engine';

export type RecitationSpeechLang = 'ar-SA' | 'ar-EG' | 'ar-AE';
export type MatchAccuracyLevel = 'strict' | 'balanced' | 'flexible';
export type MicSensitivityMode = 'auto' | 'high' | 'medium' | 'low';
export type SilenceWaitSeconds = 3 | 5 | 7 | 10;
export type MaxPromptsPerWord = 1 | 2 | 3;

export interface RecitationSettings {
  // 1. Recitation settings
  speechLang: RecitationSpeechLang;
  matchAccuracy: MatchAccuracyLevel;
  micSensitivityMode: MicSensitivityMode;
  silenceWaitSec: SilenceWaitSeconds;
  maxAutoPromptsPerWord: MaxPromptsPerWord;
  correctionTriggerMode: CorrectionTriggerMode;
  correctAfterAttempt: number;
  /** Permanently locked to true to protect Quranic recitation integrity (no skipping words). */
  preventWordSkip: true;

  // 2. Sheikh audio settings
  defaultReciterFolder: string;
  sheikhVolume: number; // 0.1 .. 1.0
  playCorrectionAudio: boolean;
  pauseAsrDuringSheikh: boolean;
  autoResumeAsrAfterSheikh: boolean;
  guardAgainstSheikhEcho: boolean;

  // 3. Display settings
  showLiveTranscript: boolean;
  highlightCorrectWords: boolean;
  highlightErrors: boolean;
  highlightPromptedWords: boolean;
  showCurrentWordIndicator: boolean;
  showDiagnostics: boolean;

  // Metadata
  updatedAtIso: string;
}

export const RECITATION_SETTINGS_EVENT = 'hifz:recitation-settings-changed';
export const DEFAULT_RECITER_FOLDER = UNIFIED_DEFAULT_RECITER_FOLDER;

export const ALLOWED_SPEECH_LANGS: readonly RecitationSpeechLang[] = ['ar-SA', 'ar-EG', 'ar-AE'];
export const ALLOWED_SILENCE_WAIT_SECS: readonly SilenceWaitSeconds[] = [3, 5, 7, 10];
export const ALLOWED_MAX_PROMPTS: readonly MaxPromptsPerWord[] = [1, 2, 3];

export const DEFAULT_RECITATION_SETTINGS: RecitationSettings = {
  speechLang: 'ar-SA',
  matchAccuracy: 'balanced',
  micSensitivityMode: 'auto',
  silenceWaitSec: 5,
  maxAutoPromptsPerWord: 2,
  correctionTriggerMode: 'immediate',
  correctAfterAttempt: 2,
  preventWordSkip: true,

  defaultReciterFolder: DEFAULT_RECITER_FOLDER,
  sheikhVolume: 0.8,
  playCorrectionAudio: true,
  pauseAsrDuringSheikh: true,
  autoResumeAsrAfterSheikh: true,
  guardAgainstSheikhEcho: true,

  showLiveTranscript: true,
  highlightCorrectWords: true,
  highlightErrors: true,
  highlightPromptedWords: true,
  showCurrentWordIndicator: true,
  showDiagnostics: false,

  updatedAtIso: '',
};

export function getRecitationSettingsStorageKey(userId: string | null | undefined): string {
  const safeId = userId && userId.trim() ? userId.trim().replace(/[^a-zA-Z0-9_-]/g, '_') : 'guest';
  return `hifz_recitation_settings_v1:${safeId}`;
}

/**
 * Single source of truth converting the user's match accuracy setting into
 * the minimum ASR confidence threshold.
 * Note: Quranic word equivalence rules (`areWordsEquivalentForAsr`) remain strictly
 * enforced regardless of this setting — flexible confidence NEVER accepts a wrong word.
 */
export function resolveMatchAccuracyConfidence(level: MatchAccuracyLevel): number {
  switch (level) {
    case 'strict':
      return 0.68;
    case 'flexible':
      return 0.45;
    case 'balanced':
    default:
      return 0.55;
  }
}

/**
 * Converts mic sensitivity mode into LiveAudioMonitor's threshold multiplier.
 * Lower multiplier = easier speech trigger; higher multiplier = stricter noise gating.
 */
export function resolveVadSensitivity(mode: MicSensitivityMode): number {
  switch (mode) {
    case 'high':
      return 0.75;
    case 'low':
      return 1.35;
    case 'auto':
    case 'medium':
    default:
      return 1.0;
  }
}

/**
 * Pure guard deciding whether automatic Sheikh correction audio is safe to play
 * without overlapping active/recent Sheikh speaker audio captured by the microphone.
 */
export function canPlaySheikhCorrectionAudio(params: {
  playCorrectionAudio: boolean;
  guardAgainstSheikhEcho: boolean;
  isSheikhAudioActive: boolean;
  inEchoCooldown: boolean;
  micRecentlyHeardSheikhEcho: boolean;
}): boolean {
  if (!params.playCorrectionAudio) return false;
  if (params.isSheikhAudioActive) return false;
  if (params.guardAgainstSheikhEcho && (params.inEchoCooldown || params.micRecentlyHeardSheikhEcho)) {
    return false;
  }
  return true;
}

export function normalizeRecitationSettings(
  raw: Partial<RecitationSettings> | null | undefined,
): RecitationSettings {
  const input = raw && typeof raw === 'object' ? raw : {};

  const speechLang: RecitationSpeechLang = ALLOWED_SPEECH_LANGS.includes(
    input.speechLang as RecitationSpeechLang,
  )
    ? (input.speechLang as RecitationSpeechLang)
    : DEFAULT_RECITATION_SETTINGS.speechLang;

  const matchAccuracy: MatchAccuracyLevel =
    input.matchAccuracy === 'strict' ||
    input.matchAccuracy === 'balanced' ||
    input.matchAccuracy === 'flexible'
      ? input.matchAccuracy
      : DEFAULT_RECITATION_SETTINGS.matchAccuracy;

  const micSensitivityMode: MicSensitivityMode =
    input.micSensitivityMode === 'auto' ||
    input.micSensitivityMode === 'high' ||
    input.micSensitivityMode === 'medium' ||
    input.micSensitivityMode === 'low'
      ? input.micSensitivityMode
      : DEFAULT_RECITATION_SETTINGS.micSensitivityMode;

  const rawWait = Number(input.silenceWaitSec);
  const silenceWaitSec: SilenceWaitSeconds = ALLOWED_SILENCE_WAIT_SECS.includes(
    rawWait as SilenceWaitSeconds,
  )
    ? (rawWait as SilenceWaitSeconds)
    : DEFAULT_RECITATION_SETTINGS.silenceWaitSec;

  const rawPrompts = Number(input.maxAutoPromptsPerWord);
  const maxAutoPromptsPerWord: MaxPromptsPerWord = ALLOWED_MAX_PROMPTS.includes(
    rawPrompts as MaxPromptsPerWord,
  )
    ? (rawPrompts as MaxPromptsPerWord)
    : DEFAULT_RECITATION_SETTINGS.maxAutoPromptsPerWord;

  const correctionTriggerMode: CorrectionTriggerMode =
    input.correctionTriggerMode === 'immediate' ||
    input.correctionTriggerMode === 'after_n' ||
    input.correctionTriggerMode === 'manual_only'
      ? input.correctionTriggerMode
      : DEFAULT_RECITATION_SETTINGS.correctionTriggerMode;

  const rawAfter = Number(input.correctAfterAttempt);
  const correctAfterAttempt = Number.isFinite(rawAfter)
    ? Math.max(1, Math.min(5, Math.round(rawAfter)))
    : DEFAULT_RECITATION_SETTINGS.correctAfterAttempt;

  const reciterValid =
    typeof input.defaultReciterFolder === 'string' &&
    Boolean(getReciterByFolder(input.defaultReciterFolder));
  const defaultReciterFolder = reciterValid
    ? (input.defaultReciterFolder as string)
    : VERIFIED_RECITERS.some((r) => r.folder === DEFAULT_RECITER_FOLDER)
      ? DEFAULT_RECITER_FOLDER
      : VERIFIED_RECITERS[0].folder;

  const rawVol = Number(input.sheikhVolume);
  const sheikhVolume = Number.isFinite(rawVol)
    ? Math.max(0.1, Math.min(1.0, Math.round(rawVol * 100) / 100))
    : DEFAULT_RECITATION_SETTINGS.sheikhVolume;

  const boolOr = (val: unknown, fallback: boolean): boolean =>
    typeof val === 'boolean' ? val : fallback;

  return {
    speechLang,
    matchAccuracy,
    micSensitivityMode,
    silenceWaitSec,
    maxAutoPromptsPerWord,
    correctionTriggerMode,
    correctAfterAttempt,
    // Always locked ON regardless of any persisted payload
    preventWordSkip: true,

    defaultReciterFolder,
    sheikhVolume,
    playCorrectionAudio: boolOr(input.playCorrectionAudio, DEFAULT_RECITATION_SETTINGS.playCorrectionAudio),
    pauseAsrDuringSheikh: boolOr(input.pauseAsrDuringSheikh, DEFAULT_RECITATION_SETTINGS.pauseAsrDuringSheikh),
    autoResumeAsrAfterSheikh: boolOr(
      input.autoResumeAsrAfterSheikh,
      DEFAULT_RECITATION_SETTINGS.autoResumeAsrAfterSheikh,
    ),
    guardAgainstSheikhEcho: boolOr(
      input.guardAgainstSheikhEcho,
      DEFAULT_RECITATION_SETTINGS.guardAgainstSheikhEcho,
    ),

    showLiveTranscript: boolOr(input.showLiveTranscript, DEFAULT_RECITATION_SETTINGS.showLiveTranscript),
    highlightCorrectWords: boolOr(
      input.highlightCorrectWords,
      DEFAULT_RECITATION_SETTINGS.highlightCorrectWords,
    ),
    highlightErrors: boolOr(input.highlightErrors, DEFAULT_RECITATION_SETTINGS.highlightErrors),
    highlightPromptedWords: boolOr(
      input.highlightPromptedWords,
      DEFAULT_RECITATION_SETTINGS.highlightPromptedWords,
    ),
    showCurrentWordIndicator: boolOr(
      input.showCurrentWordIndicator,
      DEFAULT_RECITATION_SETTINGS.showCurrentWordIndicator,
    ),
    showDiagnostics: boolOr(input.showDiagnostics, DEFAULT_RECITATION_SETTINGS.showDiagnostics),

    updatedAtIso: typeof input.updatedAtIso === 'string' ? input.updatedAtIso : '',
  };
}

export function loadRecitationSettings(
  userId: string | null | undefined,
  storage?: Storage | null,
): RecitationSettings {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!store) return normalizeRecitationSettings(DEFAULT_RECITATION_SETTINGS);

  try {
    const raw = store.getItem(getRecitationSettingsStorageKey(userId));
    const unifiedFolder = loadPreferredReciter(userId, store).folder;
    if (!raw) {
      return normalizeRecitationSettings({
        ...DEFAULT_RECITATION_SETTINGS,
        defaultReciterFolder: unifiedFolder,
      });
    }
    const parsed = JSON.parse(raw) as Partial<RecitationSettings>;
    return normalizeRecitationSettings({
      ...parsed,
      defaultReciterFolder: unifiedFolder,
    });
  } catch {
    return normalizeRecitationSettings({
      ...DEFAULT_RECITATION_SETTINGS,
      defaultReciterFolder: loadPreferredReciter(userId, store).folder,
    });
  }
}

export function saveRecitationSettings(
  userId: string | null | undefined,
  partialOrFull: Partial<RecitationSettings>,
  storage?: Storage | null,
): RecitationSettings {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  const current = loadRecitationSettings(userId, store);
  const next = normalizeRecitationSettings({
    ...current,
    ...partialOrFull,
    preventWordSkip: true,
    updatedAtIso: new Date().toISOString(),
  });

  if (store) {
    try {
      store.setItem(getRecitationSettingsStorageKey(userId), JSON.stringify(next));
    } catch {
      // ignore storage quota / privacy-mode errors
    }
    if (partialOrFull.defaultReciterFolder !== undefined) {
      savePreferredReciter(userId, next.defaultReciterFolder, {
        storage: store,
        source: 'local',
        updatedAtMs: Date.parse(next.updatedAtIso) || Date.now(),
        skipRecitationMirror: true,
      });
    }
  }

  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(
        new CustomEvent(RECITATION_SETTINGS_EVENT, {
          detail: { userId: userId ?? 'guest', settings: next },
        }),
      );
    } catch {
      // ignore non-DOM environments
    }
  }

  return next;
}

/**
 * Resets ONLY this user's recitation settings back to safe defaults.
 * NEVER modifies memorization progress, sessions, guest store, or local audio clips.
 */
export function resetRecitationSettings(
  userId: string | null | undefined,
  storage?: Storage | null,
): RecitationSettings {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  const defaults = normalizeRecitationSettings({
    ...DEFAULT_RECITATION_SETTINGS,
    updatedAtIso: new Date().toISOString(),
  });
  if (store) {
    try {
      store.setItem(getRecitationSettingsStorageKey(userId), JSON.stringify(defaults));
    } catch {
      // ignore
    }
    resetPreferredReciter(userId, { storage: store, skipRecitationMirror: true });
  }
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(
        new CustomEvent(RECITATION_SETTINGS_EVENT, {
          detail: { userId: userId ?? 'guest', settings: defaults },
        }),
      );
    } catch {
      // ignore
    }
  }
  return defaults;
}
