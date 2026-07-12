/**
 * Tiny WebAudio synth — no audio assets needed, works offline, zero cost.
 * All sounds are short generated tones.
 */
class Sfx {
  private ctx: AudioContext | null = null;

  /** Must be called from a user gesture (browser autoplay policy). */
  unlock(): void {
    if (!this.ctx) this.ctx = new AudioContext();
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType,
    gain: number,
    when = 0,
  ): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  place(): void {
    this.tone(180, 0.1, 'square', 0.2);
  }

  slice(): void {
    this.tone(120, 0.14, 'sawtooth', 0.12);
  }

  /** Pitch rises a semitone per combo step — the classic "streak" feel. */
  perfect(combo: number): void {
    const base = 440 * Math.pow(1.0595, Math.min(combo, 12));
    this.tone(base, 0.16, 'sine', 0.28);
    this.tone(base * 1.5, 0.2, 'sine', 0.16, 0.05);
  }

  gameOver(): void {
    this.tone(220, 0.25, 'sawtooth', 0.18);
    this.tone(165, 0.3, 'sawtooth', 0.18, 0.12);
    this.tone(110, 0.5, 'sawtooth', 0.18, 0.26);
  }
}

export const sfx = new Sfx();
