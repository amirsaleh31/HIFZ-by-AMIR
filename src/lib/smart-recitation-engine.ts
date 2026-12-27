import type { QuranAyah } from './quran-loader';

export type RecitationMode = 'memorize' | 'test';

export type AudioQualityLevel = 'good' | 'fair' | 'low';

/** Deterministic state machine states for the interactive Sheikh recitation flow. */
export type SheikhSessionState =
  | 'IDLE'
  | 'LISTENING'
  | 'CORRECTING'
  | 'PROMPTING'
  | 'WAITING_REPEAT'
  | 'PAUSED'
  | 'COMPLETED';

export const SHEIKH_STATE_LABELS_AR: Record<SheikhSessionState, string> = {
  IDLE: 'جاهز للبدء',
  LISTENING: 'أستمع لتلاوتك...',
  CORRECTING: 'الشيخ يصحح الكلمة...',
  PROMPTING: 'الشيخ يلقّنك الكلمة...',
  WAITING_REPEAT: 'أعد الكلمة الصحيحة',
  PAUSED: 'متوقف مؤقتًا',
  COMPLETED: 'اكتمل التسميع بنجاح',
};

export type CorrectionScope = 'single_word' | 'with_previous';

export type CorrectionTriggerMode = 'immediate' | 'after_n' | 'manual_only';

export type SilenceBehavior = 'visual_hint' | 'one_word' | 'two_words' | 'to_end_of_ayah' | 'full_ayah';

export function resolveCorrectionTriggerConfig(
  triggerMode: CorrectionTriggerMode,
  afterN: number,
): { enabled: boolean; triggerAfterAttempt: number } {
  const safeN = Math.max(1, Math.min(5, Math.round(afterN) || 2));
  if (triggerMode === 'manual_only') {
    return { enabled: false, triggerAfterAttempt: 99 };
  }
  if (triggerMode === 'immediate') {
    return { enabled: true, triggerAfterAttempt: 1 };
  }
  return { enabled: true, triggerAfterAttempt: safeN };
}

export function resolveAccuracyConfidenceThreshold(advancedAccuracy: boolean): number {
  return advancedAccuracy ? 0.68 : 0.55;
}

export type RecitationErrorType =
  | 'substitution'
  | 'omission'
  | 'repetition'
  | 'order_swap'
  | 'ayah_jump'
  | 'incomplete_ayah'
  | 'pause_forgotten';

export interface QuranWordToken {
  globalIndex: number;
  surahNumber: number;
  ayahNumber: number;
  wordIndexInAyah: number;
  /** Exact unmodified text from the verified Tanzil v1.1 Quran bundle. */
  originalText: string;
  /** Normalized skeletal representation used ONLY for ASR comparison. */
  normalized: string;
  /** Stripped consonant letters (diacritics removed) for hints without altering display text. */
  plainLetters: string;
}

export interface EscalationConfig {
  alertAfterAttempts: number;
  hintAfterAttempts: number;
  replayWordAfterAttempts: number;
  repeatAyahAfterAttempts: number;
}

export const DEFAULT_ESCALATION_CONFIG: EscalationConfig = {
  alertAfterAttempts: 1,
  hintAfterAttempts: 2,
  replayWordAfterAttempts: 3,
  repeatAyahAfterAttempts: 4,
};

export interface ErrorEvent {
  id: string;
  type: RecitationErrorType;
  surahNumber: number;
  ayahNumber: number;
  wordIndex: number;
  expectedWord: string;
  spokenWord: string;
  attemptNumber: number;
  messageAr: string;
  timestampMs: number;
}

export interface PromptedWordEvent {
  id: string;
  surahNumber: number;
  ayahNumber: number;
  wordIndex: number;
  wordText: string;
  timestampMs: number;
}

export interface EngineState {
  cursorIndex: number;
  status: 'listening' | 'locked_error' | 'uncertain' | 'paused_forgotten' | 'completed';
  activeError: ErrorEvent | null;
  lastUncertainMessage: string | null;
  /** Number of failed attempts on the current locked word. */
  currentWordAttempts: number;
  /** Progressive hint level (0 = none, 1..5). */
  hintLevel: number;
  /** Total matched words in order. */
  matchedCount: number;
  /** Immutable ledger of accepted global word indices for the active session/range. */
  acceptedGlobalIndices?: number[];
  /** Recorded confirmed error events (never includes low-confidence uncertain reads or silence prompts). */
  errors: ErrorEvent[];
  /** Words prompted by Sheikh upon silence/hesitation (tracked separately from errors). */
  promptedWords: PromptedWordEvent[];
  /** Global token indices briefly revealed/highlighted during Sheikh prompting. */
  promptedGlobalIndices: number[];
  /** Per-word attempt counts keyed by globalIndex. */
  wordFailureCounts: Record<number, number>;
  /** Last recognized valid word normalized text (used to spot immediate repetitions). */
  lastAcceptedNorm: string;
  /** Timestamp of the most recent speech activity. */
  lastSpeechAtMs: number;
  /** Ayahs that had at least one confirmed error or incomplete jump. */
  ayahsWithErrors: number[];
  /** Number of uncertain low-confidence events ignored safely. */
  uncertainCount: number;
}

/**
 * Normalizes Arabic text strictly for comparing ASR output against the static verified Quran text.
 * NEVER modifies or replaces displayed Quran text.
 */
export function normalizeForQuranMatch(input: string): string {
  return input
    // Remove Quranic annotations, madd signs, tatweel, harakat, BOM
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u08D4-\u08FF\uFEFF]/g, '')
    // Normalize common ASR hamza / alif / ya / ta-marbutah orthographic differences
    .replace(/[ٱأإآ]/g, 'ا')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0621-\u064A\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Produces plain un-voweled Arabic letters solely for progressive letter hints.
 */
export function getPlainArabicLetters(word: string): string {
  return word
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u08D4-\u08FF\uFEFF]/g, '')
    .trim();
}

/**
 * Splits verified ayahs into immutable word tokens with exact surah/ayah/word coordinates.
 */
export function tokenizeVerifiedAyahs(surahNumber: number, ayahs: QuranAyah[]): QuranWordToken[] {
  const tokens: QuranWordToken[] = [];
  let globalIndex = 0;
  for (const ayah of ayahs) {
    const rawWords = ayah.text.split(/\s+/).filter(Boolean);
    let wordIndexInAyah = 0;
    for (const w of rawWords) {
      const normalized = normalizeForQuranMatch(w);
      // Skip standalone waqf/ornament symbols that carry no spoken Arabic letters
      if (!normalized) continue;
      tokens.push({
        globalIndex,
        surahNumber,
        ayahNumber: ayah.number,
        wordIndexInAyah,
        originalText: w,
        normalized,
        plainLetters: getPlainArabicLetters(w),
      });
      globalIndex += 1;
      wordIndexInAyah += 1;
    }
  }
  return tokens;
}

/**
 * Computes Levenshtein edit distance between two short normalized Arabic strings.
 */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[b.length];
}

/**
 * Tolerates well-known harmless ASR orthographic deviations for Hafs Uthmani script
 * (such as dropped medial dagger-alif spellings like الرحمان/الرحمن, هذا/هاذا, السموات/السماوات,
 * or silent alif after plural waw, without accepting genuinely different words).
 */
