// Mastery tracking. A level is mastered when, over the last WINDOW answers,
// at least PASS were right AND every number in the level's range was answered
// correctly at least PER_NUM times. That stops a child moving up while still mixing up 6 and 9.
export const WINDOW = 20, PASS = 18, PER_NUM = 2;

const ms = (gs, lv) => gs.mastery[lv] ||= { recent: [], per: {} };
const nums = def => { const [a, b] = def.range, out = []; for (let n = a; n <= b; n++) out.push(n); return out; };

export function record(gs, lv, n, ok) {
  const m = ms(gs, lv);
  m.recent.push(ok ? 1 : 0);
  if (m.recent.length > WINDOW) m.recent.shift();
  if (ok) m.per[n] = (m.per[n] || 0) + 1;
}
export function progress(gs, lv, def) {
  const m = ms(gs, lv), list = nums(def);
  const right = m.recent.reduce((a, b) => a + b, 0);
  const cover = list.reduce((a, n) => a + Math.min(PER_NUM, m.per[n] || 0) / PER_NUM, 0) / list.length;
  return Math.min(1, .5 * Math.min(1, right / PASS) + .5 * cover);
}
export function mastered(gs, lv, def) {
  const m = ms(gs, lv);
  return m.recent.length >= WINDOW && m.recent.reduce((a, b) => a + b, 0) >= PASS && nums(def).every(n => (m.per[n] || 0) >= PER_NUM);
}
// Numbers in this level that still need practice (used by games to pick them a little more often).
export function weak(gs, lv, def) { const m = ms(gs, lv); return nums(def).filter(n => (m.per[n] || 0) < PER_NUM); }
