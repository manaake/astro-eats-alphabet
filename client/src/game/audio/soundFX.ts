let _ctx: AudioContext | null = null;

function ctx(): AudioContext {
  if (!_ctx || _ctx.state === 'closed') {
    const Ctor = window.AudioContext || (window as any).webkitAudioContext;
    _ctx = new Ctor();
  }
  if (_ctx.state === 'suspended') _ctx.resume().catch(() => {});
  return _ctx;
}

function osc(
  type: OscillatorType,
  freqStart: number,
  freqEnd: number,
  dur: number,
  vol: number,
  freqMid?: { t: number; f: number },
) {
  const c = ctx();
  const o = c.createOscillator();
  const g = c.createGain();
  o.connect(g);
  g.connect(c.destination);
  o.type = type;
  const now = c.currentTime;
  o.frequency.setValueAtTime(freqStart, now);
  if (freqMid) o.frequency.linearRampToValueAtTime(freqMid.f, now + freqMid.t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), now + dur);
  g.gain.setValueAtTime(vol, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  o.start(now);
  o.stop(now + dur + 0.02);
}

/** Normal WOOF: descending square wave burst */
export function playBark() {
  osc('square', 340, 180, 0.13, 0.15);
  // second harmonic adds body
  osc('square', 170, 90,  0.10, 0.06);
}

/** Squeak bark: high ascending sine wobble */
export function playSqueakBark() {
  osc('sine', 820, 960, 0.06, 0.20, { t: 0.04, f: 1180 });
  osc('sine', 960, 820, 0.08, 0.12);
}
