// Little synthesized sound effects (no audio files needed).
let ac = null, on = () => true;
export const setSoundGetter = f => { on = f; };
export function audio() {
  try { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { /* no audio */ }
}
export function getAC() { audio(); return ac; }
export function tone(f, t0, d, type = 'triangle', v = .14, f2) {
  if (!ac || !on()) return;
  const t = ac.currentTime + t0, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .02);
}
export const sfx = {
  yay: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .07, .18)),
  eat: () => { tone(160, 0, .2, 'sawtooth', .1); tone(95, .12, .3, 'sawtooth', .1); },
  no: () => tone(200, 0, .14, 'square', .05),
  party: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * .09, .25)),
  levelup: () => [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i * .11, .28)),
  go: (d, b) => { tone(70, 0, Math.min(d, 2.5), 'sawtooth', .07, 160 + b * 500); if (b > .75) [880, 1175, 1568].forEach((f, i) => tone(f, .1 + i * .08, .2)); },
  land: () => { tone(120, 0, .18, 'sine', .2, 60); [660, 880].forEach((f, i) => tone(f, .12 + i * .09, .18)); },
  sputter: () => [0, .12, .26, .34].forEach(t => tone(90 + Math.random() * 40, t, .09, 'square', .08)),
};