export function areWordsEquivalentForAsr(expectedNorm: string, spokenNorm: string): boolean {
  if (!expectedNorm || !spokenNorm) return false;
  if (expectedNorm === spokenNorm) return true;

  // Common Uthmani vs standard Imlaei ASR spellings (dagger alif / silent alif)
  const stripWeakAlif = (s: string) => {
    const clean = s.replace(/ء/g, '').replace(/وا$/g, 'و');
    if (clean.length <= 2) return clean;
    // Strip interior alifs only (preserves leading ال / verb prefixes and final endings)
    // and handles adjacent medial dagger-alifs like السماوات vs السموت reliably.
    return clean[0] + clean.slice(1, -1).replace(/ا/g, '') + clean[clean.length - 1];
  };

  if (stripWeakAlif(expectedNorm) === stripWeakAlif(spokenNorm)) {
    const lenDiff = Math.abs(expectedNorm.length - spokenNorm.length);
    const minLen = Math.min(expectedNorm.length, spokenNorm.length);
    // Allow 1 dropped medial dagger-alif on words length >= 3 (e.g., الرحمن/الرحمان, ملك/مالك)
    // and up to 2 on longer words length >= 5 with matching first letter (e.g., السموت/السماوات).
    if (
      (lenDiff <= 1 && minLen >= 3) ||
      (lenDiff <= 2 && minLen >= 5 && expectedNorm[0] === spokenNorm[0])
    ) {
      return true;
    }
  }

  // Handle single hamza drop or soft ASR misspelling on longer words (length >= 5)
  const maxLen = Math.max(expectedNorm.length, spokenNorm.length);
  const dist = editDistance(expectedNorm, spokenNorm);
  if (maxLen >= 5 && dist <= 1) {
    // Ensure first letter matches to avoid accepting wrong verb prefixes (e.g., تعلمون vs يعملون)
    if (expectedNorm[0] === spokenNorm[0]) return true;
  }

  return false;
}

export function createInitialEngineState(nowMs = Date.now()): EngineState {
  return {
    cursorIndex: 0,
    status: 'listening',
    activeError: null,
    lastUncertainMessage: null,
    currentWordAttempts: 0,
    hintLevel: 0,
    matchedCount: 0,
    acceptedGlobalIndices: [],
    errors: [],
    promptedWords: [],
    promptedGlobalIndices: [],
    wordFailureCounts: {},
    lastAcceptedNorm: '',
    lastSpeechAtMs: nowMs,
    ayahsWithErrors: [],
    uncertainCount: 0,
  };
}

export function errorTypeLabelAr(type: RecitationErrorType): string {
  switch (type) {
    case 'substitution':
      return 'استبدال كلمة بكلمة أخرى';
    case 'omission':
      return 'حذف كلمة';
    case 'repetition':
      return 'تكرار كلمة';
    case 'order_swap':
      return 'تقديم أو تأخير كلمات';
    case 'ayah_jump':
      return 'انتقال إلى آية قبل إكمال الآية الحالية';
    case 'incomplete_ayah':
      return 'عدم إكمال نهاية الآية';
    case 'pause_forgotten':
      return 'توقف ونسيان';
  }
}

export function computeHintText(token: QuranWordToken | undefined, level: number): string | null {
  if (!token || level <= 1) return null;
  const letters = token.plainLetters;
  if (!letters) return null;
  const chars = Array.from(letters);
  if (level === 2) {
    return `تبدأ الكلمة بحرف «${chars[0]}» (${chars.length} حروف تقريبًا).`;
  }
  if (level >= 3) {
    const revealCount = Math.max(2, Math.ceil(chars.length / 2));
    return `بداية الكلمة: «${chars.slice(0, revealCount).join('')}…»`;
  }
  return null;
}

export function computeProgressiveHintLevel(
  attempts: number,
  maxAutoHelpLevel: number,
  config: EscalationConfig = DEFAULT_ESCALATION_CONFIG,
): number {
  let raw = 0;
  if (attempts >= config.repeatAyahAfterAttempts) raw = 5;
  else if (attempts >= config.replayWordAfterAttempts) raw = 4;
  else if (attempts >= config.hintAfterAttempts) raw = 2;
  else if (attempts >= config.alertAfterAttempts) raw = 1;
  return Math.min(raw, Math.max(0, Math.min(5, maxAutoHelpLevel)));
}

export interface ProcessWordInput {
  state: EngineState;
  tokens: QuranWordToken[];
  spokenRaw: string;
  confidence: number;
  audioQuality: AudioQualityLevel;
  mode: RecitationMode;
  maxAutoHelpLevel: number;
  minConfidence?: number;
  config?: EscalationConfig;
  nowMs?: number;
  /** True while Sheikh audio is playing, paused, or inside the post-audio echo cooldown. */
  suppressed?: boolean;
  /**
   * True when the word originated from an unstable interim transcript whose earlier prefix changed.
   * Speculative words may advance cursorIndex on a verified match, but NEVER record a false error.
   */
  speculative?: boolean;
}

/**
 * Evaluates a single newly spoken Arabic word against the exact current cursor position.
 * Enforces strict NO-SKIP locking: the cursor NEVER advances past an unmatched word.
 */
