export class ChipTune {
  private ctx: AudioContext;
  private loopTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    this.ctx = new Ctx();
  }

  private note(
    freq: number,
    startOffset: number,
    dur: number,
    type: OscillatorType = 'square',
    vol = 0.12,
  ) {
    if (this.ctx.state === 'closed') return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.type = type;
    osc.frequency.value = freq;
    const t = this.ctx.currentTime + startOffset;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.82);
    osc.start(t);
    osc.stop(t + dur);
  }

  private async scheduleVictory() {
    if (this.ctx.state === 'suspended') await this.ctx.resume();

    const sq  = (f: number, s: number, d: number, v = 0.13) => this.note(f, s, d, 'square',   v);
    const tri = (f: number, s: number, d: number, v = 0.08) => this.note(f, s, d, 'triangle', v);
    const saw = (f: number, s: number, d: number, v = 0.06) => this.note(f, s, d, 'sawtooth', v);

    // === Rising intro arpeggio ===
    sq(261.63, 0.00, 0.08);  // C4
    sq(329.63, 0.10, 0.08);  // E4
    sq(392.00, 0.20, 0.08);  // G4
    sq(523.25, 0.30, 0.08);  // C5
    sq(659.25, 0.40, 0.08);  // E5
    sq(783.99, 0.50, 0.08);  // G5
    sq(1046.5, 0.60, 0.38);  // C6 — held

    // === Main fanfare ===
    sq(783.99, 1.05, 0.18);  // G5
    sq(880.00, 1.25, 0.18);  // A5
    sq(987.77, 1.45, 0.18);  // B5
    sq(1046.5, 1.65, 0.48);  // C6

    sq(987.77, 2.20, 0.18);  // B5
    sq(880.00, 2.40, 0.18);  // A5
    sq(783.99, 2.60, 0.32);  // G5
    sq(783.99, 2.98, 0.12);  // G5 (pick-up)

    // === Resolution ===
    sq(698.46, 3.15, 0.18);  // F5
    sq(783.99, 3.35, 0.18);  // G5
    sq(880.00, 3.55, 0.18);  // A5
    sq(987.77, 3.75, 0.18);  // B5
    sq(1046.5, 3.95, 0.85);  // C6 — long finish

    // === Harmony (triangle) ===
    tri(523.25, 1.05, 0.58);
    tri(523.25, 1.65, 0.48);
    tri(659.25, 2.20, 0.62);
    tri(523.25, 3.00, 0.42);
    tri(659.25, 3.55, 0.22);
    tri(523.25, 3.95, 0.85);

    // === Bass (sawtooth) ===
    saw(130.81, 1.05, 0.58, 0.07);
    saw(130.81, 1.65, 0.48, 0.07);
    saw(196.00, 2.20, 0.80, 0.07);
    saw(130.81, 3.00, 1.80, 0.07);
  }

  playVictory() {
    this.scheduleVictory().catch(() => {});
    // Loop the fanfare so the scene stays musical
    this.loopTimer = setTimeout(() => this.playVictory(), 5200);
  }

  stop() {
    if (this.loopTimer !== null) {
      clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }
    try { this.ctx.close(); } catch {}
  }
}
