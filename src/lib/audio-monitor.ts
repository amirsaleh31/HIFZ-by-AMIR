import type { AudioQualityLevel } from './smart-recitation-engine';

export type PauseKind = 'none' | 'breathing' | 'hesitation' | 'long';

export interface AudioMonitorOptions {
  /** Multiplier applied to speech threshold (0.5 = more sensitive, 2.0 = less sensitive). Default 1.0 */
  sensitivity?: number;
  /** Maximum quiet duration classified as a natural breathing pause (seconds). Default 2.2 */
  breathingPauseMaxSec?: number;
  /** Quiet duration at or above which a pause counts as a long pause (seconds). Default 4.0 */
  longPauseSec?: number;
  /** Invoked when the active microphone track disconnects unexpectedly. */
  onMicDisconnected?: () => void;
}

export interface AudioMonitorSnapshot {
  /** Normalized instantaneous volume 0..1 */
  level: number;
  /** Ambient noise floor 0..1 calibrated quietly */
  noiseFloor: number;
  /** True when user appears to be actively speaking above the noise floor */
  isSpeaking: boolean;
  /** True when signal is near clipping */
  isClipping: boolean;
  /** Estimated local microphone quality for confidence guarding */
  quality: AudioQualityLevel;
  /** Duration of current silence in seconds */
  silenceSeconds: number;
  /** Active pause classification when not speaking */
  pauseKind: PauseKind;
  /** Natural breathing pauses detected during this session */
  breathingPauseCount: number;
  /** Long hesitation pauses detected during this session */
  longPauseCount: number;
  /** False if browser ended the microphone track */
  micConnected: boolean;
}

/**
 * Pure helper classifying a quiet duration as none, breathing pause, or long pause.
 */
export function classifyPauseDuration(
  silenceSeconds: number,
  breathingPauseMaxSec = 2.2,
  longPauseSec = 4.0,
): PauseKind {
  if (!Number.isFinite(silenceSeconds) || silenceSeconds < 0.65) return 'none';
  if (silenceSeconds >= longPauseSec) return 'long';
  if (silenceSeconds <= breathingPauseMaxSec) return 'breathing';
  return 'hesitation';
}

/**
 * Real-time on-device Web Audio API volume, noise-floor, clipping, and silence monitor.
 * Runs 100% locally in the browser; zero network requests, zero storage, zero cost.
 */
export class LiveAudioMonitor {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private data: Float32Array<ArrayBuffer> | null = null;
  private timer: number | null = null;
  private trackCleanup: Array<() => void> = [];
  private noiseFloor = 0.015;
  private lastVoiceMs = Date.now();
  private paused = false;
  private suppressUntilMs = 0;
  private sensitivity = 1.0;
  private breathingPauseMaxSec = 2.2;
  private longPauseSec = 4.0;
  private breathingPauseCount = 0;
  private longPauseCount = 0;
  private wasSpeaking = false;
  private currentPauseCounted: PauseKind = 'none';
  private micConnected = true;