export function processSpokenWord(input: ProcessWordInput): EngineState {
  const {
    state,
    tokens,
    spokenRaw,
    confidence,
    audioQuality,
    mode,
    maxAutoHelpLevel,
    minConfidence = resolveAccuracyConfidenceThreshold(false),
    config = DEFAULT_ESCALATION_CONFIG,
    nowMs = Date.now(),
    suppressed = false,
    speculative = false,
  } = input;

  // Strict echo prevention: ignore any buffered/delayed input while Sheikh audio is active or cooling down.
  if (suppressed) return state;

  if (state.status === 'completed' || state.cursorIndex >= tokens.length) {
    return { ...state, status: 'completed' };
  }

  const spokenNorm = normalizeForQuranMatch(spokenRaw);
  if (!spokenNorm) return state;

  const expected = tokens[state.cursorIndex];
  const isWordEquivalent = areWordsEquivalentForAsr(expected.normalized, spokenNorm);

  // Low confidence or poor microphone quality -> ask to repeat instead of issuing a false error
  if (audioQuality === 'low' || (confidence > 0 && confidence < minConfidence)) {
    // Allow verified match (exact or approved ASR equivalent) only at borderline confidence (0.40+)
    // AND only when microphone quality is NOT 'low' (preserves clipping & heavy-noise protection).
    if (confidence >= 0.4 && audioQuality !== 'low' && isWordEquivalent) {
      // proceed to normal match
    } else {
      return {
        ...state,
        status: state.activeError ? 'locked_error' : 'uncertain',
        // Preserve activeError when locked so the correction prompt isn't silently erased
        activeError: state.activeError,
        uncertainCount: state.uncertainCount + 1,
        lastSpeechAtMs: nowMs,
        lastUncertainMessage:
          audioQuality === 'low'
            ? 'جودة الصوت منخفضة أو يوجد ضوضاء؛ لم يُسجّل خطأ. يُرجى إعادة نطق الكلمة بوضوح.'
            : 'لم يستطع النظام التأكد من الكلمة بدقة كافية؛ يُرجى إعادة المحاولة دون احتساب خطأ.',
      };
    }
  }

  // Exact or ASR-equivalent match -> advance cursor cleanly!
  if (isWordEquivalent) {
    const nextCursor = state.cursorIndex + 1;
    const completed = nextCursor >= tokens.length;
    const prevAccepted = state.acceptedGlobalIndices ?? [];
    const acceptedGlobalIndices = prevAccepted.includes(expected.globalIndex)
      ? prevAccepted
      : [...prevAccepted, expected.globalIndex];
    return {
      ...state,
      cursorIndex: nextCursor,
      status: completed ? 'completed' : 'listening',
      activeError: null,
      lastUncertainMessage: null,
      currentWordAttempts: 0,
      hintLevel: 0,
      promptedGlobalIndices: [],
      matchedCount: state.matchedCount + 1,
      acceptedGlobalIndices,
      lastAcceptedNorm: expected.normalized,
      lastSpeechAtMs: nowMs,
    };
  }

  // Speculative interim word that followed a revised earlier prefix -> hold as pending until final!
  if (speculative) {
    return {
      ...state,
      status: state.activeError ? 'locked_error' : 'uncertain',
      activeError: state.activeError,
      lastSpeechAtMs: nowMs,
    };
  }

  // Classify the specific error type without advancing cursor!
  let errorType: RecitationErrorType = 'substitution';
  let messageAr = `اختلاف محتمل في الكلمة رقم ${expected.wordIndexInAyah + 1} من الآية ${expected.ayahNumber}. أعد نطق الكلمة المطلوبة قبل المتابعة.`;

  // Check repetition of immediately preceding accepted word
  if (state.lastAcceptedNorm && areWordsEquivalentForAsr(state.lastAcceptedNorm, spokenNorm)) {
    errorType = 'repetition';
    messageAr = `تم تكرار الكلمة السابقة في الآية ${expected.ayahNumber}. انتقل للكلمة التالية المطلوبة.`;
  } else {
    // Look ahead inside the same ayah & next ayahs to distinguish omission / order_swap / ayah_jump
    const nextSameAyah = tokens[state.cursorIndex + 1];
    const afterNext = tokens[state.cursorIndex + 2];
    if (
      nextSameAyah &&
      nextSameAyah.ayahNumber === expected.ayahNumber &&
      areWordsEquivalentForAsr(nextSameAyah.normalized, spokenNorm)
    ) {
      errorType = 'omission';
      messageAr = `يبدو أنه تم حذف كلمة في الآية ${expected.ayahNumber} وتجاوزها إلى كلمة تالية. توقف وأعد قراءة الكلمة المطلوبة.`;
    } else if (
      afterNext &&
      afterNext.ayahNumber === expected.ayahNumber &&
      areWordsEquivalentForAsr(afterNext.normalized, spokenNorm)
    ) {
      errorType = 'order_swap';
      messageAr = `يبدو أن هناك تقديمًا أو تأخيرًا في ترتيب الكلمات أو حذفًا في الآية ${expected.ayahNumber}. راجع موضعك وأعد القراءة بالترتيب.`;
    } else {
      const lookaheadAyahMatch = tokens
        .slice(state.cursorIndex + 1, Math.min(tokens.length, state.cursorIndex + 25))
        .find(
          (t) =>
            t.ayahNumber > expected.ayahNumber &&
            t.normalized.length >= 3 &&
            areWordsEquivalentForAsr(t.normalized, spokenNorm),
        );
      if (lookaheadAyahMatch) {
        const remainingInCurrent = tokens.filter(
          (t) => t.ayahNumber === expected.ayahNumber && t.globalIndex >= state.cursorIndex,
        ).length;
        if (remainingInCurrent <= 2) {
          errorType = 'incomplete_ayah';
          messageAr = `تم الانتقال إلى الآية ${lookaheadAyahMatch.ayahNumber} قبل إكمال نهاية الآية ${expected.ayahNumber}. أتمّ الآية أولًا.`;
        } else {
          errorType = 'ayah_jump';
          messageAr = `تم الانتقال إلى الآية ${lookaheadAyahMatch.ayahNumber} قبل إتمام الآية ${expected.ayahNumber}. عد لإكمال الآية الحالية.`;
        }
      }
    }
  }

  const nextAttempts = state.currentWordAttempts + 1;
  const prevWordFails = state.wordFailureCounts[expected.globalIndex] ?? 0;
  const nextWordFailureCounts = {
    ...state.wordFailureCounts,
    [expected.globalIndex]: prevWordFails + 1,
  };
  const nextAyahsWithErrors = state.ayahsWithErrors.includes(expected.ayahNumber)
    ? state.ayahsWithErrors
    : [...state.ayahsWithErrors, expected.ayahNumber];

  const event: ErrorEvent = {
    id: `err_${nowMs}_${expected.globalIndex}_${nextAttempts}`,
    type: errorType,
    surahNumber: expected.surahNumber,
    ayahNumber: expected.ayahNumber,
    wordIndex: expected.wordIndexInAyah,
    expectedWord: expected.originalText,
    spokenWord: spokenRaw.trim(),
    attemptNumber: nextAttempts,
    messageAr,
    timestampMs: nowMs,
  };

  // In Test mode, NEVER give automatic hints
  const nextHintLevel =
    mode === 'test'
      ? 0
      : Math.max(state.hintLevel, computeProgressiveHintLevel(nextAttempts, maxAutoHelpLevel, config));

  return {
    ...state,
    status: 'locked_error',
    activeError: event,
    lastUncertainMessage: null,
    currentWordAttempts: nextAttempts,
    hintLevel: nextHintLevel,
    errors: [...state.errors, event],
    wordFailureCounts: nextWordFailureCounts,
    lastSpeechAtMs: nowMs,
    ayahsWithErrors: nextAyahsWithErrors,
  };
}

/**
 * Decides whether Sheikh audio correction should trigger on the latest mistake attempt,
 * and whether to play a single word, word+previous, or escalate to full ayah.
 */
export function resolveErrorCorrectionAction(params: {
  enabled: boolean;
  attemptNumber: number;
  triggerAfterAttempt: number;
  scope: CorrectionScope;
  ayahWords: QuranWordToken[];
  currentWordIndexInAyah: number;
}): {
  shouldPlay: boolean;
  isEscalatedFullAyah: boolean;
  wordStartIndex: number;
  wordEndIndex: number;
} {
  if (!params.enabled || params.attemptNumber < params.triggerAfterAttempt) {
    return {
      shouldPlay: false,
      isEscalatedFullAyah: false,
      wordStartIndex: params.currentWordIndexInAyah,
      wordEndIndex: params.currentWordIndexInAyah,
    };
  }

  const escalateThreshold = Math.max(params.triggerAfterAttempt + 2, 4);
  if (params.attemptNumber >= escalateThreshold) {
    return {
      shouldPlay: true,
      isEscalatedFullAyah: true,
      wordStartIndex: 0,
      wordEndIndex: Math.max(0, params.ayahWords.length - 1),
    };
  }

  const startIdx =
    params.scope === 'with_previous' && params.currentWordIndexInAyah > 0
      ? params.currentWordIndexInAyah - 1
      : params.currentWordIndexInAyah;

  return {
    shouldPlay: true,
    isEscalatedFullAyah: false,
    wordStartIndex: startIdx,
    wordEndIndex: params.currentWordIndexInAyah,
  };
}

/**
 * Resolves the exact word range to prompt when the student hesitates / stays silent.
 * Completely independent from the error-count escalation ladder.
 */
export function resolveSilencePromptTarget(
  ayahWords: QuranWordToken[],
  currentWordIndexInAyah: number,
  behavior: SilenceBehavior,
): {
  mode: 'visual_hint' | 'word_segment' | 'full_ayah';
  wordStartIndex: number;
  wordEndIndex: number;
  globalIndices: number[];
} {
  const cur = ayahWords[currentWordIndexInAyah];
  if (!cur) {
    return { mode: 'visual_hint', wordStartIndex: -1, wordEndIndex: -1, globalIndices: [] };
  }
  if (behavior === 'visual_hint') {
    return {
      mode: 'visual_hint',
      wordStartIndex: currentWordIndexInAyah,
      wordEndIndex: currentWordIndexInAyah,
      globalIndices: [cur.globalIndex],
    };
  }
  if (behavior === 'full_ayah') {
    return {
      mode: 'full_ayah',
      wordStartIndex: 0,
      wordEndIndex: Math.max(0, ayahWords.length - 1),
      globalIndices: [cur.globalIndex],
    };
  }
  if (behavior === 'to_end_of_ayah') {
    const endIdx = Math.max(currentWordIndexInAyah, ayahWords.length - 1);
    const globalIndices = ayahWords.slice(currentWordIndexInAyah, endIdx + 1).map((t) => t.globalIndex);
    return {
      mode: 'word_segment',
      wordStartIndex: currentWordIndexInAyah,
      wordEndIndex: endIdx,
      globalIndices,
    };
  }
  const count = behavior === 'two_words' ? 2 : 1;
  const endIdx = Math.min(ayahWords.length - 1, currentWordIndexInAyah + count - 1);
  const globalIndices = ayahWords.slice(currentWordIndexInAyah, endIdx + 1).map((t) => t.globalIndex);
  return {
    mode: 'word_segment',
    wordStartIndex: currentWordIndexInAyah,
    wordEndIndex: endIdx,
    globalIndices,
  };
}

export interface ExpectedPromptTarget {
  mode: 'visual_hint' | 'word_segment' | 'full_ayah';
  surahNumber: number;
  ayahNumber: number;
  cursorIndex: number;
  expectedGlobalIndex: number;
  expectedWordText: string;
  wordStartIndex: number;
  wordEndIndex: number;
  globalIndices: number[];
  ayahWordCount: number;
}

