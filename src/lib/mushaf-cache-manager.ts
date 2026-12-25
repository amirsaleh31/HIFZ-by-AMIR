import { clampMushafPage, type MushafPagesManifest } from './mushaf-meta';
import {
  fetchAndVerifyMushafPage,
  getCachedMushafPageNumbers,
  isQuotaError,
} from './mushaf-storage';

const AUTO_CACHE_PREF_KEY = 'hifz-mushaf-autocache-v1';
const BROADCAST_CHANNEL_NAME = 'hifz_mushaf_cache';
const MAX_CONCURRENCY = 2;
const TOTAL_PAGES = 604;
const MIN_FREE_QUOTA_BYTES = 12 * 1024 * 1024; // 12 MB safety reserve

export interface NetworkConnectionHint {
  saveData?: boolean;
  effectiveType?: string;
  type?: string;
  addEventListener?: (event: string, listener: () => void) => void;
  removeEventListener?: (event: string, listener: () => void) => void;
}

export type MushafBackgroundStatus =
  | 'idle'
  | 'prefetching'
  | 'background_sync'
  | 'paused_offline'
  | 'paused_datasaver'
  | 'paused_slow'
  | 'paused_quota'
  | 'disabled'
  | 'completed';

export interface MushafCacheSnapshot {
  cachedCount: number;
  status: MushafBackgroundStatus;
  autoCacheEnabled: boolean;
  currentPageQueued: number | null;
}

/**
 * Pure priority queue builder for immediate neighborhood prefetch around page N:
 * - Standard mode: [N+1, N+2, N+3, N+4, N+5, N-1, N-2, N+6..N+10]
 * - Data Saver mode: [N+1, N+2, N-1, N-2]
 */
export function buildNeighborhoodPriorityList(
  currentPage: number,
  dataSaverOnly = false,
): number[] {
  const n = clampMushafPage(currentPage);
  const rawOffsets = dataSaverOnly
    ? [1, 2, -1, -2]
    : [1, 2, 3, 4, 5, -1, -2, 6, 7, 8, 9, 10];
  const seen = new Set<number>();
  const result: number[] = [];
  for (const offset of rawOffsets) {
    const p = n + offset;
    if (p >= 1 && p <= TOTAL_PAGES && p !== n && !seen.has(p)) {
      seen.add(p);
      result.push(p);
    }
  }
  return result;
}

/**
 * Pure connection policy checker so behavior is deterministic and unit-testable.
 */
export function evaluateNetworkPolicy(opts: {
  online: boolean;
  saveData?: boolean;
  effectiveType?: string;
}): {
  allowNeighborhood: boolean;
  allowFullBackground: boolean;
  dataSaverOnly: boolean;
  reason: MushafBackgroundStatus | null;
} {
  if (!opts.online) {
    return {
      allowNeighborhood: false,
      allowFullBackground: false,
      dataSaverOnly: true,
      reason: 'paused_offline',
    };
  }
  if (opts.saveData) {
    return {
      allowNeighborhood: true,
      allowFullBackground: false,
      dataSaverOnly: true,
      reason: 'paused_datasaver',
    };
  }
  const eff = (opts.effectiveType || '').toLowerCase();
  if (eff === 'slow-2g' || eff === '2g') {
    return {
      allowNeighborhood: false,
      allowFullBackground: false,
      dataSaverOnly: true,
      reason: 'paused_slow',
    };
  }
  return {
    allowNeighborhood: true,
    allowFullBackground: true,
    dataSaverOnly: false,
    reason: null,
  };
}

function getNetworkConnection(): NetworkConnectionHint | null {
  if (typeof navigator === 'undefined') return null;
  return (
    (navigator as unknown as { connection?: NetworkConnectionHint }).connection ?? null
  );
}

export function loadAutoCachePreference(): boolean {
  try {
    const saved = window.localStorage.getItem(AUTO_CACHE_PREF_KEY);
    if (saved === '0') return false;
    if (saved === '1') return true;
  } catch {
    // ignore private-mode storage errors
  }
  // Default ON unless Data Saver is explicitly enabled by browser/OS
  return !Boolean(getNetworkConnection()?.saveData);
}

