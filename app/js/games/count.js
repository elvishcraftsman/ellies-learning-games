// Shared pieces for the counting games (Cargo Crane, Bucket Brigade): the child counts some things
// and answers with one number. The game then acts it out one step per count, so a wrong answer
// visibly falls short or goes too far.

// Options both counting games offer (added to each game's own options).
export const COUNT_OPTS = [
  { key: 'countAlong', type: 'seg', label: 'Ellie counts out loud while it happens', choices: [['auto', 'First two levels'], ['on', 'Always'], ['off', 'Never']], note: 'The child still answers with one number; Ellie then counts up to it as each thing is lifted or filled.' },
  { key: 'tapCount', type: 'toggle', label: 'Tapping a thing puts a number on it (counting help)' },
  { key: 'helpAfter', type: 'toggle', label: 'After two wrong tries, Ellie counts them together with the child' },
];
export const COUNT_DEFAULTS = { countAlong: 'auto', tapCount: true, helpAfter: true };
export const countsAlong = (opts, lvl) => opts.countAlong === 'on' || (opts.countAlong !== 'off' && !!lvl.countAlong);

export const ease = t => (t < .5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2);
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const pickA = a => a[Math.floor(Math.random() * a.length)];

// A tiny event queue that only advances while the game isn't paused.
export function timeline() {
  let q = [], now = 0;
  return {
    at(delay, fn) { q.push({ t: now + delay, fn }); },
    clear() { q = []; },
    tick(dt) {
      now += dt;
      for (;;) { const i = q.findIndex(e => e.t <= now); if (i < 0) break; const [e] = q.splice(i, 1); e.fn(); }
    },
  };
}

// ---- arrangements -------------------------------------------------------------------------------
// Positions for n things, in "cell" units (each thing is about 1 cell), already in counting order.
//   row      one straight line
//   rows     lines of up to 5 (n <= 10) or 10
//   dice     dice patterns: one die up to 6, then a 5 plus the rest, ...
//   fives    lines of five with a gap between fives (two fives per line)
//   stacks   towers of five, standing side by side
//   scatter  a loose pile
const DICE = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] };
function chunks(n, size, max) { const out = []; let left = n; while (left > max) { out.push(size); left -= size; } if (left) out.push(left); return out; }

export function arrange(n, style) {
  const pts = [];
  if (style === 'row') for (let i = 0; i < n; i++) pts.push({ x: i * 1.3, y: 0 });
  else if (style === 'rows') {
    const per = n <= 5 ? n : n <= 10 ? 5 : 10;
    for (let i = 0; i < n; i++) pts.push({ x: (i % per) * 1.3, y: Math.floor(i / per) * 1.3 });
  } else if (style === 'fives') {
    for (let i = 0; i < n; i++) { const row = Math.floor(i / 10), k = i % 10; pts.push({ x: k * 1.2 + (k >= 5 ? .9 : 0), y: row * 1.35 }); }
  } else if (style === 'stacks') {
    for (let i = 0; i < n; i++) { const c = Math.floor(i / 5), r = i % 5; pts.push({ x: c * 1.3, y: 4 - r }); }
  } else if (style === 'dice') {
    let ox = 0;
    for (const k of chunks(n, 5, 6)) { for (const [c, r] of DICE[k]) pts.push({ x: ox + c * .95, y: r * .95 }); ox += 3.6; }
  } else { // scatter
    const cw = Math.max(2.6, Math.sqrt(n * 4.2)), ch = Math.max(1.6, cw * .5);
    for (let tries = 0; pts.length < n && tries < 4000; tries++) {
      const p = { x: Math.random() * cw, y: Math.random() * ch };
      if (pts.every(q => (q.x - p.x) ** 2 + (q.y - p.y) ** 2 > 1.3 * 1.3)) pts.push(p);
    }
    while (pts.length < n) pts.push({ x: cw + pts.length * 1.3, y: 0 }); // never happens in practice
    pts.sort((a, b) => a.x - b.x);
  }
  // reading order inside each group is already set; normalise to start at 0,0
  const mx = Math.min(...pts.map(p => p.x)), my = Math.min(...pts.map(p => p.y));
  return pts.map(p => ({ x: p.x - mx, y: p.y - my }));
}

// Fit cell-unit points into a box: returns the thing size s and pixel centres.
// align: 'bottom' puts the lowest row on the box's bottom edge.
export function fit(pts, box, maxS, align = 'bottom') {
  const w = Math.max(...pts.map(p => p.x)) + 1, h = Math.max(...pts.map(p => p.y)) + 1;
  const s = Math.min(box.w / w, box.h / h, maxS);
  const ox = box.x + (box.w - w * s) / 2, oy = align === 'bottom' ? box.y + box.h - h * s : box.y + (box.h - h * s) / 2;
  return { s, pts: pts.map(p => ({ x: ox + (p.x + .5) * s, y: oy + (p.y + .5) * s })) };
}

// ---- tap-to-count + badges ----------------------------------------------------------------------
// Numbers the child (or Ellie, when helping) has put on things. marks: index -> number.
export function counter(ctx) {
  const marks = new Map();
  let next = 1;
  return {
    marks,
    reset() { marks.clear(); next = 1; },
    tap(i) {
      if (i < 0) return;
      if (!marks.has(i)) { marks.set(i, next++); ctx.sfx.tick(); }
      ctx.say(marks.get(i));
    },
  };
}

export function drawBadge(g, x, y, r, n, font = 'Fredoka', col = '#1fb35a') {
  g.save();
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = col; g.fill();
  g.lineWidth = Math.max(2, r * .16); g.strokeStyle = '#1f2a37'; g.stroke();
  const s = String(n);
  g.font = `600 ${r * (s.length > 1 ? 1.1 : 1.35)}px "${font}", Fredoka, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
  g.fillText(s, x, y + r * .08);
  g.restore();
}

export function rrect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

// Canvas that tracks its element's size (CSS px), with a hit-test helper for taps.
export function canvas(root, onTap) {
  const cv = document.createElement('canvas'); root.append(cv);
  const g = cv.getContext('2d'), view = { W: 600, H: 400 };
  const fitCv = () => { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); view.W = r.width || 600; view.H = r.height || 400; cv.width = view.W * d; cv.height = view.H * d; g.setTransform(d, 0, 0, d, 0, 0); };
  const ro = new ResizeObserver(fitCv); ro.observe(cv); fitCv();
  cv.addEventListener('pointerdown', e => { const r = cv.getBoundingClientRect(); onTap(e.clientX - r.left, e.clientY - r.top); });
  return { cv, g, view, stop: () => ro.disconnect() };
}
