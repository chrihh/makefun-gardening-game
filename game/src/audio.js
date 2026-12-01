// Tiny synthesized sounds: no audio files, just short oscillator blips through
// the Web Audio API. Created lazily on the first user gesture so browsers allow it.
let context = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function tone(frequency, duration, type, gainValue, when = 0) {
  if (muted) return;
  try {
    context ??= new (window.AudioContext ?? window.webkitAudioContext)();
    if (context.state === 'suspended') void context.resume();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    const start = context.currentTime + when;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  } catch {
    // Sound is garnish: a browser without audio still plays the game.
  }
}

/** A soft pop when a seed goes into the soil. */
export function soundPlant() {
  tone(340, 0.09, 'sine', 0.12);
  tone(520, 0.08, 'sine', 0.08, 0.05);
}

/** A falling sprinkle while the can pours. */
export function soundWater() {
  tone(880, 0.06, 'sine', 0.05);
  tone(660, 0.06, 'sine', 0.05, 0.06);
  tone(520, 0.08, 'sine', 0.05, 0.12);
}

/** A bright two-note chime on a harvest, plus a coin clink. */
export function soundHarvest() {
  tone(660, 0.1, 'triangle', 0.12);
  tone(990, 0.14, 'triangle', 0.12, 0.07);
  tone(1320, 0.1, 'sine', 0.07, 0.14);
}

/** A dull thud for an action that cannot happen. */
export function soundError() {
  tone(160, 0.12, 'square', 0.06);
}

/** A short rising arpeggio when the day turns over. */
export function soundDay() {
  tone(440, 0.09, 'sine', 0.08);
  tone(554, 0.09, 'sine', 0.08, 0.08);
  tone(659, 0.12, 'sine', 0.08, 0.16);
}

/** A little fanfare for the show garden's win. */
export function soundWin() {
  [523, 659, 784, 1047].forEach((frequency, index) => {
    tone(frequency, 0.22, 'triangle', 0.12, index * 0.13);
  });
}