export function saveAutoCachePreference(enabled: boolean): void {
  try {
    window.localStorage.setItem(AUTO_CACHE_PREF_KEY, enabled ? '1' : '0');
  } catch {
    // ignore private-mode storage errors
  }
}

type IdleHandle = number;

function scheduleIdle(cb: () => void, delayMs = 900): IdleHandle {
  if (typeof window === 'undefined') return 0;
  const w = window as unknown as {
    requestIdleCallback?: (fn: () => void, opts?: { timeout?: number }) => number;
  };
  if (typeof w.requestIdleCallback === 'function') {
    return w.requestIdleCallback(cb, { timeout: Math.max(1500, delayMs) });
  }
  return window.setTimeout(cb, delayMs);
}

function cancelIdle(handle: IdleHandle): void {
  if (!handle || typeof window === 'undefined') return;
  const w = window as unknown as {
    cancelIdleCallback?: (id: number) => void;
  };
  if (typeof w.cancelIdleCallback === 'function') {
    w.cancelIdleCallback(handle);
  } else {
    window.clearTimeout(handle);
  }
}

type SnapshotListener = (snapshot: MushafCacheSnapshot) => void;

/**
 * Lightweight, non-blocking background cache manager for the 604-page Madinah Mushaf.
 * - Immediately prefetches neighborhood pages around N on page turn.
 * - Gently fills remaining uncached pages during browser idle slices (max 2 concurrent).
 * - Respects Save-Data, slow 2G connections, offline state, and storage quota.
 * - Synchronizes cache count cleanly across open tabs via BroadcastChannel.
 */
class MushafCacheManager {
  private manifest: MushafPagesManifest | null = null;
  private cachedPages = new Set<number>();
  private inFlight = new Set<number>();
  private neighborhoodQueue: number[] = [];
  private activePage = 1;
  private activeCount = 0;
  private idleHandle: IdleHandle = 0;
  private quotaExhausted = false;
  private manualDownloadActive = false;
  private initialized = false;
  private autoCacheEnabled = true;
  private status: MushafBackgroundStatus = 'idle';
  private listeners = new Set<SnapshotListener>();
  private prefetchAbort: AbortController | null = null;
  private channel: BroadcastChannel | null = null;

  private boundOnline = () => {
    this.quotaExhausted = false;
    this.evaluateAndKick();
  };

  private boundOffline = () => {
    this.abortPrefetch();
    this.setStatus('paused_offline');
  };

  private boundConnectionChange = () => {
    this.evaluateAndKick();
  };

  private ensureInitialized() {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;
    this.autoCacheEnabled = loadAutoCachePreference();

    window.addEventListener('online', this.boundOnline);
    window.addEventListener('offline', this.boundOffline);
    getNetworkConnection()?.addEventListener?.('change', this.boundConnectionChange);

    try {
      if (typeof BroadcastChannel !== 'undefined') {
        this.channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
        this.channel.onmessage = (event) => {
          const data = event.data as { type?: string; page?: number };
          if (data?.type === 'page_cached' && typeof data.page === 'number') {
            this.cachedPages.add(clampMushafPage(data.page));
            this.emit();
          } else if (data?.type === 'cache_cleared') {
            this.cachedPages.clear();
            this.quotaExhausted = false;
            this.emit();
          }
        };
      }
    } catch {
      this.channel = null;
    }
  }

  subscribe(listener: SnapshotListener): () => void {
    this.ensureInitialized();
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): MushafCacheSnapshot {
    return {
      cachedCount: this.cachedPages.size,
      status: this.status,
      autoCacheEnabled: this.autoCacheEnabled,
      currentPageQueued: this.neighborhoodQueue[0] ?? null,
    };
  }

  private emit() {
    const snap = this.getSnapshot();
    for (const l of this.listeners) l(snap);
  }

  private setStatus(next: MushafBackgroundStatus) {
    if (this.status === next) return;
    this.status = next;
    this.emit();
  }

  async attach(manifest: MushafPagesManifest, currentPage: number): Promise<void> {
    this.ensureInitialized();
    this.manifest = manifest;
    this.activePage = clampMushafPage(currentPage);
    this.cachedPages = await getCachedMushafPageNumbers();
    this.emit();
    this.prioritizeAround(this.activePage);
  }

