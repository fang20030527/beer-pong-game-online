let sharedAudioContext;

function browserTone(frequency, durationMs, gainValue) {
  const AudioContext =
    globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!AudioContext) return;

  sharedAudioContext ??= new AudioContext();
  sharedAudioContext.resume?.();

  const oscillator = sharedAudioContext.createOscillator();
  const gain = sharedAudioContext.createGain();
  oscillator.type = frequency > 400 ? "sine" : "triangle";
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(gainValue, sharedAudioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    sharedAudioContext.currentTime + durationMs / 1_000,
  );
  oscillator.connect(gain).connect(sharedAudioContext.destination);
  oscillator.start();
  oscillator.stop(sharedAudioContext.currentTime + durationMs / 1_000);
}

export function createEffects({
  tone = browserTone,
  vibrate = (pattern) => globalThis.navigator?.vibrate?.(pattern),
} = {}) {
  let muted = false;
  let hapticsEnabled = true;

  return {
    setMuted(value) {
      muted = Boolean(value);
    },
    setHapticsEnabled(value) {
      hapticsEnabled = Boolean(value);
    },
    playImpact(strength) {
      const normalized = Math.min(1, Math.max(0, strength));
      if (!muted) {
        tone(
          180 + normalized * 90,
          55,
          0.025 + normalized * 0.025,
        );
      }
      if (hapticsEnabled) vibrate(12);
    },
    playSink() {
      if (!muted) tone(520, 180, 0.065);
      if (hapticsEnabled) vibrate([18, 35, 28]);
    },
  };
}