export type PromptTargetFailureReason =
  | 'ok'
  | 'empty_tokens'
  | 'completed'
  | 'invalid_cursor'
  | 'progress_mismatch'
  | 'token_index_mismatch'
  | 'ayah_word_missing';

export interface PromptTargetDiagnosis {
  target: ExpectedPromptTarget | null;
  reason: PromptTargetFailureReason;
}

/**
 * Single source of truth for silence-prompt target resolution with explicit diagnostics.
 * Validates cursor integer bounds, token globalIndex alignment, and matchedCount consistency
 * so uncertain/inconsistent states NEVER guess or fall back to word 0 (first word of the ayah).
 */
export function diagnosePromptTargetResolution(params: {
  tokens: QuranWordToken[];
  state: EngineState;
  behavior: SilenceBehavior;
}): PromptTargetDiagnosis {
  const { tokens, state, behavior } = params;
  if (!tokens.length) return { target: null, reason: 'empty_tokens' };
  if (state.status === 'completed') return { target: null, reason: 'completed' };
  if (!Number.isInteger(state.cursorIndex) || state.cursorIndex < 0) {
    return { target: null, reason: 'invalid_cursor' };
  }
  if (state.cursorIndex >= tokens.length) {
    return { target: null, reason: 'completed' };
  }
  if (!Number.isInteger(state.matchedCount) || state.matchedCount !== state.cursorIndex) {
    return { target: null, reason: 'progress_mismatch' };
  }

  const expected = tokens[state.cursorIndex];
  if (!expected) return { target: null, reason: 'invalid_cursor' };
  if (expected.globalIndex !== state.cursorIndex) {
    return { target: null, reason: 'token_index_mismatch' };
  }

  const ayahWords = tokens.filter(
    (t) => t.surahNumber === expected.surahNumber && t.ayahNumber === expected.ayahNumber,
  );
  if (!ayahWords.length) return { target: null, reason: 'ayah_word_missing' };

  const indexInAyah = ayahWords.findIndex((t) => t.globalIndex === expected.globalIndex);
  if (indexInAyah < 0) return { target: null, reason: 'ayah_word_missing' };

  const resolved = resolveSilencePromptTarget(ayahWords, indexInAyah, behavior);
  if (resolved.wordStartIndex < 0 || resolved.wordEndIndex < resolved.wordStartIndex) {
    return { target: null, reason: 'ayah_word_missing' };
  }

  return {
    reason: 'ok',
    target: {
      mode: resolved.mode,
      surahNumber: expected.surahNumber,
      ayahNumber: expected.ayahNumber,
      cursorIndex: state.cursorIndex,
      expectedGlobalIndex: expected.globalIndex,
      expectedWordText: expected.originalText,
      wordStartIndex: resolved.wordStartIndex,
      wordEndIndex: resolved.wordEndIndex,
      globalIndices: resolved.globalIndices,
      ayahWordCount: ayahWords.length,
    },
  };
}

/**
 * Single source of truth for silence-prompt target resolution.
 * Always derives the exact expected word/range from the live EngineState cursor.
 * Returns null if the session/range is completed or position cannot be verified,
 * guaranteeing it NEVER falls back to word 0 (first word of the ayah).
 */
export function resolveExpectedPromptTarget(params: {
  tokens: QuranWordToken[];
  state: EngineState;
  behavior: SilenceBehavior;
}): ExpectedPromptTarget | null {
  return diagnosePromptTargetResolution(params).target;
}

/**
 * Verifies that a deferred prompt callback still belongs to the exact active session,
 * request generation, ayah, and word cursor before playing or mutating state.
 */
export function shouldExecuteDeferredPrompt(params: {
  activeSessionId: number;
  requestSessionId: number;
  activeRequestId: number;
  requestId: number;
  phase: 'idle' | 'active' | 'paused' | 'ended';
  engineStatus: EngineState['status'];
  currentCursorIndex: number;
  expectedCursorIndex: number;
  currentAyahNumber: number | null;
  expectedAyahNumber: number;
  currentGlobalIndex: number | null;
  expectedGlobalIndex: number;
}): boolean {
  if (params.activeSessionId !== params.requestSessionId) return false;
  if (params.activeRequestId !== params.requestId) return false;
  if (params.phase !== 'active') return false;
  if (params.engineStatus === 'completed') return false;
  if (params.currentCursorIndex !== params.expectedCursorIndex) return false;
  if (params.currentAyahNumber !== params.expectedAyahNumber) return false;
  if (params.currentGlobalIndex !== params.expectedGlobalIndex) return false;
  return true;
}

/**
 * Records a Sheikh silence/hesitation prompt WITHOUT inflating recorded mistakes (errors)
 * or advancing the student's cursor. Separate from the error-count escalation ladder.
 */
export function registerSilencePrompt(
  state: EngineState,
  tokens: QuranWordToken[],
  promptedGlobalIndices: number[],
  behavior: SilenceBehavior,
  nowMs = Date.now(),
  suppressed = false,
): EngineState {
  if (suppressed || state.status === 'completed' || state.cursorIndex >= tokens.length) {
    return state;
  }
  const expected = tokens[state.cursorIndex];
  const alreadyRecorded = state.promptedWords.some(
    (p) =>
      p.surahNumber === expected.surahNumber &&
      p.ayahNumber === expected.ayahNumber &&
      p.wordIndex === expected.wordIndexInAyah,
  );
  const promptedWords = alreadyRecorded
    ? state.promptedWords
    : [
        ...state.promptedWords,
        {
          id: `prompt_${nowMs}_${expected.globalIndex}`,
          surahNumber: expected.surahNumber,
          ayahNumber: expected.ayahNumber,
          wordIndex: expected.wordIndexInAyah,
          wordText: expected.originalText,
          timestampMs: nowMs,
        },
      ];

  const nextHintLevel =
    behavior === 'visual_hint' ? Math.max(state.hintLevel, 2) : state.hintLevel;

  return {
    ...state,
    status: state.activeError || state.status === 'locked_error' ? 'locked_error' : 'paused_forgotten',
    activeError: state.activeError,
    hintLevel: nextHintLevel,
    promptedWords,
    promptedGlobalIndices,
    lastSpeechAtMs: nowMs,
  };
}

/**
 * Legacy helper retained for backward compatibility with existing tests/callers.
 * Handles prolonged silence/pause detection after the configured wait threshold.
 */
export function registerPauseTimeout(
  state: EngineState,
  tokens: QuranWordToken[],
  mode: RecitationMode,
  maxAutoHelpLevel: number,
  nowMs = Date.now(),
): EngineState {
  if (state.status === 'completed' || state.cursorIndex >= tokens.length) return state;
  const expected = tokens[state.cursorIndex];
  const alreadyPaused = state.status === 'paused_forgotten';

  const nextHintLevel =
    mode === 'test'
      ? 0
      : Math.min(Math.max(1, maxAutoHelpLevel), Math.max(state.hintLevel + (alreadyPaused ? 1 : 0), 1));

  if (alreadyPaused && state.hintLevel === nextHintLevel) {
    return state;
  }

  const nextAyahsWithErrors = state.ayahsWithErrors.includes(expected.ayahNumber)
    ? state.ayahsWithErrors
    : [...state.ayahsWithErrors, expected.ayahNumber];

  const errors = alreadyPaused
    ? state.errors
    : [
        ...state.errors,
        {
          id: `pause_${nowMs}_${expected.globalIndex}`,
          type: 'pause_forgotten' as const,
          surahNumber: expected.surahNumber,
          ayahNumber: expected.ayahNumber,
          wordIndex: expected.wordIndexInAyah,
          expectedWord: expected.originalText,
          spokenWord: '',
          attemptNumber: state.currentWordAttempts + 1,
          messageAr: `توقفت عند الكلمة رقم ${expected.wordIndexInAyah + 1} من الآية ${expected.ayahNumber}. خذ وقتك أو اطلب تلميحًا.`,
          timestampMs: nowMs,
        },
      ];

  return {
    ...state,
    status: state.activeError || state.status === 'locked_error' ? 'locked_error' : 'paused_forgotten',
    activeError: state.activeError,
    hintLevel: nextHintLevel,
    errors,
    ayahsWithErrors: nextAyahsWithErrors,
    lastSpeechAtMs: nowMs,
  };
}