  async syncCachedSetFromIdb(): Promise<number> {
    this.ensureInitialized();
    this.cachedPages = await getCachedMushafPageNumbers();
    if (this.cachedPages.size >= TOTAL_PAGES) {
      this.setStatus('completed');
    } else {
      this.emit();
    }
    return this.cachedPages.size;
  }

  notifyPageCached(pageNumber: number): void {
    this.ensureInitialized();
    const p = clampMushafPage(pageNumber);
    this.cachedPages.add(p);
    try {
      this.channel?.postMessage({ type: 'page_cached', page: p });
    } catch {
      // ignore broadcast errors
    }
    if (this.cachedPages.size >= TOTAL_PAGES) {
      this.setStatus('completed');
    } else {
      this.emit();
    }
  }

  notifyCacheCleared(): void {
    this.abortPrefetch();
    this.cachedPages.clear();
    this.neighborhoodQueue = [];
    this.quotaExhausted = false;
    try {
      this.channel?.postMessage({ type: 'cache_cleared' });
    } catch {
      // ignore broadcast errors
    }
    this.setStatus(this.autoCacheEnabled ? 'idle' : 'disabled');
  }

  setManualDownloadActive(active: boolean): void {
    this.manualDownloadActive = active;
    if (active) {
      this.abortPrefetch();
    } else {
      this.evaluateAndKick();
    }
  }

  setAutoCacheEnabled(enabled: boolean): void {
    this.ensureInitialized();
    this.autoCacheEnabled = enabled;
    saveAutoCachePreference(enabled);
    if (!enabled) {
      if (this.idleHandle) {
        cancelIdle(this.idleHandle);
        this.idleHandle = 0;
      }
      this.setStatus('disabled');
    } else {
      this.quotaExhausted = false;
      this.evaluateAndKick();
    }
    this.emit();
  }

  prioritizeAround(pageNumber: number): void {
    this.ensureInitialized();
    this.activePage = clampMushafPage(pageNumber);
    if (!this.manifest) return;

    const policy = this.getCurrentPolicy();
    if (!policy.allowNeighborhood) {
      this.setStatus(policy.reason ?? 'paused_offline');
      return;
    }

    // Cancel stale neighborhood prefetch requests when user flips pages rapidly
    this.abortPrefetch();
    this.prefetchAbort = new AbortController();

    const ordered = buildNeighborhoodPriorityList(this.activePage, policy.dataSaverOnly);
    this.neighborhoodQueue = ordered.filter(
      (p) => !this.cachedPages.has(p) && !this.inFlight.has(p),
    );
    this.evaluateAndKick();
  }

  private abortPrefetch(): void {
    if (this.idleHandle) {
      cancelIdle(this.idleHandle);
      this.idleHandle = 0;
    }
    if (this.prefetchAbort) {
      this.prefetchAbort.abort();
      this.prefetchAbort = null;
    }
  }

  private getCurrentPolicy() {
    const online = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
    const conn = getNetworkConnection();
    return evaluateNetworkPolicy({
      online,
      saveData: conn?.saveData,
      effectiveType: conn?.effectiveType,
    });
  }

