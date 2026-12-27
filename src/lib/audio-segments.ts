import { buildEveryAyahUrl } from './audio-recitation';

/**
 * Verified word-level timing segment returned by Quran.com / QDC chapter recitations API v4.
 * Coordinates are 0-based wordIndex inside the ayah, with millisecond offsets relative
 * to the EXACT audio_url returned alongside the segments.
 */
export interface WordSegment {
  wordIndex: number; // 0-based
  startMs: number;
  endMs: number;
}

export interface AyahTimingEntry {
  ayahNumber: number;
  startMs: number;
  endMs: number;
  /** Unique 0-based word segments (contiguous splits merged; waqf-repeat uses latest connected span). */
  segments: WordSegment[];
  /** Optional chronological list of all valid QDC segments (including waqf-repeat occurrences). */
  rawSegments?: WordSegment[];
}

export interface SurahSegmentBundle {
  key: string; // `${reciterId}:${surahNumber}`
  reciterId: string;
  surahNumber: number;
  qdcReciterId: number;
  /** Exact MP3 recording that matches these timestamps — NEVER pair with a different host's MP3. */
  audioUrl: string;
  ayahs: Record<number, AyahTimingEntry>;
  cachedAtIso: string;
  source: 'qdc_v4';
}

export type SegmentPlaybackPlan =
  | {
      mode: 'word_segment';
      audioUrl: string;
      startMs: number;
      endMs: number;
      ayahStartMs: number;
      ayahEndMs: number;
      wordStart: number;
      wordEnd: number;
      source: 'qdc_v4';
    }
  | {
      mode: 'full_ayah_fallback';
      audioUrl: string;
      reason: 'unsupported_reciter' | 'unavailable' | 'word_mismatch';
    };

/**
 * Verified mapping from HIFZ reciter IDs to Quran.com API v4 Murattal (Hafs an Asim) chapter_reciters IDs.
 * Only reciters verified to return matching audio_url + word-level segments are listed.
 * Unlisted reciters safely return null and fall back to EveryAyah full-ayah MP3 playback.
 */
export const VERIFIED_QDC_RECITER_IDS: Record<string, number | null> = {
  alafasy: 7,
  abdulbasit: 2,
  sudais: 3,
  husary: 6,
  minshawy: 9,
  dosari: 97,
  muaiqly: null,
  ghamdi: null,
};

const DB_NAME = 'hifz_audio_segments';
const STORE_NAME = 'surah_segments';
const DB_VERSION = 1;
const CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
const FETCH_TIMEOUT_MS = 4500;

const LEAD_PADDING_MS = 75;
const TAIL_PADDING_MS = 110;
const FADE_OUT_MS = 95;
const CONTIGUOUS_SPLIT_GAP_MS = 250;
const INITIAL_LOAD_TIMEOUT_MS = 12_000;
const BUFFER_STALL_TIMEOUT_MS = 10_000;

const memoryCache = new Map<string, SurahSegmentBundle | null>();
const inflightRequests = new Map<string, Promise<SurahSegmentBundle | null>>();
const preloadedAudioUrls = new Set<string>();

export function segmentCacheKey(reciterId: string, surahNumber: number): string {
  return `${reciterId}:${surahNumber}`;
}

export function reciterSupportsWordSegments(reciterId: string): boolean {
  return typeof VERIFIED_QDC_RECITER_IDS[reciterId] === 'number';
}

function openSegmentDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readFromIdb(key: string): Promise<SurahSegmentBundle | null> {
  try {
    const db = await openSegmentDb();
    return await new Promise<SurahSegmentBundle | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => {
        const rec = req.result as SurahSegmentBundle | undefined;
        if (!rec || !rec.audioUrl || !rec.ayahs) {
          resolve(null);
          return;
        }
        const age = Date.now() - Date.parse(rec.cachedAtIso || '');
        if (Number.isFinite(age) && age > CACHE_TTL_MS) {
          resolve(null);
          return;
        }
        resolve(rec);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function writeToIdb(bundle: SurahSegmentBundle): Promise<void> {
  try {
    const db = await openSegmentDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(bundle);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Cache failure must never break playback
  }
}

function isValidHttpsUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Parses and validates raw QDC API v4 timestamps payload.
 * Discards malformed or non-monotonic word entries so playback never jumps unexpectedly.
 */
export function parseQdcSegmentResponse(
  reciterId: string,
  surahNumber: number,
  qdcReciterId: number,
  payload: unknown,
): SurahSegmentBundle | null {
  if (!payload || typeof payload !== 'object') return null;
  const audioFile = (payload as { audio_file?: Record<string, unknown> }).audio_file;
  if (!audioFile || typeof audioFile.audio_url !== 'string' || !isValidHttpsUrl(audioFile.audio_url)) {
    return null;
  }
  const timestamps = audioFile.timestamps;
  if (!Array.isArray(timestamps) || timestamps.length === 0) return null;

  const ayahs: Record<number, AyahTimingEntry> = {};
  for (const raw of timestamps) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as {
      verse_key?: unknown;
      timestamp_from?: unknown;
      timestamp_to?: unknown;
      segments?: unknown;
    };
    if (typeof item.verse_key !== 'string') continue;
    const [sStr, aStr] = item.verse_key.split(':');
    const sNum = Number(sStr);
    const aNum = Number(aStr);
    const ayahFrom = Number(item.timestamp_from);
    const ayahTo = Number(item.timestamp_to);
    if (
      sNum !== surahNumber ||
      !Number.isInteger(aNum) ||
      aNum < 1 ||
      !Number.isFinite(ayahFrom) ||
      !Number.isFinite(ayahTo) ||
      ayahTo <= ayahFrom
    ) {
      continue;
    }

    const validRaw: WordSegment[] = [];
    if (Array.isArray(item.segments)) {
      for (const tuple of item.segments) {
        if (!Array.isArray(tuple) || tuple.length < 3) continue;
        const wordPos1 = Number(tuple[0]);
        const startMs = Number(tuple[1]);
        const endMs = Number(tuple[2]);
        if (
          !Number.isInteger(wordPos1) ||
          wordPos1 < 1 ||
          !Number.isFinite(startMs) ||
          !Number.isFinite(endMs) ||
          startMs < 0 ||
          endMs <= startMs
        ) {
          continue;
        }
        validRaw.push({ wordIndex: wordPos1 - 1, startMs, endMs });
      }
    }

    // Keep chronological order so waqf-and-repeat spans remain intact
    validRaw.sort((a, b) => a.startMs - b.startMs || a.wordIndex - b.wordIndex);

    // Group by wordIndex:
    // - Adjacent chunks for the same word (gap <= 250ms, e.g. Al-Baqarah 2:22 word 8) are merged.
    // - Non-adjacent repeats (waqf + ibtida, e.g. Al-Baqarah 2:14 words 7-11) preserve all merged
    //   occurrences in rawSegments; unique `segments` stores the last connected occurrence.
    const mergedRaw: WordSegment[] = [];
    for (const seg of validRaw) {
      const prev = mergedRaw[mergedRaw.length - 1];
      if (
        prev &&
        prev.wordIndex === seg.wordIndex &&
        seg.startMs - prev.endMs <= CONTIGUOUS_SPLIT_GAP_MS
      ) {
        mergedRaw[mergedRaw.length - 1] = {
          wordIndex: prev.wordIndex,
          startMs: Math.min(prev.startMs, seg.startMs),
          endMs: Math.max(prev.endMs, seg.endMs),
        };
      } else {
        mergedRaw.push(seg);
      }
    }

    const byWord = new Map<number, WordSegment>();
    for (const seg of mergedRaw) {
      // Later occurrence after a waqf-repeat connects smoothly to the remainder of the ayah
      byWord.set(seg.wordIndex, seg);
    }
    const segments = Array.from(byWord.values()).sort((a, b) => a.wordIndex - b.wordIndex);

    ayahs[aNum] = {
      ayahNumber: aNum,
      startMs: ayahFrom,
      endMs: ayahTo,
      segments,
      rawSegments: mergedRaw,
    };
  }

  if (Object.keys(ayahs).length === 0) return null;

  return {
    key: segmentCacheKey(reciterId, surahNumber),
    reciterId,
    surahNumber,
    qdcReciterId,
    audioUrl: audioFile.audio_url,
    ayahs,
    cachedAtIso: new Date().toISOString(),
    source: 'qdc_v4',
  };
}

/**
 * Fetches & caches verified word-level timestamp segments for a reciter/surah.
 * Returns null cleanly when unsupported, offline, timed out, or invalid.
 */
export async function fetchSurahSegmentBundle(
  reciterId: string,
  surahNumber: number,
  options?: { forceNetwork?: boolean },
): Promise<SurahSegmentBundle | null> {
  const qdcId = VERIFIED_QDC_RECITER_IDS[reciterId] ?? null;
  if (qdcId === null) return null;

  const key = segmentCacheKey(reciterId, surahNumber);
  if (!options?.forceNetwork && memoryCache.has(key)) {
    return memoryCache.get(key) ?? null;
  }

  const existingPromise = inflightRequests.get(key);
  if (existingPromise) return existingPromise;

  const work = (async (): Promise<SurahSegmentBundle | null> => {
    if (!options?.forceNetwork) {
      const cached = await readFromIdb(key);
      if (cached) {
        memoryCache.set(key, cached);
        return cached;
      }
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return null;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const endpoint = `https://api.quran.com/api/v4/chapter_recitations/${qdcId}/${surahNumber}?segments=true`;
      const res = await fetch(endpoint, { signal: controller.signal });
      if (!res.ok) {
        memoryCache.set(key, null);
        return null;
      }
      const json: unknown = await res.json();
      const parsed = parseQdcSegmentResponse(reciterId, surahNumber, qdcId, json);
      if (!parsed) {
        memoryCache.set(key, null);
        return null;
      }
      memoryCache.set(key, parsed);
      await writeToIdb(parsed);
      return parsed;
    } catch {
      // Do not permanently cache transient offline/timeout errors in memory
      return null;
    } finally {
      clearTimeout(timer);
      inflightRequests.delete(key);
    }
  })();

  inflightRequests.set(key, work);
  return work;
}

/**
 * Pure helper to resolve a word-range playback plan with strict bounds checking and safe fallback.
 */
export function buildSegmentPlaybackPlan(params: {
  bundle: SurahSegmentBundle | null;
  reciterId: string;
  reciterFolder: string;
  surahNumber: number;
  ayahNumber: number;
  wordStartIndex: number; // 0-based inclusive
  wordEndIndex: number; // 0-based inclusive
  expectedWordCount?: number;
}): SegmentPlaybackPlan {
  const fallbackUrl = buildEveryAyahUrl(params.reciterFolder, params.surahNumber, params.ayahNumber);

  if (!reciterSupportsWordSegments(params.reciterId)) {
    return { mode: 'full_ayah_fallback', audioUrl: fallbackUrl, reason: 'unsupported_reciter' };
  }
  if (!params.bundle) {
    return { mode: 'full_ayah_fallback', audioUrl: fallbackUrl, reason: 'unavailable' };
  }

  const ayahEntry = params.bundle.ayahs[params.ayahNumber];
  if (!ayahEntry || ayahEntry.segments.length === 0) {
    return { mode: 'full_ayah_fallback', audioUrl: fallbackUrl, reason: 'unavailable' };
  }

  // If the expected word count from Tanzil diverges noticeably from QDC segment count,
  // do NOT play the wrong word — fall back cleanly to the full ayah.
  if (
    typeof params.expectedWordCount === 'number' &&
    params.expectedWordCount > 0 &&
    ayahEntry.segments.length !== params.expectedWordCount
  ) {
    return { mode: 'full_ayah_fallback', audioUrl: fallbackUrl, reason: 'word_mismatch' };
  }

  if (
    !Number.isInteger(params.wordStartIndex) ||
    !Number.isInteger(params.wordEndIndex) ||
    params.wordStartIndex < 0 ||
    params.wordEndIndex < params.wordStartIndex ||
    (typeof params.expectedWordCount === 'number' &&
      params.expectedWordCount > 0 &&
      params.wordStartIndex >= params.expectedWordCount)
  ) {
    return { mode: 'full_ayah_fallback', audioUrl: fallbackUrl, reason: 'word_mismatch' };
  }

  const safeStart = params.wordStartIndex;
  const safeEnd = params.wordEndIndex;

  let segStart: WordSegment | undefined;
  let segEnd: WordSegment | undefined;

  // Prefer a clean chronological, non-repeating run inside rawSegments when QDC has waqf-repeat entries.
  const rawList = ayahEntry.rawSegments;
  if (Array.isArray(rawList) && rawList.length > 0) {
    const neededCount = safeEnd - safeStart + 1;
    for (let i = 0; i <= rawList.length - neededCount; i++) {
      if (rawList[i].wordIndex !== safeStart) continue;
      let validRun = true;
      for (let offset = 1; offset < neededCount; offset++) {
        if (rawList[i + offset].wordIndex !== safeStart + offset) {
          validRun = false;
          break;
        }
        if (rawList[i + offset].startMs < rawList[i + offset - 1].startMs) {
          validRun = false;
          break;
        }
      }
      if (validRun) {
        segStart = rawList[i];
        segEnd = rawList[i + neededCount - 1];
        break;
      }
    }
  }

  if (!segStart || !segEnd) {
    segStart = ayahEntry.segments.find((s) => s.wordIndex === safeStart);
    segEnd = ayahEntry.segments.find((s) => s.wordIndex === safeEnd);
  }

  if (
    !segStart ||
    !segEnd ||
    !Number.isFinite(segStart.startMs) ||
    !Number.isFinite(segEnd.endMs) ||
    segStart.startMs < 0 ||
    (safeStart > 0 && segStart.startMs === 0) ||
    segEnd.endMs <= segStart.startMs
  ) {
    return { mode: 'full_ayah_fallback', audioUrl: fallbackUrl, reason: 'word_mismatch' };
  }

  // Some verified QDC recordings (e.g., Dosari 1:1 where ayah startMs=280 while seg1.startMs=180,
  // or Alafasy 18:2 where ayah startMs=11180 while seg1.startMs=10705) place word 1 slightly earlier
  // than timestamp_from. Do NOT clip the beginning of the spoken word; clamp strictly to file start (0).
  const minBound = Math.max(0, Math.min(ayahEntry.startMs, segStart.startMs));
  const maxBound = Math.max(ayahEntry.endMs, segEnd.endMs);
  const paddedStart = Math.max(minBound, segStart.startMs - LEAD_PADDING_MS);
  const paddedEnd = Math.min(maxBound, segEnd.endMs + TAIL_PADDING_MS);

  if (!Number.isFinite(paddedStart) || !Number.isFinite(paddedEnd) || paddedEnd <= paddedStart) {
    return { mode: 'full_ayah_fallback', audioUrl: fallbackUrl, reason: 'word_mismatch' };
  }

  return {
    mode: 'word_segment',
    audioUrl: params.bundle.audioUrl,
    startMs: paddedStart,
    endMs: Math.max(segStart.startMs + 120, paddedEnd),
    ayahStartMs: Math.min(ayahEntry.startMs, segStart.startMs),
    ayahEndMs: Math.max(ayahEntry.endMs, segEnd.endMs),
    wordStart: safeStart,
    wordEnd: safeEnd,
    source: 'qdc_v4',
  };
}

export async function resolveWordSlicePlayback(params: {
  reciterId: string;
  reciterFolder: string;
  surahNumber: number;
  ayahNumber: number;
  wordStartIndex: number;
  wordEndIndex: number;
  expectedWordCount?: number;
}): Promise<SegmentPlaybackPlan> {
  const bundle = await fetchSurahSegmentBundle(params.reciterId, params.surahNumber);
  return buildSegmentPlaybackPlan({
    bundle,
    reciterId: params.reciterId,
    reciterFolder: params.reciterFolder,
    surahNumber: params.surahNumber,
    ayahNumber: params.ayahNumber,
    wordStartIndex: params.wordStartIndex,
    wordEndIndex: params.wordEndIndex,
    expectedWordCount: params.expectedWordCount,
  });
}

/**
 * Gently warms the segment cache and browser HTTP cache for the next ayah.
 * Never throws or interrupts active playback.
 */
export function preloadAyahResources(
  reciterId: string,
  reciterFolder: string,
  surahNumber: number,
  ayahNumber: number,
): void {
  if (typeof window === 'undefined' || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return;
  }
  void fetchSurahSegmentBundle(reciterId, surahNumber).then((bundle) => {
    const targetUrl = bundle?.audioUrl ?? buildEveryAyahUrl(reciterFolder, surahNumber, ayahNumber);
    if (preloadedAudioUrls.has(targetUrl)) return;
    preloadedAudioUrls.add(targetUrl);
    try {
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'audio';
      link.href = targetUrl;
      document.head.appendChild(link);
    } catch {
      // ignore preload errors
    }
  });
}

export interface SliceStopTimerController {
  markSeeked: () => void;
  markPlaying: (currentTimeSec: number, durationSec?: number) => void;
  markWaitingOrStalled: () => void;
  getState: () => {
    hasStartedPlaying: boolean;
    seekSettled: boolean;
    stopTimerArmed: boolean;
    loadTimerArmed: boolean;
    settled: boolean;
  };
  cancel: () => void;
}

/**
 * Pure state controller governing when a word-slice stopTimer may start.
 * Guarantees stopTimer NEVER fires before both seeked + playing occur, pauses cleanly
 * during buffering/stalls, and enforces single-fire completion.
 */
export function createSliceStopTimerController(params: {
  startSec: number;
  endSec: number;
  requiresSeek: boolean;
  loadTimeoutMs?: number;
  stallTimeoutMs?: number;
  bufferMarginMs?: number;
  onFinish: () => void;
  onLoadTimeout: () => void;
  setTimeoutFn?: (fn: () => void, ms: number) => unknown;
  clearTimeoutFn?: (handle: unknown) => void;
}): SliceStopTimerController {
  const loadMs = params.loadTimeoutMs ?? INITIAL_LOAD_TIMEOUT_MS;
  const stallMs = params.stallTimeoutMs ?? BUFFER_STALL_TIMEOUT_MS;
  const marginMs = params.bufferMarginMs ?? 280;
  const setT = params.setTimeoutFn ?? ((fn, ms) => window.setTimeout(fn, ms));
  const clearT = params.clearTimeoutFn ?? ((h) => window.clearTimeout(h as number));

  let seekSettled = !params.requiresSeek;
  let hasStartedPlaying = false;
  let settled = false;
  let stopTimerHandle: unknown = null;
  let loadTimerHandle: unknown = null;

  const clearStop = () => {
    if (stopTimerHandle !== null) {
      clearT(stopTimerHandle);
      stopTimerHandle = null;
    }
  };
  const clearLoad = () => {
    if (loadTimerHandle !== null) {
      clearT(loadTimerHandle);
      loadTimerHandle = null;
    }
  };

  const armLoad = (ms: number) => {
    clearLoad();
    loadTimerHandle = setT(() => {
      loadTimerHandle = null;
      if (settled) return;
      settled = true;
      clearStop();
      params.onLoadTimeout();
    }, ms);
  };

  // Start initial load timeout immediately to avoid infinite silent hangs on dead networks
  armLoad(loadMs);

  return {
    markSeeked: () => {
      if (settled) return;
      seekSettled = true;
    },
    markPlaying: (currentTimeSec: number, durationSec?: number) => {
      if (settled) return;
      if (!seekSettled) return;
      clearLoad();
      hasStartedPlaying = true;
      clearStop();
      const effectiveEnd =
        typeof durationSec === 'number' && Number.isFinite(durationSec) && durationSec > 0
          ? Math.min(params.endSec, durationSec)
          : params.endSec;
      const anchor = Math.max(params.startSec, currentTimeSec);
      const remainingMs = Math.max(250, (effectiveEnd - anchor) * 1000 + marginMs);
      stopTimerHandle = setT(() => {
        stopTimerHandle = null;
        if (settled) return;
        settled = true;
        clearLoad();
        params.onFinish();
      }, remainingMs);
    },
    markWaitingOrStalled: () => {
      if (settled) return;
      // Pause slice stop timer while audio buffers so slow networks never cut off word 1
      clearStop();
      armLoad(stallMs);
    },
    getState: () => ({
      hasStartedPlaying,
      seekSettled,
      stopTimerArmed: stopTimerHandle !== null,
      loadTimerArmed: loadTimerHandle !== null,
      settled,
    }),
    cancel: () => {
      settled = true;
      clearStop();
      clearLoad();
    },
  };
}

export const SEEK_TOLERANCE_SEC = 0.35;
const MAX_SEEK_RETRIES = 2;

export type SeekGuardAction =
  | { action: 'ready' }
  | { action: 'wait_seek' }
  | { action: 'retry_seek'; targetSec: number; nextRetryCount: number }
  | { action: 'fail_seek' };

/**
 * Pure seek-verification guard preventing a word-segment prompt from ever playing unmuted
 * from 0:00 (first word of the ayah/surah) when targeting a later word offset.
 */
export function evaluateSeekGuard(params: {
  requiresSeek: boolean;
  targetSec: number;
  endSec: number;
  currentTimeSec: number;
  seeking: boolean;
  retryCount: number;
  maxRetries?: number;
  toleranceSec?: number;
}): SeekGuardAction {
  if (!params.requiresSeek) return { action: 'ready' };
  if (params.seeking) return { action: 'wait_seek' };

  const tol = params.toleranceSec ?? SEEK_TOLERANCE_SEC;
  const maxRetries = params.maxRetries ?? MAX_SEEK_RETRIES;
  if (
    Number.isFinite(params.currentTimeSec) &&
    params.currentTimeSec >= Math.max(0, params.targetSec - tol) &&
    params.currentTimeSec <= params.endSec + tol
  ) {
    return { action: 'ready' };
  }

  if (params.retryCount < maxRetries) {
    return {
      action: 'retry_seek',
      targetSec: params.targetSec,
      nextRetryCount: params.retryCount + 1,
    };
  }
  return { action: 'fail_seek' };
}

/**
 * Precision single-channel audio slicer for Sheikh corrections and silence prompts.
 * Uses a single reusable HTMLAudioElement with generation tokens, event cleanup,
 * single-fire settlement, and buffering-aware stop timers.
 */
export class AudioSegmentPlayer {
  private audio: HTMLAudioElement | null = null;
  private rafId: number | null = null;
  private sliceController: SliceStopTimerController | null = null;
  private cleanupListeners: Array<() => void> = [];
  private playGen = 0;
  private currentUrl = '';

  private ensureAudio(): HTMLAudioElement {
    if (!this.audio) {
      this.audio = new Audio();
      this.audio.preload = 'auto';
    }
    return this.audio;
  }

  private clearActiveResources(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.sliceController) {
      this.sliceController.cancel();
      this.sliceController = null;
    }
    for (const off of this.cleanupListeners) {
      try {
        off();
      } catch {
        // ignore listener cleanup errors
      }
    }
    this.cleanupListeners = [];
  }

  private bind(el: HTMLAudioElement, event: string, handler: EventListener, once = false): void {
    el.addEventListener(event, handler, once ? { once: true } : undefined);
    this.cleanupListeners.push(() => el.removeEventListener(event, handler));
  }

  stop(): void {
    this.playGen += 1;
    this.clearActiveResources();
    if (this.audio) {
      try {
        this.audio.pause();
        this.audio.muted = false;
        this.audio.onended = null;
        this.audio.onerror = null;
        this.audio.volume = 1;
      } catch {
        // ignore
      }
    }
  }

  /**
   * Plays either a precise millisecond segment or a full EveryAyah MP3.
   * Guarantees callbacks fire at most ONCE per invocation.
   */
  play(
    plan: SegmentPlaybackPlan,
    callbacks?: {
      onStart?: () => void;
      onEnd?: () => void;
      onError?: (msgAr: string) => void;
    },
    options?: {
      volume?: number;
    },
  ): void {
    this.stop();
    const gen = ++this.playGen;
    const audio = this.ensureAudio();
    const baseVolume =
      typeof options?.volume === 'number' && Number.isFinite(options.volume)
        ? Math.max(0.05, Math.min(1, options.volume))
        : 1;
    audio.volume = baseVolume;
    let settled = false;
    let startedNotified = false;

    const notifyStartOnce = () => {
      if (gen !== this.playGen || settled || startedNotified) return;
      startedNotified = true;
      callbacks?.onStart?.();
    };

    const finishOk = () => {
      if (gen !== this.playGen || settled) return;
      settled = true;
      this.clearActiveResources();
      try {
        audio.pause();
        audio.muted = false;
        audio.onended = null;
        audio.onerror = null;
        audio.volume = baseVolume;
      } catch {
        // ignore
      }
      callbacks?.onEnd?.();
    };

    const fail = (msgAr = 'تعذر تشغيل صوت القارئ الموثوق لهذا الموضع حاليًا.') => {
      if (gen !== this.playGen || settled) return;
      settled = true;
      this.clearActiveResources();
      try {
        audio.pause();
        audio.muted = false;
        audio.onended = null;
        audio.onerror = null;
        audio.volume = baseVolume;
      } catch {
        // ignore
      }
      callbacks?.onError?.(msgAr);
    };

    audio.onerror = () => fail();
    audio.onended = finishOk;

    if (plan.mode === 'full_ayah_fallback') {
      audio.muted = false;
      const sameUrl = this.currentUrl === plan.audioUrl;
      if (!sameUrl) {
        this.currentUrl = plan.audioUrl;
        audio.src = plan.audioUrl;
      } else if (audio.readyState >= 1) {
        try {
          audio.currentTime = 0;
        } catch {
          // ignore
        }
      }
      audio
        .play()
        .then(() => {
          if (gen === this.playGen && !settled) notifyStartOnce();
          else audio.pause();
        })
        .catch(() => fail());
      return;
    }

    // Word-level precision slice playback
    const startSec = Math.max(0, plan.startMs / 1000);
    const rawEndSec = plan.endMs / 1000;
    const getEffectiveEndSec = () =>
      Number.isFinite(audio.duration) && audio.duration > 0
        ? Math.min(rawEndSec, audio.duration)
        : rawEndSec;
    const getClampedStartSec = () =>
      Number.isFinite(audio.duration) && audio.duration > 0
        ? Math.min(startSec, Math.max(0, audio.duration - 0.1))
        : startSec;

    const requiresSeek = startSec > 0.05;
    let seekDone = !requiresSeek;
    let seekRetryCount = 0;
    let playRequested = false;

    // Keep element muted until seek offset is verified so Chrome/Android NEVER emits word #1 (0:00)
    // while decoding or waiting for a byte-range seek to settle.
    audio.muted = requiresSeek;

    const controller = createSliceStopTimerController({
      startSec,
      endSec: rawEndSec,
      requiresSeek,
      onFinish: finishOk,
      onLoadTimeout: () => fail('استغرق تحميل مقطع القارئ وقتًا أطول من المعتاد. تحقق من سرعة الاتصال ثم أعد المحاولة.'),
    });
    this.sliceController = controller;

    const monitorSlice = () => {
      if (gen !== this.playGen || settled) return;
      const effectiveEndSec = getEffectiveEndSec();
      const clampedStart = getClampedStartSec();
      const fadeStartSec = Math.max(startSec, effectiveEndSec - FADE_OUT_MS / 1000);
      const t = audio.currentTime;

      // Defensive guard: if playback ever jumped back near 0:00 for a non-zero target offset,
      // mute immediately and re-seek or fail — NEVER allow word #1 to play audibly!
      if (requiresSeek && !audio.seeking && t < Math.max(0, clampedStart - SEEK_TOLERANCE_SEC)) {
        audio.muted = true;
        const guard = evaluateSeekGuard({
          requiresSeek,
          targetSec: clampedStart,
          endSec: effectiveEndSec,
          currentTimeSec: t,
          seeking: audio.seeking,
          retryCount: seekRetryCount,
        });
        if (guard.action === 'retry_seek') {
          seekRetryCount = guard.nextRetryCount;
          seekDone = false;
          try {
            audio.pause();
            audio.currentTime = guard.targetSec;
          } catch {
            fail('تعذر الانتقال الدقيق إلى موضع الكلمة في ملف الصوت.');
            return;
          }
          return;
        }
        if (guard.action === 'fail_seek') {
          fail('تعذر الانتقال الدقيق إلى موضع الكلمة في ملف الصوت.');
          return;
        }
      }

      if (seekDone && t >= effectiveEndSec) {
        finishOk();
        return;
      }
      if (seekDone && t >= fadeStartSec && effectiveEndSec > fadeStartSec) {
        const remainRatio = Math.max(0, Math.min(1, (effectiveEndSec - t) / (effectiveEndSec - fadeStartSec)));
        audio.volume = baseVolume * remainRatio;
      } else {
        audio.volume = baseVolume;
      }
      this.rafId = requestAnimationFrame(monitorSlice);
    };

    const startVerifiedPlayback = () => {
      if (gen !== this.playGen || settled) return;
      const clampedStart = getClampedStartSec();
      const effectiveEndSec = getEffectiveEndSec();
      const guard = evaluateSeekGuard({
        requiresSeek,
        targetSec: clampedStart,
        endSec: effectiveEndSec,
        currentTimeSec: audio.currentTime,
        seeking: audio.seeking,
        retryCount: seekRetryCount,
      });

      if (guard.action === 'wait_seek') {
        audio.muted = true;
        return;
      }
      if (guard.action === 'retry_seek') {
        audio.muted = true;
        seekRetryCount = guard.nextRetryCount;
        seekDone = false;
        try {
          audio.pause();
          audio.currentTime = guard.targetSec;
        } catch {
          fail('تعذر الانتقال الدقيق إلى موضع الكلمة في ملف الصوت.');
        }
        return;
      }
      if (guard.action === 'fail_seek') {
        fail('تعذر الانتقال الدقيق إلى موضع الكلمة في ملف الصوت.');
        return;
      }

      seekDone = true;
      controller.markSeeked();
      audio.muted = false;
      audio.volume = baseVolume;

      if (audio.paused && !playRequested) {
        playRequested = true;
        audio
          .play()
          .then(() => {
            if (gen !== this.playGen || settled) {
              audio.pause();
              return;
            }
            if (audio.readyState >= 3 && !audio.paused) {
              notifyStartOnce();
              controller.markPlaying(audio.currentTime, audio.duration);
              if (this.rafId === null) {
                this.rafId = requestAnimationFrame(monitorSlice);
              }
            }
          })
          .catch(() => fail());
      } else if (!audio.paused && audio.readyState >= 3) {
        notifyStartOnce();
        controller.markPlaying(audio.currentTime, audio.duration);
        if (this.rafId === null) {
          this.rafId = requestAnimationFrame(monitorSlice);
        }
      }
    };

    this.bind(audio, 'seeked', () => {
      if (gen !== this.playGen || settled) return;
      playRequested = false;
      startVerifiedPlayback();
    });

    this.bind(audio, 'playing', () => {
      if (gen !== this.playGen || settled) return;
      const clampedStart = getClampedStartSec();
      const effectiveEndSec = getEffectiveEndSec();
      const guard = evaluateSeekGuard({
        requiresSeek,
        targetSec: clampedStart,
        endSec: effectiveEndSec,
        currentTimeSec: audio.currentTime,
        seeking: audio.seeking,
        retryCount: seekRetryCount,
      });
      if (guard.action === 'ready') {
        seekDone = true;
        controller.markSeeked();
        audio.muted = false;
        audio.volume = baseVolume;
        notifyStartOnce();
        controller.markPlaying(audio.currentTime, audio.duration);
        if (this.rafId === null) {
          this.rafId = requestAnimationFrame(monitorSlice);
        }
      } else if (guard.action === 'retry_seek') {
        audio.muted = true;
        seekRetryCount = guard.nextRetryCount;
        seekDone = false;
        try {
          audio.pause();
          audio.currentTime = guard.targetSec;
        } catch {
          fail('تعذر الانتقال الدقيق إلى موضع الكلمة في ملف الصوت.');
        }
      } else if (guard.action === 'fail_seek') {
        fail('تعذر الانتقال الدقيق إلى موضع الكلمة في ملف الصوت.');
      }
    });

    this.bind(audio, 'waiting', () => {
      if (gen !== this.playGen || settled) return;
      controller.markWaitingOrStalled();
    });

    this.bind(audio, 'stalled', () => {
      if (gen !== this.playGen || settled) return;
      controller.markWaitingOrStalled();
    });

    const initiateSeekOrPlay = () => {
      if (gen !== this.playGen || settled) return;
      const clampedStart = getClampedStartSec();

      if (requiresSeek) {
        if (Math.abs(audio.currentTime - clampedStart) <= 0.08 && !audio.seeking) {
          startVerifiedPlayback();
          return;
        }
        try {
          audio.currentTime = clampedStart;
          // Wait strictly for `seeked` event before invoking audio.play() so word #1 is never emitted.
          if (!audio.seeking && Math.abs(audio.currentTime - clampedStart) <= 0.08) {
            startVerifiedPlayback();
          }
        } catch {
          fail('تعذر الانتقال الدقيق إلى موضع الكلمة في ملف الصوت.');
        }
      } else {
        try {
          if (audio.currentTime > 0.04) audio.currentTime = 0;
        } catch {
          // ignore
        }
        startVerifiedPlayback();
      }
    };

    const sameUrl = this.currentUrl === plan.audioUrl;
    if (!sameUrl) {
      this.currentUrl = plan.audioUrl;
      audio.src = plan.audioUrl;
      this.bind(audio, 'loadedmetadata', initiateSeekOrPlay, true);
      audio.load();
    } else if (audio.readyState >= 1) {
      initiateSeekOrPlay();
    } else {
      this.bind(audio, 'loadedmetadata', initiateSeekOrPlay, true);
      // Only trigger audio.load() when browser hasn't started fetching yet (NETWORK_EMPTY / NETWORK_NO_SOURCE)
      if (audio.networkState === 0 || audio.networkState === 3) {
        audio.load();
      }
    }
  }

  dispose(): void {
    this.stop();
    if (this.audio) {
      try {
        this.audio.removeAttribute('src');
        this.audio.load();
      } catch {
        // ignore
      }
      this.audio = null;
    }
    this.currentUrl = '';
  }
}

/**
 * Pure test helper to reset in-memory segment cache cleanly.
 */
export function _resetSegmentMemoryCacheForTests(): void {
  memoryCache.clear();
  inflightRequests.clear();
}