/**
 * Splits an incremental ASR transcript chunk into newly appended (or corrected trailing)
 * Arabic words compared to the previously processed words for that result index.
 * Preserves exact spoken word order and never drops a corrected final word of equal length.
 */
export function extractNewTranscriptWords(previousText: string, currentText: string): string[] {
  const prevWords = previousText.trim().split(/\s+/).filter(Boolean);
  const currWords = currentText.trim().split(/\s+/).filter(Boolean);
  if (currWords.length === 0) return [];
  if (prevWords.length === 0) return currWords;

  let prefixLen = 0;
  const maxPrefix = Math.min(prevWords.length, currWords.length);
  while (prefixLen < maxPrefix) {
    const pNorm = normalizeForQuranMatch(prevWords[prefixLen]);
    const cNorm = normalizeForQuranMatch(currWords[prefixLen]);
    if (pNorm !== cNorm) break;
    prefixLen += 1;
  }

  if (prefixLen === prevWords.length) {
    if (currWords.length <= prevWords.length) return [];
    return currWords.slice(prevWords.length);
  }

  // If the transcript revised an earlier word (e.g., interim correction in final),
  // return the corrected words from the first divergence point onward.
  return currWords.slice(prefixLen);
}

export type AsrWordDisposition = 'accepted' | 'pending' | 'rejected' | 'suppressed';

export interface AsrWordSlot {
  word: string;
  normalized: string;
  /** True ONLY after processSpokenWord() matched this word and advanced cursorIndex. */
  accepted: boolean;
  /** True after processSpokenWord() recorded a confirmed error for this exact normalized word. */
  errorRecorded: boolean;
  /** True while waiting to be re-evaluated (low quality, low confidence, suppressed, or speculative mismatch). */
  pending: boolean;
  /** Last processing disposition recorded for this word slot. */
  lastDisposition: AsrWordDisposition;
  /** Last confidence evaluated for this word slot. */
  lastConfidence: number;
  /** Last audio quality level observed when this word slot was evaluated. */
  lastQuality: AudioQualityLevel;
  /** Cursor position when this slot was last evaluated. */
  evaluatedAtCursor: number;
  /** Generation number of the result entry when this slot was emitted. */
  generation: number;
  /** Unique sequential occurrence ID within the tracker lifecycle. */
  tokenId: number;
}

export interface AsrResultEntryState {
  epoch: number;
  resultIndex: number;
  generation: number;
  finalized: boolean;
  lastTranscriptNorm: string;
  /** Dispatched word strings kept aligned with the latest transcript snapshot. */
  emittedWords: string[];
  /** Per-position tracking separating extracted vs accepted vs pending slots. */
  slots: AsrWordSlot[];
}

export interface AsrDeltaWord {
  word: string;
  normalized: string;
  entryKey: string;
  epoch: number;
  resultIndex: number;
  generation: number;
  wordPos: number;
  tokenId: number;
  isRetry: boolean;
  /** True when the word follows an unstable interim revision of an earlier word. */
  speculative: boolean;
}

export interface AsrResultTracker {
  entries: Map<number, AsrResultEntryState>;
  epochEntries: Map<string, AsrResultEntryState>;
  epoch: number;
  nextTokenId: number;
  /** Count of pending word occurrences preserved across interim/final and restarts. */
  pendingHistory: Array<{ normalized: string; word: string; epoch: number; resultIndex: number; wordPos: number }>;
  /** Advances to a new recognition epoch on ASR restart without discarding accepted-history metadata. */
  beginNextEpoch: () => void;
  /** Full reset for a brand-new session or intentional ayah restart. */
  clear: () => void;
}

/**
 * Tracks per-(epoch, resultIndex) SpeechRecognition progress across interim, final,
 * revised, reused-index, and restarted ASR events.
 * Guarantees:
 * - Extracted words are strictly separated from accepted words (`slot.accepted`).
 * - Low-confidence or low-audioQuality interim words remain `pending` so subsequent
 *   final or improved-quality events re-evaluate them instead of dropping them forever.
 * - Already accepted words are NEVER re-emitted to cause false substitution/repetition errors
 *   when Chrome revises an earlier word in interim or final transcripts.
 * - Reused resultIndex after `isFinal: true` safely increments generation when new words appear.
 * - Restarting SpeechRecognition advances `epoch` so fresh results never collide with old indices.
 */
export function createAsrResultTracker(): AsrResultTracker {
  const entries = new Map<number, AsrResultEntryState>();
  const epochEntries = new Map<string, AsrResultEntryState>();
  const tracker: AsrResultTracker = {
    entries,
    epochEntries,
    epoch: 0,
    nextTokenId: 1,
    pendingHistory: [],
    beginNextEpoch: () => {
      // Preserve snapshot of any unresolved pending words from the ending epoch
      const unresolved: Array<{ normalized: string; word: string; epoch: number; resultIndex: number; wordPos: number }> = [];
      for (const entry of epochEntries.values()) {
        for (let i = 0; i < entry.slots.length; i++) {
          const s = entry.slots[i];
          if (s && s.pending && !s.accepted) {
            unresolved.push({
              normalized: s.normalized,
              word: s.word,
              epoch: entry.epoch,
              resultIndex: entry.resultIndex,
              wordPos: i,
            });
          }
        }
      }
      tracker.pendingHistory = unresolved;
      tracker.epoch += 1;
      // Clear current-epoch index shortcut map so new ASR instance resultIndex 0 starts cleanly
      entries.clear();
    },
    clear: () => {
      entries.clear();
      epochEntries.clear();
      tracker.epoch = 0;
      tracker.nextTokenId = 1;
      tracker.pendingHistory = [];
    },
  };
  return tracker;
}

function getAcceptedPrefixBoundary(slots: AsrWordSlot[], currNorms: string[]): {
  acceptedCount: number;
  startIdx: number;
  prefixRevised: boolean;
} {
  let acceptedCount = 0;
  for (let i = 0; i < slots.length; i++) {
    if (slots[i]?.accepted) acceptedCount += 1;
    else break;
  }
  if (acceptedCount === 0) {
    return { acceptedCount: 0, startIdx: 0, prefixRevised: false };
  }

  // Exact/equivalent 1-to-1 prefix match
  let matchedAll = currNorms.length >= acceptedCount;
  let exactAll = matchedAll;
  if (matchedAll) {
    for (let i = 0; i < acceptedCount; i++) {
      if (slots[i].normalized !== currNorms[i]) {
        exactAll = false;
      }
      if (!areWordsEquivalentForAsr(slots[i].normalized, currNorms[i])) {
        matchedAll = false;
        break;
      }
    }
  }
  if (matchedAll) {
    return { acceptedCount, startIdx: acceptedCount, prefixRevised: !exactAll };
  }

  // Case 1: Chrome revised an earlier accepted word 1-to-1 (e.g. بسم -> باسم while الله stays at index 1)
  // or split an accepted word into two (e.g. بس م الله الرحمن). Locate the last accepted word anchor.
  const lastAcceptedNorm = slots[acceptedCount - 1].normalized;
  const searchFrom = Math.max(0, acceptedCount - 2);
  const searchTo = Math.min(currNorms.length - 1, acceptedCount + 1);
  for (let k = searchTo; k >= searchFrom; k--) {
    if (areWordsEquivalentForAsr(lastAcceptedNorm, currNorms[k])) {
      return { acceptedCount, startIdx: k + 1, prefixRevised: true };
    }
  }

  // Case 2: Chrome merged accepted prefix words together (e.g. بسم الله -> بسمالله)
  let accJoined = '';
  for (let i = 0; i < acceptedCount; i++) accJoined += slots[i].normalized;
  let currJoined = '';
  for (let k = 0; k < currNorms.length; k++) {
    currJoined += currNorms[k];
    if (currJoined === accJoined) {
      return { acceptedCount, startIdx: k + 1, prefixRevised: true };
    }
    if (currJoined.length > accJoined.length) break;
  }

  // Fallback: never re-emit already accepted prefix positions
  return {
    acceptedCount,
    startIdx: Math.min(acceptedCount, currNorms.length),
    prefixRevised: true,
  };
}

