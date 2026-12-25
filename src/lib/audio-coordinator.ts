/**
 * Lightweight singleton coordinator so independent audio players
 * (global reciter bar, MemorizePage ayah player, and RecitePage Sheikh segment player)
 * never play overlapping audio at the same time.
 */

export type AudioSourceId = 'global' | 'memorize' | 'recite' | 'recite_clip' | 'kids_recite';

const stopListeners = new Map<AudioSourceId, () => void>();

export function registerAudioStopHandler(source: AudioSourceId, onStop: () => void): () => void {
  stopListeners.set(source, onStop);
  return () => {
    if (stopListeners.get(source) === onStop) {
      stopListeners.delete(source);
    }
  };
}

export function claimActiveAudio(source: AudioSourceId): void {
  for (const [id, stop] of stopListeners.entries()) {
    if (id !== source) {
      try {
        stop();
      } catch {
        // ignore handler errors
      }
    }
  }
}
