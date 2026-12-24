import type { AudioQualityLevel } from './smart-recitation-engine';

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
  private noiseFloor = 0.015;
  private lastVoiceMs = Date.now();
  private paused = false;
  private suppressUntilMs = 0;

  start(stream: MediaStream, onSample: (snap: AudioMonitorSnapshot) => void): void {
    this.stop();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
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

    this.timer = window.setInterval(() => {
      if (this.paused || Date.now() < this.suppressUntilMs || !this.analyser || !this.data) return;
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
      const speechThreshold = Math.max(0.028, this.noiseFloor * 2.4);
      const isSpeaking = rms >= speechThreshold;

      const now = Date.now();
      if (isSpeaking) this.lastVoiceMs = now;
      const silenceSeconds = Math.max(0, (now - this.lastVoiceMs) / 1000);

      let quality: AudioQualityLevel = 'good';
      if (isClipping || this.noiseFloor > 0.14 || (isSpeaking && rms < this.noiseFloor * 1.8)) {
        quality = 'low';
      } else if (this.noiseFloor > 0.07 || rms < 0.04) {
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
      });
    }, 120);
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (!paused) this.lastVoiceMs = Date.now();
  }

  /**
   * Suppresses sampling briefly after Sheikh audio ends to prevent speaker decay echo.
   */
  suppressFor(durationMs: number): void {
    const safeMs = Math.max(0, durationMs);
    this.suppressUntilMs = Math.max(this.suppressUntilMs, Date.now() + safeMs);
    this.lastVoiceMs = this.suppressUntilMs;
  }

  isSuppressed(): boolean {
    return this.paused || Date.now() < this.suppressUntilMs;
  }

  resetSilenceTimer(): void {
    this.lastVoiceMs = Date.now();
  }

  stop(): void {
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
        void this.ctx.close();
      } catch {
        // ignore
      }
      this.ctx = null;
    }
    this.analyser = null;
    this.data = null;
  }
}