function shouldRetryPendingSlot(params: {
  slot: AsrWordSlot;
  currNorm: string;
  isFinal: boolean;
  effectiveConfidence: number;
  minThreshold: number;
  audioQuality: AudioQualityLevel;
}): boolean {
  const { slot, currNorm, isFinal, effectiveConfidence, minThreshold, audioQuality } = params;
  if (!slot.pending || slot.accepted) return false;
  if (isFinal) return true;
  if (slot.normalized !== currNorm) return true;
  if (slot.lastDisposition === 'suppressed') return true;
  if (slot.lastQuality === 'low' && audioQuality !== 'low') return true;
  if (slot.lastConfidence < minThreshold && effectiveConfidence >= minThreshold) return true;
  if (effectiveConfidence > slot.lastConfidence + 0.05 && audioQuality !== 'low') return true;
  return false;
}

export function extractAsrResultDelta(params: {
  tracker: AsrResultTracker;
  resultIndex: number;
  transcript: string;
  isFinal: boolean;
  rawConfidence: number;
  /** Unified confidence threshold (prefer passing resolveAccuracyConfidenceThreshold(advancedAccuracy)). */
  minConfidence?: number;
  /** Deprecated alias kept for backwards compatibility with existing callers/tests. */
  interimMinConfidence?: number;
  /** Convenience flag to derive unified threshold when minConfidence is not explicitly passed. */
  advancedAccuracy?: boolean;
  /** Current live microphone quality so low-quality interim slots remain pending and retry on recovery. */
  audioQuality?: AudioQualityLevel;
}): {
  wordsToProcess: string[];
  itemsToProcess: AsrDeltaWord[];
  effectiveConfidence: number;
  hasSpeechActivity: boolean;
  ignoredDuplicateFinal: boolean;
} {
  const unifiedThreshold =
    params.interimMinConfidence ??
    params.minConfidence ??
    resolveAccuracyConfidenceThreshold(Boolean(params.advancedAccuracy));
  const audioQuality: AudioQualityLevel = params.audioQuality ?? 'good';
  const currWords = params.transcript.trim().split(/\s+/).filter(Boolean);
  const currNorms = currWords.map((w) => normalizeForQuranMatch(w));
  const currNormJoined = currNorms.filter(Boolean).join(' ');
  const epoch = params.tracker.epoch;
  const entryKey = `${epoch}:${params.resultIndex}`;

  const existing: AsrResultEntryState = params.tracker.epochEntries.get(entryKey) ?? {
    epoch,
    resultIndex: params.resultIndex,
    generation: 0,
    finalized: false,
    lastTranscriptNorm: '',
    emittedWords: [],
    slots: [],
  };

  const hasPendingSlot = existing.slots.some((s) => s && s.pending && !s.accepted);

  if (existing.finalized) {
    // Truly identical repeated final with no unresolved pending slots -> ignore safely
    if (currNormJoined === existing.lastTranscriptNorm && !hasPendingSlot) {
      return {
        wordsToProcess: [],
        itemsToProcess: [],
        effectiveConfidence: 0,
        hasSpeechActivity: false,
        ignoredDuplicateFinal: params.isFinal,
      };
    }

    // Reused resultIndex after isFinal with genuinely new trailing content -> advance generation!
    const { startIdx } = getAcceptedPrefixBoundary(existing.slots, currNorms);
    const hasNewContent = currWords.length > existing.slots.length || (currWords.length > startIdx && currNormJoined !== existing.lastTranscriptNorm);
    if (!hasPendingSlot && !hasNewContent) {
      return {
        wordsToProcess: [],
        itemsToProcess: [],
        effectiveConfidence: 0,
        hasSpeechActivity: false,
        ignoredDuplicateFinal: params.isFinal,
      };
    }
    if (currNormJoined !== existing.lastTranscriptNorm) {
      existing.generation += 1;
      existing.finalized = false;
    }
  }

  const effectiveConfidence = params.isFinal
    ? params.rawConfidence > 0
      ? params.rawConfidence
      : 0.72
    : params.rawConfidence;

  // Low-confidence interim result -> DO NOT consume any words; keep speech timer alive only.
  if (!params.isFinal && effectiveConfidence < unifiedThreshold) {
    return {
      wordsToProcess: [],
      itemsToProcess: [],
      effectiveConfidence,
      hasSpeechActivity: currWords.length > 0,
      ignoredDuplicateFinal: false,
    };
  }

  const itemsToProcess: AsrDeltaWord[] = [];
  const nextSlots: AsrWordSlot[] = [];

  if (existing.slots.length === 0) {
    for (let i = 0; i < currWords.length; i++) {
      const tokenId = params.tracker.nextTokenId++;
      const slot: AsrWordSlot = {
        word: currWords[i],
        normalized: currNorms[i],
        accepted: false,
        errorRecorded: false,
        pending: false,
        lastDisposition: 'accepted',
        lastConfidence: effectiveConfidence,
        lastQuality: audioQuality,
        evaluatedAtCursor: -1,
        generation: existing.generation,
        tokenId,
      };
      nextSlots.push(slot);
      itemsToProcess.push({
        word: currWords[i],
        normalized: currNorms[i],
        entryKey,
        epoch,
        resultIndex: params.resultIndex,
        generation: existing.generation,
        wordPos: i,
        tokenId,
        isRetry: false,
        // Interim hypotheses may accept exact verified matches immediately,
        // but must NEVER record premature false errors before isFinal settles.
        speculative: !params.isFinal,
      });
    }
  } else {
    const { acceptedCount, startIdx, prefixRevised } = getAcceptedPrefixBoundary(existing.slots, currNorms);

    // Keep accepted prefix slots intact — NEVER re-emit or erase accepted words!
    if (acceptedCount > 0) {
      // A shortened/truncated interim hypothesis must NEVER shrink or overwrite accepted slots.
      if (!params.isFinal && currWords.length < acceptedCount) {
        return {
          wordsToProcess: [],
          itemsToProcess: [],
          effectiveConfidence,
          hasSpeechActivity: currWords.length > 0,
          ignoredDuplicateFinal: false,
        };
      }

      // Align accepted prefix slots directly with currWords[0..startIdx-1]
      // (handles 1-to-1 revisions, splits, AND merges such as 'بسم الله' -> 'بسمالله')
      for (let i = 0; i < Math.min(startIdx, currWords.length); i++) {
        const mappedSlot = i < acceptedCount && startIdx === acceptedCount ? existing.slots[i] : undefined;
        if (mappedSlot) {
          nextSlots.push(mappedSlot);
        } else {
          nextSlots.push({
            word: currWords[i],
            normalized: currNorms[i],
            accepted: true,
            errorRecorded: false,
            pending: false,
            lastDisposition: 'accepted',
            lastConfidence: effectiveConfidence,
            lastQuality: audioQuality,
            evaluatedAtCursor: -1,
            generation: existing.generation,
            tokenId: existing.slots[Math.min(i, acceptedCount - 1)]?.tokenId ?? params.tracker.nextTokenId++,
          });
        }
      }

      // If a final transcript arrived shorter than the already-accepted prefix,
      // retain the trailing accepted slots so they can NEVER be re-emitted later.
      for (let i = nextSlots.length; i < acceptedCount; i++) {
        nextSlots.push(existing.slots[i]);
      }

      // Check whether any unaccepted word exists past the accepted boundary
      const unacceptedPriorDiverged = (() => {
        for (let i = startIdx; i < currWords.length; i++) {
          const prevIdx = acceptedCount + (i - startIdx);
          const prevSlot = existing.slots[prevIdx];
          if (prevSlot && !prevSlot.accepted && !areWordsEquivalentForAsr(prevSlot.normalized, currNorms[i])) {
            return true;
          }
        }
        return false;
      })();

      for (let i = startIdx; i < currWords.length; i++) {
        const prevSlot = existing.slots[acceptedCount + (i - startIdx)];
        const currNorm = currNorms[i];
        if (!prevSlot) {
          const tokenId = params.tracker.nextTokenId++;
          nextSlots[i] = {
            word: currWords[i],
            normalized: currNorm,
            accepted: false,
            errorRecorded: false,
            pending: false,
            lastDisposition: 'accepted',
            lastConfidence: effectiveConfidence,
            lastQuality: audioQuality,
            evaluatedAtCursor: -1,
            generation: existing.generation,
            tokenId,
          };
          itemsToProcess.push({
            word: currWords[i],
            normalized: currNorm,
            entryKey,
            epoch,
            resultIndex: params.resultIndex,
            generation: existing.generation,
            wordPos: i,
            tokenId,
            isRetry: false,
            // Any non-final interim hypothesis can highlight a verified exact match immediately,
            // while NEVER recording a premature error or aborting the mic mid-word.
            speculative: !params.isFinal,
          });
        } else if (prevSlot.accepted) {
          nextSlots[i] = prevSlot;
        } else if (prevSlot.pending) {
          const retry = shouldRetryPendingSlot({
            slot: prevSlot,
            currNorm,
            isFinal: params.isFinal,
            effectiveConfidence,
            minThreshold: unifiedThreshold,
            audioQuality,
          });
          if (retry) {
            const updatedSlot: AsrWordSlot = {
              ...prevSlot,
              word: currWords[i],
              normalized: currNorm,
              pending: false,
              lastConfidence: effectiveConfidence,
              lastQuality: audioQuality,
              generation: existing.generation,
            };
            nextSlots[i] = updatedSlot;
            itemsToProcess.push({
              word: currWords[i],
              normalized: currNorm,
              entryKey,
              epoch,
              resultIndex: params.resultIndex,
              generation: existing.generation,
              wordPos: i,
              tokenId: prevSlot.tokenId,
              isRetry: true,
              speculative: !params.isFinal,
            });
          } else {
            nextSlots[i] = prevSlot;
          }
        } else if (prevSlot.normalized !== currNorm) {
          // Spelling revised at an unaccepted slot (e.g., partial 'الرحم' refined to 'الرحمن'):
          // evaluate immediately; speculative=true on interim prevents premature false errors.
          const tokenId = params.tracker.nextTokenId++;
          nextSlots[i] = {
            word: currWords[i],
            normalized: currNorm,
            accepted: false,
            errorRecorded: false,
            pending: false,
            lastDisposition: 'accepted',
            lastConfidence: effectiveConfidence,
            lastQuality: audioQuality,
            evaluatedAtCursor: -1,
            generation: existing.generation,
            tokenId,
          };
          itemsToProcess.push({
            word: currWords[i],
            normalized: currNorm,
            entryKey,
            epoch,
            resultIndex: params.resultIndex,
            generation: existing.generation,
            wordPos: i,
            tokenId,
            isRetry: false,
            speculative: !params.isFinal,
          });
        } else {
          // Identical already-dispatched unaccepted slot (e.g., error already recorded on same word)
          nextSlots[i] = prevSlot;
        }
      }
    } else {
      // No accepted prefix yet — preserve exact common-prefix diffing (backward-compatible with Section 25.3!)
      let prefixLen = 0;
      const maxPrefix = Math.min(existing.slots.length, currWords.length);
      while (prefixLen < maxPrefix) {
        if (existing.slots[prefixLen].normalized !== currNorms[prefixLen]) break;
        prefixLen += 1;
      }

      // First carry forward matching prefix slots (retrying any that are still `pending`)
      for (let i = 0; i < prefixLen; i++) {
        const prevSlot = existing.slots[i];
        if (
          prevSlot.pending &&
          shouldRetryPendingSlot({
            slot: prevSlot,
            currNorm: currNorms[i],
            isFinal: params.isFinal,
            effectiveConfidence,
            minThreshold: unifiedThreshold,
            audioQuality,
          })
        ) {
          nextSlots.push({
            ...prevSlot,
            word: currWords[i],
            normalized: currNorms[i],
            pending: false,
            lastConfidence: effectiveConfidence,
            lastQuality: audioQuality,
            generation: existing.generation,
          });
          itemsToProcess.push({
            word: currWords[i],
            normalized: currNorms[i],
            entryKey,
            epoch,
            resultIndex: params.resultIndex,
            generation: existing.generation,
            wordPos: i,
            tokenId: prevSlot.tokenId,
            isRetry: true,
            speculative: false,
          });
        } else {
          nextSlots.push(prevSlot);
        }
      }

      if (prefixLen === existing.slots.length) {
        // Pure append — emit all newly appended words in exact order
        for (let i = prefixLen; i < currWords.length; i++) {
          const tokenId = params.tracker.nextTokenId++;
          nextSlots.push({
            word: currWords[i],
            normalized: currNorms[i],
            accepted: false,
            errorRecorded: false,
            pending: false,
            lastDisposition: 'accepted',
            lastConfidence: effectiveConfidence,
            lastQuality: audioQuality,
            evaluatedAtCursor: -1,
            generation: existing.generation,
            tokenId,
          });
          itemsToProcess.push({
            word: currWords[i],
            normalized: currNorms[i],
            entryKey,
            epoch,
            resultIndex: params.resultIndex,
            generation: existing.generation,
            wordPos: i,
            tokenId,
            isRetry: false,
            speculative: !params.isFinal,
          });
        }
      } else if (params.isFinal) {
        // Final revised earlier unaccepted word(s) — emit from first divergence point
        for (let i = prefixLen; i < currWords.length; i++) {
          const tokenId = params.tracker.nextTokenId++;
          nextSlots.push({
            word: currWords[i],
            normalized: currNorms[i],
            accepted: false,
            errorRecorded: false,
            pending: false,
            lastDisposition: 'accepted',
            lastConfidence: effectiveConfidence,
            lastQuality: audioQuality,
            evaluatedAtCursor: -1,
            generation: existing.generation,
            tokenId,
          });
          itemsToProcess.push({
            word: currWords[i],
            normalized: currNorms[i],
            entryKey,
            epoch,
            resultIndex: params.resultIndex,
            generation: existing.generation,
            wordPos: i,
            tokenId,
            isRetry: false,
            speculative: false,
          });
        }
      } else {
        // Unstable interim rewrite with NO accepted prefix yet: keep speech timer alive & wait for final
        return {
          wordsToProcess: [],
          itemsToProcess: [],
          effectiveConfidence,
          hasSpeechActivity: currWords.length > 0,
          ignoredDuplicateFinal: false,
        };
      }
    }
  }

  const nextEntry: AsrResultEntryState = {
    epoch,
    resultIndex: params.resultIndex,
    generation: existing.generation,
    finalized: params.isFinal,
    lastTranscriptNorm: currNormJoined,
    emittedWords: currWords,
    slots: nextSlots,
  };
  params.tracker.epochEntries.set(entryKey, nextEntry);
  params.tracker.entries.set(params.resultIndex, nextEntry);

  return {
    wordsToProcess: itemsToProcess.map((it) => it.word),
    itemsToProcess,
    effectiveConfidence,
    hasSpeechActivity: currWords.length > 0,
    ignoredDuplicateFinal: false,
  };
}