  start(
    stream: MediaStream,
    onSample: (snap: AudioMonitorSnapshot) => void,
    options?: AudioMonitorOptions,
  ): void {
    this.stop();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.sensitivity = Math.max(0.5, Math.min(2.0, options?.sensitivity ?? 1.0));
    this.breathingPauseMaxSec = Math.max(1.0, Math.min(4.0, options?.breathingPauseMaxSec ?? 2.2));
    this.longPauseSec = Math.max(this.breathingPauseMaxSec + 0.5, Math.min(15.0, options?.longPauseSec ?? 4.0));
    this.breathingPauseCount = 0;
    this.longPauseCount = 0;
    this.wasSpeaking = false;
    this.currentPauseCounted = 'none';
    this.micConnected = true;

    this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Browsers may defer resume until next user gesture
      });
    }

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 512;
    this.analyser.smoothingTimeConstant = 0.45;
    this.source = this.ctx.createMediaStreamSource(stream);
    this.source.connect(this.analyser);
    this.data = new Float32Array(new ArrayBuffer(this.analyser.fftSize * 4));
    this.lastVoiceMs = Date.now();
    this.noiseFloor = 0.015;
    this.paused = false;
    this.suppressUntilMs = 0;

    // Watch for microphone disconnection (Bluetooth headset drop, unplugged USB mic, OS revoke)
    for (const track of stream.getAudioTracks()) {
      const handleEnded = () => {
        this.micConnected = false;
        onSample({
          level: 0,
          noiseFloor: this.noiseFloor,
          isSpeaking: false,
          isClipping: false,
          quality: 'low',
          silenceSeconds: 0,
          pauseKind: 'none',
          breathingPauseCount: this.breathingPauseCount,
          longPauseCount: this.longPauseCount,
          micConnected: false,
        });
        options?.onMicDisconnected?.();
      };
      track.addEventListener('ended', handleEnded);
      this.trackCleanup.push(() => track.removeEventListener('ended', handleEnded));
    }

    this.timer = window.setInterval(() => {
      if (this.paused || Date.now() < this.suppressUntilMs || !this.analyser || !this.data) return;
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      this.analyser.getFloatTimeDomainData(this.data);
      let sumSq = 0;
      let peak = 0;
      for (let i = 0; i < this.data.length; i++) {
        const v = Math.abs(this.data[i]);
        sumSq += v * v;
        if (v > peak) peak = v;
      }
      const rms = Math.sqrt(sumSq / this.data.length);
      const isClipping = peak >= 0.96;

      // Slowly adapt noise floor downward or during quiet moments
      if (rms < this.noiseFloor * 1.4) {
        this.noiseFloor = this.noiseFloor * 0.92 + rms * 0.08;
      }
      const speechThreshold = Math.max(0.022, Math.max(0.028, this.noiseFloor * 2.4) * this.sensitivity);
      const isSpeaking = rms >= speechThreshold;

      const now = Date.now();
      let silenceSeconds = 0;
      let pauseKind: PauseKind = 'none';

      if (isSpeaking) {
        this.lastVoiceMs = now;
        this.wasSpeaking = true;
        this.currentPauseCounted = 'none';
      } else {
        silenceSeconds = Math.max(0, (now - this.lastVoiceMs) / 1000);
        if (this.wasSpeaking) {
          pauseKind = classifyPauseDuration(silenceSeconds, this.breathingPauseMaxSec, this.longPauseSec);
          if (pauseKind === 'breathing' && this.currentPauseCounted === 'none') {
            this.breathingPauseCount += 1;
            this.currentPauseCounted = 'breathing';
          } else if (pauseKind === 'long' && this.currentPauseCounted !== 'long') {
            this.longPauseCount += 1;
            this.currentPauseCounted = 'long';
          }
        }
      }

      let quality: AudioQualityLevel = 'good';
      if (isClipping || this.noiseFloor > 0.14 || (isSpeaking && rms < this.noiseFloor * 1.2)) {
        quality = 'low';
      } else if (this.noiseFloor > 0.07 || rms < 0.04 || (isSpeaking && rms < this.noiseFloor * 1.6)) {
        quality = 'fair';
      }

      const normalizedLevel = Math.min(1, rms * 4.5);
      onSample({
        level: normalizedLevel,
        noiseFloor: this.noiseFloor,
        isSpeaking,
        isClipping,
        quality,
        silenceSeconds,
        pauseKind,
        breathingPauseCount: this.breathingPauseCount,
        longPauseCount: this.longPauseCount,
        micConnected: this.micConnected,
      });
    }, 120);
  }

  updateOptions(options: Pick<AudioMonitorOptions, 'sensitivity' | 'breathingPauseMaxSec' | 'longPauseSec'>): void {
    if (options.sensitivity !== undefined) {
      this.sensitivity = Math.max(0.5, Math.min(2.0, options.sensitivity));
    }
    if (options.breathingPauseMaxSec !== undefined) {
      this.breathingPauseMaxSec = Math.max(1.0, Math.min(4.0, options.breathingPauseMaxSec));
    }
    if (options.longPauseSec !== undefined) {
      this.longPauseSec = Math.max(this.breathingPauseMaxSec + 0.5, Math.min(15.0, options.longPauseSec));
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (!paused) {
      this.lastVoiceMs = Date.now();
      this.currentPauseCounted = 'none';
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    }
  }

  /**
   * Suppresses sampling briefly after Sheikh audio ends to prevent speaker decay echo.
   */
  suppressFor(durationMs: number): void {
    const safeMs = Math.max(0, durationMs);
    this.suppressUntilMs = Math.max(this.suppressUntilMs, Date.now() + safeMs);
    this.lastVoiceMs = this.suppressUntilMs;
    this.currentPauseCounted = 'none';
  }

  isSuppressed(): boolean {
    return this.paused || Date.now() < this.suppressUntilMs;
  }

  resetSilenceTimer(): void {
    this.lastVoiceMs = Date.now();
    this.currentPauseCounted = 'none';
  }

  getPauseCounts(): { breathingPauseCount: number; longPauseCount: number } {
    return {
      breathingPauseCount: this.breathingPauseCount,
      longPauseCount: this.longPauseCount,
    };
  }

  isRecentlySpeaking(windowMs = 350): boolean {
    return Date.now() - this.lastVoiceMs <= Math.max(50, windowMs);
  }

  stop(): void {
    for (const cleanup of this.trackCleanup) {
      try {
        cleanup();
      } catch {
        // ignore
      }
    }
    this.trackCleanup = [];
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.source) {
      try {
        this.source.disconnect();
      } catch {
        // ignore
      }
      this.source = null;
    }
    if (this.ctx) {
      try {
        void this.ctx.close().catch(() => {});
      } catch {
        // ignore
      }
      this.ctx = null;
    }
    this.analyser = null;
    this.data = null;
  }
}
