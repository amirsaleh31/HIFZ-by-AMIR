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
  segments: WordSegment[];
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

    const segments: WordSegment[] = [];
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
        segments.push({ wordIndex: wordPos1 - 1, startMs, endMs });
      }
      segments.sort((a, b) => a.wordIndex - b.wordIndex);
    }

    ayahs[aNum] = {
      ayahNumber: aNum,
      startMs: ayahFrom,
      endMs: ayahTo,
      segments,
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

  const safeStart = Math.max(0, params.wordStartIndex);
  const safeEnd = Math.max(safeStart, params.wordEndIndex);
  const segStart = ayahEntry.segments.find((s) => s.wordIndex === safeStart);
  const segEnd = ayahEntry.segments.find((s) => s.wordIndex === safeEnd);

  if (!segStart || !segEnd || segEnd.endMs <= segStart.startMs) {
    return { mode: 'full_ayah_fallback', audioUrl: fallbackUrl, reason: 'word_mismatch' };
  }

  const paddedStart = Math.max(ayahEntry.startMs, segStart.startMs - LEAD_PADDING_MS);
  const paddedEnd = Math.min(ayahEntry.endMs, segEnd.endMs + TAIL_PADDING_MS);

  return {
    mode: 'word_segment',
    audioUrl: params.bundle.audioUrl,
    startMs: paddedStart,
    endMs: Math.max(segStart.startMs + 120, paddedEnd),
    ayahStartMs: ayahEntry.startMs,
    ayahEndMs: ayahEntry.endMs,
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

/**
 * Precision single-channel audio slicer for Sheikh corrections and silence prompts.
 * Uses a single reusable HTMLAudioElement with generation tokens so rapid mic/audio
 * transitions can NEVER overlap clips. Applies smooth volume fade-out near endMs.
 */
export class AudioSegmentPlayer {
  private audio: HTMLAudioElement | null = null;
  private rafId: number | null = null;
  private stopTimer: number | null = null;
  private playGen = 0;
  private currentUrl = '';

  private ensureAudio(): HTMLAudioElement {
    if (!this.audio) {
      this.audio = new Audio();
      this.audio.preload = 'auto';
    }
    return this.audio;
  }

  private clearTimers(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.stopTimer !== null) {
      window.clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
  }

  stop(): void {
    this.playGen += 1;
    this.clearTimers();
    if (this.audio) {
      try {
        this.audio.pause();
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
   * Resolves when playback cleanly ends, is stopped/cancelled, or errors.
   */
  play(
    plan: SegmentPlaybackPlan,
    callbacks?: {
      onStart?: () => void;
      onEnd?: () => void;
      onError?: (msgAr: string) => void;
    },
  ): void {
    this.stop();
    const gen = ++this.playGen;
    const audio = this.ensureAudio();
    audio.volume = 1;

    const finishOk = () => {
      if (gen !== this.playGen) return;
      this.clearTimers();
      try {
        audio.pause();
        audio.volume = 1;
      } catch {
        // ignore
      }
      callbacks?.onEnd?.();
    };

    const fail = () => {
      if (gen !== this.playGen) return;
      this.clearTimers();
      try {
        audio.pause();
        audio.volume = 1;
      } catch {
        // ignore
      }
      callbacks?.onError?.('تعذر تشغيل صوت القارئ الموثوق لهذا الموضع حاليًا.');
    };

    audio.onerror = fail;
    audio.onended = finishOk;

    if (plan.mode === 'full_ayah_fallback') {
      if (this.currentUrl !== plan.audioUrl) {
        this.currentUrl = plan.audioUrl;
        audio.src = plan.audioUrl;
      } else {
        audio.currentTime = 0;
      }
      audio
        .play()
        .then(() => {
          if (gen === this.playGen) callbacks?.onStart?.();
          else audio.pause();
        })
        .catch(fail);
      return;
    }

    // Word-level precision slice playback
    const startSec = plan.startMs / 1000;
    const endSec = plan.endMs / 1000;
    const fadeStartSec = Math.max(startSec, (plan.endMs - FADE_OUT_MS) / 1000);

    const monitorSlice = () => {
      if (gen !== this.playGen) return;
      const t = audio.currentTime;
      if (t >= endSec) {
        finishOk();
        return;
      }
      if (t >= fadeStartSec && endSec > fadeStartSec) {
        const remainRatio = Math.max(0, Math.min(1, (endSec - t) / (endSec - fadeStartSec)));
        audio.volume = remainRatio;
      } else {
        audio.volume = 1;
      }
      this.rafId = requestAnimationFrame(monitorSlice);
    };

    const startPlaybackAtOffset = () => {
      if (gen !== this.playGen) return;
      try {
        audio.currentTime = startSec;
      } catch {
        // If seek fails before metadata is fully ready, wait for canplay/seeked
      }
      audio
        .play()
        .then(() => {
          if (gen !== this.playGen) {
            audio.pause();
            return;
          }
          callbacks?.onStart?.();
          this.rafId = requestAnimationFrame(monitorSlice);
          // Safety backstop timer in case requestAnimationFrame is throttled in background tabs
          const maxDurationMs = Math.max(350, plan.endMs - plan.startMs + 260);
          this.stopTimer = window.setTimeout(finishOk, maxDurationMs);
        })
        .catch(fail);
    };

    if (this.currentUrl !== plan.audioUrl) {
      this.currentUrl = plan.audioUrl;
      audio.src = plan.audioUrl;
      if (audio.readyState >= 1) {
        startPlaybackAtOffset();
      } else {
        const onReady = () => {
          audio.removeEventListener('loadedmetadata', onReady);
          startPlaybackAtOffset();
        };
        audio.addEventListener('loadedmetadata', onReady, { once: true });
        audio.load();
      }
    } else if (audio.readyState >= 1) {
      startPlaybackAtOffset();
    } else {
      const onReady = () => {
        audio.removeEventListener('loadedmetadata', onReady);
        startPlaybackAtOffset();
      };
      audio.addEventListener('loadedmetadata', onReady, { once: true });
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