/**
 * Records the real outcome of processSpokenWord() back into the ASR result tracker
 * so pending/low-quality/suppressed words remain eligible for re-evaluation while
 * accepted words are permanently protected from duplicate emission or false errors.
 */
export function recordAsrWordOutcome(params: {
  tracker: AsrResultTracker;
  item: AsrDeltaWord;
  disposition: AsrWordDisposition;
  confidence: number;
  audioQuality: AudioQualityLevel;
  cursorBefore: number;
}): void {
  const entry = params.tracker.epochEntries.get(params.item.entryKey);
  if (!entry) return;
  const slot = entry.slots[params.item.wordPos];
  if (!slot || slot.tokenId !== params.item.tokenId) return;

  slot.lastDisposition = params.disposition;
  slot.lastConfidence = params.confidence;
  slot.lastQuality = params.audioQuality;
  slot.evaluatedAtCursor = params.cursorBefore;

  if (params.disposition === 'accepted') {
    slot.accepted = true;
    slot.pending = false;
    slot.errorRecorded = false;
  } else if (params.disposition === 'pending' || params.disposition === 'suppressed') {
    slot.accepted = false;
    slot.pending = true;
    // Allow subsequent events on this resultIndex to retry even if already finalized
    entry.finalized = false;
  } else {
    slot.accepted = false;
    slot.pending = false;
    slot.errorRecorded = true;
  }
}

