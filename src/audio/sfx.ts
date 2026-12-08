let ctx: AudioContext | null = null;

function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, dur = 0.08, type: OscillatorType = 'square', vol = 0.1, slideTo?: number, delay = 0) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur = 0.06, vol = 0.12, filter = 2400, delay = 0) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = filter;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(c.destination);
  src.start(t0);
}

export const sfx = {
  deal: (i = 0) => noise(0.05, 0.1, 3000 + i * 120, i * 0.045),
  click: () => tone(520, 0.04, 'triangle', 0.08),
  select: () => {
    tone(660, 0.05, 'triangle', 0.09);
    tone(990, 0.05, 'triangle', 0.05, undefined, 0.03);
  },
  deselect: () => tone(420, 0.05, 'triangle', 0.07),
  chip: (i = 0) => tone(520 * Math.pow(1.06, i), 0.06, 'square', 0.07),
  mult: (i = 0) => tone(220 * Math.pow(1.06, i), 0.09, 'sawtooth', 0.08),
  mul: () => {
    tone(180, 0.16, 'sawtooth', 0.1, 520);
    noise(0.08, 0.06, 1200);
  },
  money: () => {
    tone(1320, 0.06, 'square', 0.06);
    tone(1760, 0.1, 'square', 0.06, undefined, 0.06);
  },
  hand: () => {
    tone(392, 0.08, 'triangle', 0.09);
    tone(523, 0.08, 'triangle', 0.09, undefined, 0.07);
  },
  total: () => {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.12, 'triangle', 0.1, undefined, i * 0.06));
  },
  buy: () => {
    tone(880, 0.06, 'square', 0.07);
    tone(1175, 0.09, 'square', 0.07, undefined, 0.06);
  },
  error: () => tone(160, 0.14, 'sawtooth', 0.09, 110),
  win: () => {
    [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.18, 'triangle', 0.11, undefined, i * 0.1));
  },
  lose: () => {
    [392, 330, 262, 196].forEach((f, i) => tone(f, 0.22, 'sawtooth', 0.09, undefined, i * 0.14));
  },
  shuffle: () => {
    for (let i = 0; i < 5; i++) noise(0.04, 0.07, 2000 + i * 200, i * 0.05);
  },
};