  private async hasSufficientStorageHeadroom(): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
      return true;
    }
    try {
      const est = await navigator.storage.estimate();
      if (typeof est.quota === 'number' && typeof est.usage === 'number') {
        const free = est.quota - est.usage;
        return free > MIN_FREE_QUOTA_BYTES;
      }
    } catch {
      return true;
    }
    return true;
  }

  private pickNextPage(allowFullBackground: boolean): number | null {
    // 1. Always drain immediate neighborhood queue first
    while (this.neighborhoodQueue.length > 0) {
      const next = this.neighborhoodQueue.shift()!;
      if (!this.cachedPages.has(next) && !this.inFlight.has(next)) {
        return next;
      }
    }
    if (!allowFullBackground) return null;

    // 2. Then gently fill remaining uncached pages forward from activePage, wrapping around 1..604
    for (let offset = 1; offset <= TOTAL_PAGES; offset++) {
      const p = ((this.activePage - 1 + offset) % TOTAL_PAGES) + 1;
      if (!this.cachedPages.has(p) && !this.inFlight.has(p)) {
        return p;
      }
    }
    return null;
  }

  private evaluateAndKick(): void {
    if (!this.manifest || this.manualDownloadActive || this.quotaExhausted) return;
    if (this.cachedPages.size >= TOTAL_PAGES) {
      this.setStatus('completed');
      return;
    }

    const policy = this.getCurrentPolicy();
    if (!policy.allowNeighborhood) {
      this.setStatus(policy.reason ?? 'paused_offline');
      return;
    }

    const hasNeighborhoodWork = this.neighborhoodQueue.some(
      (p) => !this.cachedPages.has(p) && !this.inFlight.has(p),
    );
    const allowFullBg = this.autoCacheEnabled && policy.allowFullBackground;

    if (!hasNeighborhoodWork && !allowFullBg) {
      this.setStatus(!this.autoCacheEnabled ? 'disabled' : (policy.reason ?? 'idle'));
      return;
    }

    // Kick immediate neighborhood right away (up to MAX_CONCURRENCY)
    if (hasNeighborhoodWork) {
      this.setStatus('prefetching');
      while (this.activeCount < MAX_CONCURRENCY) {
        const next = this.pickNextPage(false);
        if (next === null) break;
        void this.downloadOne(next, true);
      }
      return;
    }

    // Schedule polite background idle slice
    if (allowFullBg && !this.idleHandle && this.activeCount < MAX_CONCURRENCY) {
      this.idleHandle = scheduleIdle(() => {
        this.idleHandle = 0;
        void this.runBackgroundSlice();
      }, 1200);
    }
  }

  private async runBackgroundSlice(): Promise<void> {
    if (!this.manifest || this.manualDownloadActive || this.quotaExhausted || !this.autoCacheEnabled) {
      return;
    }
    const policy = this.getCurrentPolicy();
    if (!policy.allowFullBackground) {
      this.setStatus(policy.reason ?? 'idle');
      return;
    }

    const hasRoom = await this.hasSufficientStorageHeadroom();
    if (!hasRoom) {
      this.quotaExhausted = true;
      this.setStatus('paused_quota');
      return;
    }

    this.setStatus('background_sync');
    while (this.activeCount < MAX_CONCURRENCY) {
      const next = this.pickNextPage(true);
      if (next === null) {
        if (this.cachedPages.size >= TOTAL_PAGES) {
          this.setStatus('completed');
        }
        return;
      }
      void this.downloadOne(next, false);
    }
  }

  private async downloadOne(pageNumber: number, isNeighborhood: boolean): Promise<void> {
    if (!this.manifest) return;
    this.inFlight.add(pageNumber);
    this.activeCount += 1;

    try {
      const signal = isNeighborhood ? this.prefetchAbort?.signal : undefined;
      await fetchAndVerifyMushafPage(pageNumber, this.manifest, {
        saveToIdb: true,
        signal,
      });
      this.cachedPages.add(pageNumber);
      try {
        this.channel?.postMessage({ type: 'page_cached', page: pageNumber });
      } catch {
        // ignore broadcast error
      }
      this.emit();
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        // Re-prioritized by user turning page quickly — silently ignore
      } else if (isQuotaError(err) || (err instanceof Error && err.message.includes('مساحة التخزين'))) {
        this.quotaExhausted = true;
        this.setStatus('paused_quota');
      } else if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        this.setStatus('paused_offline');
      }
      // Transient fetch errors silently skip so background prefetch never spams UI
    } finally {
      this.inFlight.delete(pageNumber);
      this.activeCount = Math.max(0, this.activeCount - 1);
      if (this.activeCount < MAX_CONCURRENCY && !this.quotaExhausted && !this.manualDownloadActive) {
        if (this.neighborhoodQueue.length > 0) {
          this.evaluateAndKick();
        } else if (this.autoCacheEnabled && this.cachedPages.size < TOTAL_PAGES) {
          if (!this.idleHandle) {
            this.idleHandle = scheduleIdle(() => {
              this.idleHandle = 0;
              void this.runBackgroundSlice();
            }, 900);
          }
        } else if (this.cachedPages.size >= TOTAL_PAGES) {
          this.setStatus('completed');
        }
      }
    }
  }
}

export const mushafCacheManager = new MushafCacheManager();