export const MAX_AUTO_SILENCE_PROMPTS_PER_WORD = 2;

export function nextSilencePromptDecision(params: {
  lastWordGlobalIndex: number;
  lastCount: number;
  currentWordGlobalIndex: number;
  maxAutoPrompts?: number;
}): {
  shouldAutoPrompt: boolean;
  nextWordGlobalIndex: number;
  nextCount: number;
  exhausted: boolean;
} {
  const limit = Math.max(1, params.maxAutoPrompts ?? MAX_AUTO_SILENCE_PROMPTS_PER_WORD);
  const currentCount =
    params.lastWordGlobalIndex === params.currentWordGlobalIndex ? params.lastCount : 0;
  if (currentCount >= limit) {
    return {
      shouldAutoPrompt: false,
      nextWordGlobalIndex: params.currentWordGlobalIndex,
      nextCount: currentCount,
      exhausted: true,
    };
  }
  const nextCount = currentCount + 1;
  return {
    shouldAutoPrompt: true,
    nextWordGlobalIndex: params.currentWordGlobalIndex,
    nextCount,
    exhausted: false,
  };
}

/**
 * Dedicated silence-prompt tracker kept STRICTLY SEPARATE from memorization progress (`EngineState`).
 * Governs ONLY whether automatic prompting may repeat — NEVER advances `cursorIndex`
 * or marks any word as accepted/memorized.
 */
export interface SilencePromptTracker {
  lastPromptedIndex: number;
  lastPromptedSessionId: number;
  promptCountForCurrentWord: number;
  matchedCountAtLastPrompt: number;
}

export function createSilencePromptTracker(sessionId = 0): SilencePromptTracker {
  return {
    lastPromptedIndex: -1,
    lastPromptedSessionId: sessionId,
    promptCountForCurrentWord: 0,
    matchedCountAtLastPrompt: -1,
  };
}

/**
 * Evaluates whether an automatic silence prompt is permitted for the live cursor position.
 * Guarantees:
 * - Same session + same word + zero progress (`matchedCount` unchanged) increments only prompt count.
 * - Stops cleanly once `promptCountForCurrentWord >= maxAutoPrompts` (no infinite loop).
 * - Never modifies `cursorIndex`, never uses `lastPromptedIndex + 1`, and never falls back to 0.
 */
export function evaluateSilencePromptAttempt(params: {
  tracker: SilencePromptTracker;
  sessionId: number;
  currentWordGlobalIndex: number;
  currentMatchedCount: number;
  maxAutoPrompts?: number;
}): {
  shouldAutoPrompt: boolean;
  exhausted: boolean;
  hasProgressedSinceLastPrompt: boolean;
  nextTracker: SilencePromptTracker;
} {
  const limit = Math.max(1, params.maxAutoPrompts ?? MAX_AUTO_SILENCE_PROMPTS_PER_WORD);
  const { tracker, sessionId, currentWordGlobalIndex, currentMatchedCount } = params;

  const isSamePromptContext =
    tracker.lastPromptedSessionId === sessionId &&
    tracker.lastPromptedIndex === currentWordGlobalIndex &&
    tracker.matchedCountAtLastPrompt === currentMatchedCount;

  const hasProgressedSinceLastPrompt =
    tracker.lastPromptedIndex >= 0 &&
    tracker.lastPromptedSessionId === sessionId &&
    currentMatchedCount > tracker.matchedCountAtLastPrompt;

  const currentCount = isSamePromptContext ? tracker.promptCountForCurrentWord : 0;

  if (currentCount >= limit) {
    return {
      shouldAutoPrompt: false,
      exhausted: true,
      hasProgressedSinceLastPrompt: false,
      nextTracker: {
        lastPromptedIndex: currentWordGlobalIndex,
        lastPromptedSessionId: sessionId,
        promptCountForCurrentWord: currentCount,
        matchedCountAtLastPrompt: currentMatchedCount,
      },
    };
  }

  return {
    shouldAutoPrompt: true,
    exhausted: false,
    hasProgressedSinceLastPrompt,
    nextTracker: {
      lastPromptedIndex: currentWordGlobalIndex,
      lastPromptedSessionId: sessionId,
      promptCountForCurrentWord: currentCount + 1,
      matchedCountAtLastPrompt: currentMatchedCount,
    },
  };
}

export type WordHighlightKind =
  | 'accepted_prompted'
  | 'accepted'
  | 'error'
  | 'prompted'
  | 'current'
  | 'upcoming';

export interface WordHighlightState {
  isMatched: boolean;
  isCurrent: boolean;
  isErrorLocked: boolean;
  wasPrompted: boolean;
  isPrompted: boolean;
  kind: WordHighlightKind;
}

/**
 * Single pure source of truth for word highlighting in the recitation UI.
 * Accepted words come from the persistent accepted ledger (`acceptedGlobalIndices` when present)
 * and never disappear due to interim/final ASR churn or prompt-highlight timers.
 * If state progress is inconsistent (`matchedCount !== cursorIndex`), `isCurrent` is false
 * instead of guessing word 0.
 */
export function resolveWordHighlightState(params: {
  token: Pick<QuranWordToken, 'globalIndex' | 'surahNumber' | 'ayahNumber' | 'wordIndexInAyah'>;
  state: EngineState;
  phase: 'idle' | 'active' | 'paused' | 'ended';
}): WordHighlightState {
  const { token, state, phase } = params;
  const acceptedLedger = state.acceptedGlobalIndices;
  const isConsistentCursor =
    Number.isInteger(state.cursorIndex) &&
    state.cursorIndex >= 0 &&
    Number.isInteger(state.matchedCount) &&
    state.matchedCount === state.cursorIndex;

  const isMatched =
    Array.isArray(acceptedLedger) && acceptedLedger.length > 0
      ? acceptedLedger.includes(token.globalIndex) || (isConsistentCursor && token.globalIndex < state.cursorIndex)
      : isConsistentCursor && token.globalIndex < state.cursorIndex;

  const isCurrent =
    !isMatched &&
    isConsistentCursor &&
    token.globalIndex === state.cursorIndex &&
    phase !== 'idle' &&
    phase !== 'ended';

  const isErrorLocked = isCurrent && Boolean(state.activeError);
  const wasPrompted = state.promptedWords.some(
    (p) =>
      p.surahNumber === token.surahNumber &&
      p.ayahNumber === token.ayahNumber &&
      p.wordIndex === token.wordIndexInAyah,
  );
  const isPrompted = !isMatched && state.promptedGlobalIndices.includes(token.globalIndex);

  let kind: WordHighlightKind = 'upcoming';
  if (isMatched && wasPrompted) kind = 'accepted_prompted';
  else if (isMatched) kind = 'accepted';
  else if (isErrorLocked) kind = 'error';
  else if (isPrompted) kind = 'prompted';
  else if (isCurrent) kind = 'current';

  return {
    isMatched,
    isCurrent,
    isErrorLocked,
    wasPrompted,
    isPrompted,
    kind,
  };
}

/**
 * Determines whether an ayah range is allowed to be marked as mastered based on real session data.
 * Requires completion with zero confirmed errors AND zero Sheikh prompts.
 */
export function canMarkRangeAsMastered(state: EngineState, tokensLength: number): boolean {
  if (tokensLength <= 0) return false;
  if (state.cursorIndex < tokensLength) return false;
  return state.errors.length === 0 && (state.promptedWords?.length ?? 0) === 0;
}
