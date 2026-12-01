// All sound is synthesised with WebAudio — no audio files, nothing to load.
// The synth only starts after the player's first gesture (browsers demand
// one), and every effect is a short oscillator or noise burst.
export class SoundBank {
  constructor() {
    this.context = null;
    this.muted = false;
  }

  /** Call from a user gesture; safe to call again, it does nothing twice. */
  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume();
      return;
    }
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return;
      this.context = new AudioContext();
    } catch {
      this.context = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  /** A short tone sliding from `fromHz` to `toHz` over `seconds`. */
  tone(fromHz, toHz, seconds, type, volume) {
    if (!this.context || this.muted) return;
    try {
      const now = this.context.currentTime;
      const osc = this.context.createOscillator();
      const gain = this.context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(fromHz, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, toHz), now + seconds);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
      osc.connect(gain).connect(this.context.destination);
      osc.start(now);
      osc.stop(now + seconds + 0.02);
    } catch {
      // Sound is garnish: a failed beep never stops the game.
    }
  }

  /** A burst of filtered noise, for the explosion of a lost life. */
  noise(seconds, volume) {
    if (!this.context || this.muted) return;
    try {
      const now = this.context.currentTime;
      const length = Math.max(1, Math.floor(this.context.sampleRate * seconds));
      const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = this.context.createBufferSource();
      const gain = this.context.createGain();
      source.buffer = buffer;
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
      source.connect(gain).connect(this.context.destination);
      source.start(now);
    } catch {
      // Sound is garnish.
    }
  }

  collect(brave) {
    if (brave) this.tone(880, 1320, 0.12, 'sine', 0.16);
    else this.tone(660, 990, 0.09, 'sine', 0.12);
  }

  flip() {
    this.tone(420, 560, 0.06, 'square', 0.06);
  }

  nearMiss() {
    this.tone(1200, 900, 0.07, 'triangle', 0.08);
  }

  hit() {
    this.noise(0.35, 0.25);
    this.tone(220, 55, 0.4, 'sawtooth', 0.18);
  }

  waveClear() {
    this.tone(523, 523, 0.09, 'sine', 0.12);
    setTimeout(() => this.tone(659, 659, 0.09, 'sine', 0.12), 90);
    setTimeout(() => this.tone(784, 784, 0.14, 'sine', 0.12), 180);
  }

  gameOver() {
    this.tone(392, 392, 0.16, 'sine', 0.14);
    setTimeout(() => this.tone(311, 311, 0.16, 'sine', 0.14), 160);
    setTimeout(() => this.tone(233, 180, 0.4, 'sine', 0.14), 320);
  }
}
