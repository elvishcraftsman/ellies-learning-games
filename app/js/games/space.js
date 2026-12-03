// Flight routes and space scenery for Number Rocket. Every trip picks a random route,
// and higher levels unlock wilder routes and more things to fly past.
const pickA = a => a[Math.floor(Math.random() * a.length)];
const rnd = (a, b) => a + Math.random() * (b - a);

// Which routes each level (1-5) can pick from. Repeats make a route more likely.
export function routesFor(k) {
  const r = ['arc', 'hill', 'low'];
  if (k >= 2) r.push('loop', 'weave', 'arc');
  if (k >= 3) r.push('blackhole', 'weave');
  if (k >= 5) r.push('wormhole', 'wormhole', 'loop');
  return r;
}
const LABEL = { loop: 'Loop-the-loop!', weave: 'Asteroids ahead!', blackhole: 'Whoa, a black hole!', wormhole: 'Into the wormhole!' };

function sampleCR(wp, per = 14) {
  const out = [];
  for (let i = 0; i < wp.length - 1; i++) {
    const p0 = wp[i - 1] || wp[i], p1 = wp[i], p2 = wp[i + 1], p3 = wp[i + 2] || wp[i + 1];
    for (let j = 0; j < per; j++) {
      const t = j / per, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(c => .5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3)));
    }
  }
  out.push(wp[wp.length - 1].slice());
  return out;
}
const rock = (x, y, r) => ({
  type: 'rock', x, y, r, sh: Array.from({ length: 9 }, () => rnd(.78, 1.1)), spin: rnd(-1, 1), rot0: rnd(0, 6),
  c: pickA(['#8d7b68', '#7d7f8c', '#9a7b5f']), cr: [[rnd(-.3, .3), rnd(-.3, .3), rnd(.15, .25)], [rnd(-.4, .4), rnd(-.4, .4), rnd(.1, .18)]],
});

// Builds one trip from planet A (x0,y0) to planet B (x3,y3), in world pixels.
export function makeTrip({ x0, y0, x3, y3, W, H, s, k, limp, planets }) {
  const dx = x3 - x0, lo = H * .2, A = [x0, y0], B = [x3, y3], up = [x0, y0 - H * .13], down = [x3, y3 - H * .15];
  const route = limp ? 'low' : pickA(routesFor(k));
  const scen = [];
  let segs;
  if (route === 'arc') segs = [[A, up, [x0 + dx * .5, rnd(lo, H * .3)], down, B]];
  else if (route === 'hill') segs = [[A, up, [x0 + dx * .3, rnd(lo, H * .28)], [x0 + dx * .55, rnd(H * .36, H * .5)], [x0 + dx * .78, rnd(lo, H * .3)], down, B]];
  else if (route === 'low') segs = [[A, up, [x0 + dx * .5, rnd(H * .38, H * .5)], down, B]];
  else if (route === 'loop') {
    const cx = x0 + dx * rnd(.42, .58), cy = H * .34, R = Math.min(H * .12, dx * .11);
    segs = [[A, up, [cx - R * 1.6, cy + R * .7], [cx, cy + R], [cx + R, cy], [cx, cy - R], [cx - R, cy], [cx, cy + R], [cx + R * 1.6, cy + R * .7], down, B]];
  } else if (route === 'weave') {
    const n = 3 + Math.floor(Math.random() * 2), mid = H * .35, pts = [A, up], gap = s * .62;
    for (let i = 0; i < n; i++) {
      const gx = x0 + dx * (.22 + .56 * i / (n - 1)), gy = mid + (i % 2 ? 1 : -1) * H * .08;
      pts.push([gx, gy]);
      const r1 = rnd(s * .28, s * .45), r2 = rnd(s * .28, s * .45);
      scen.push(rock(gx + rnd(-8, 8), gy - gap - r1, r1), rock(gx + rnd(-8, 8), gy + gap + r2, r2));
    }
    pts.push(down, B); segs = [pts];
  } else if (route === 'blackhole') {
    const bx = x0 + dx * .5, by = H * .36, R = Math.min(H * .16, dx * .2), sd = Math.random() < .5 ? 1 : -1;
    segs = [[A, up, [bx - R * 1.15, by + sd * R * .25], [bx, by + sd * R], [bx + R * 1.15, by + sd * R * .25], down, B]];
    scen.push({ type: 'hole', x: bx, y: by, r: R * .5 });
  } else {
    const p1 = [x0 + dx * .3, H * .32], p2 = [x0 + dx * .7, H * .3];
    segs = [[A, up, [x0 + dx * .15, H * .28], p1], [p2, [x0 + dx * .85, H * .29], down, B]];
    scen.push({ type: 'portal', x: p1[0], y: p1[1], r: s * .7, hue: 300 }, { type: 'portal', x: p2[0], y: p2[1], r: s * .7, hue: 180 });
  }
  for (const sg of segs) for (let i = 1; i < sg.length - 1; i++) if (sg[i] !== up && sg[i] !== down) sg[i][1] = Math.max(H * .17, Math.min(H * .55, sg[i][1]));

  // Sample the route into an evenly measurable polyline. A wormhole jumps between segments.
  const pts = [], lens = []; let L = 0, jump = -1;
  segs.forEach((sg, si) => sampleCR(sg).forEach((p, i) => {
    if (pts.length) { if (i === 0 && si > 0) jump = L; else L += Math.hypot(p[0] - pts[pts.length - 1][0], p[1] - pts[pts.length - 1][1]); }
    pts.push(p); lens.push(L);
  }));
  const clear = (x, y, r, pad) => pts.every((p, i) => i % 2 || Math.hypot(p[0] - x, p[1] - y) > r + pad) && planets.every(q => Math.hypot(q.x - x, q.y - y) > q.r + r + 12);

  // Extra scenery, more of it on higher levels.
  if (!limp) {
    if (Math.random() < .35) scen.push({ type: 'moon', x: x0 + dx * rnd(.2, .8), y: H * rnd(.07, .17), r: H * rnd(.04, .07) });
    if (Math.random() < .3) for (let t = 0; t < 12; t++) { const x = x0 + dx * rnd(.2, .8), y = H * rnd(.1, .5); if (clear(x, y, s * .4, s * .5)) { scen.push({ type: 'sat', x, y, s: s * .8, rot: rnd(-.5, .5) }); break; } }
    if (k >= 2 && route !== 'weave' && route !== 'wormhole' && Math.random() < (k >= 3 ? .6 : .4)) {
      for (let t = 0, made = 0; t < 60 && made < k * 2 + 2; t++) {
        const r = rnd(s * .18, s * .4), x = x0 + dx * rnd(.15, .85), y = H * rnd(.2, .56);
        if (clear(x, y, r, s * .55)) { scen.push(rock(x, y, r)); made++; }
      }
    }
    if (k >= 3 && Math.random() < .3) scen.push({ type: 'ufo', follow: true, ox: s * 1.5, oy: -s * .7, x: x0, y: y0, s: s * .9 });
    if (k >= 4 && Math.random() < .35) scen.push({ type: 'neb', x: x0 + dx * .5, y: H * .3, r: H * .32, hue: pickA([200, 280, 320, 160]) });
  }
  const shower = !limp && k >= 4 && Math.random() < .3;
  return {
    pts, lens, total: L, jump, scen, route, shower, base: Math.abs(dx) * 1.25,
    label: shower ? 'Meteor shower!' : LABEL[route] || '',
    cometRate: limp ? 0 : [.15, .25, .35, .5, .7][k - 1] * (shower ? 8 : 1),
  };
}

// Position on the trip at progress e (0-1): x, y, heading, and scale (shrinks into a wormhole).
export function tripPos(tr, e) {
  const s = Math.max(0, Math.min(1, e)) * tr.total, L = tr.lens;
  let lo = 0, hi = L.length - 2;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (L[m] <= s) lo = m; else hi = m - 1; }
  let i = lo, a = tr.pts[i], b = tr.pts[i + 1] || a, seg = L[i + 1] - L[i];
  if (!(seg > 0) && tr.pts[i + 2]) { i++; a = tr.pts[i]; b = tr.pts[i + 1]; seg = L[i + 1] - L[i]; }
  const f = seg > 0 ? Math.min(1, (s - L[i]) / seg) : 1;
  const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f;
  const scale = tr.jump >= 0 ? Math.min(1, Math.abs(s - tr.jump) / 70) : 1;
  return { x, y, hd: Math.atan2(b[1] - a[1], (b[0] - a[0]) || .001), scale };
}

// Scenery drawing. 'back' things sit behind the planets, 'front' things in front.
const BACK = new Set(['moon', 'neb', 'sat']);
export function drawScenery(g, list, cam, clock, layer) {
  for (const o of list) {
    if (BACK.has(o.type) !== (layer === 'back')) continue;
    const x = o.x - cam, y = o.y;
    g.save(); g.lineWidth = 2.5; g.strokeStyle = '#14122b';
    if (o.type === 'neb') {
      const gr = g.createRadialGradient(x, y, 0, x, y, o.r); gr.addColorStop(0, `hsla(${o.hue},85%,62%,.32)`); gr.addColorStop(.6, `hsla(${o.hue + 30},85%,55%,.14)`); gr.addColorStop(1, 'hsla(0,0%,0%,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, o.r, 0, 7); g.fill();
    } else if (o.type === 'moon') {
      g.fillStyle = '#d9d6ea'; g.beginPath(); g.arc(x, y, o.r, 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#bdb8d4'; for (const [cx, cy, cr] of [[-.3, -.2, .22], [.3, .25, .16], [.15, -.35, .1]]) { g.beginPath(); g.arc(x + cx * o.r, y + cy * o.r, cr * o.r, 0, 7); g.fill(); }
    } else if (o.type === 'sat') {
      const s = o.s; g.translate(x, y); g.rotate(o.rot + Math.sin(clock * .5) * .2);
      g.fillStyle = '#3a86ff'; for (const m of [-1, 1]) { g.fillRect(m > 0 ? s * .22 : -s * .72, -s * .14, s * .5, s * .28); g.strokeRect(m > 0 ? s * .22 : -s * .72, -s * .14, s * .5, s * .28); }
      g.strokeStyle = '#ffffff66'; g.lineWidth = 1; for (const xx of [-.55, -.38, .38, .55]) { g.beginPath(); g.moveTo(xx * s, -s * .14); g.lineTo(xx * s, s * .14); g.stroke(); }
      g.strokeStyle = '#14122b'; g.lineWidth = 2.5; g.fillStyle = '#e4d9a8'; g.fillRect(-s * .2, -s * .2, s * .4, s * .4); g.strokeRect(-s * .2, -s * .2, s * .4, s * .4);
      g.beginPath(); g.moveTo(0, -s * .2); g.lineTo(0, -s * .42); g.stroke();
      g.fillStyle = Math.sin(clock * 5) > 0 ? '#ff3b3b' : '#5a1010'; g.beginPath(); g.arc(0, -s * .45, s * .06, 0, 7); g.fill();
    } else if (o.type === 'rock') {
      g.translate(x, y); g.rotate(o.rot0 + clock * o.spin);
      g.fillStyle = o.c; g.beginPath();
      o.sh.forEach((q, i) => { const a = i / o.sh.length * Math.PI * 2; i ? g.lineTo(Math.cos(a) * o.r * q, Math.sin(a) * o.r * q) : g.moveTo(Math.cos(a) * o.r * q, Math.sin(a) * o.r * q); });
      g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#0000002e'; for (const [cx, cy, cr] of o.cr) { g.beginPath(); g.arc(cx * o.r, cy * o.r, cr * o.r, 0, 7); g.fill(); }
    } else if (o.type === 'hole') {
      const gr = g.createRadialGradient(x, y, 0, x, y, o.r * 1.6);
      gr.addColorStop(0, '#000'); gr.addColorStop(.42, '#000'); gr.addColorStop(.55, '#ff8a00'); gr.addColorStop(.7, '#8f5bffaa'); gr.addColorStop(1, '#8f5bff00');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, o.r * 1.6, 0, 7); g.fill();
      g.lineCap = 'round';
      for (let i = 0; i < 3; i++) { const a0 = clock * (1.6 - i * .35) + i * 2.1; g.strokeStyle = ['#ffd23f', '#ff8a00', '#c39bff'][i]; g.globalAlpha = .7; g.lineWidth = 3; g.beginPath(); g.arc(x, y, o.r * (1.15 + i * .28), a0, a0 + 1.9); g.stroke(); }
    } else if (o.type === 'portal') {
      g.globalAlpha = .9;
      for (let i = 0; i < 4; i++) { const r = o.r * (1 - i * .2); g.strokeStyle = `hsl(${o.hue + i * 25} 90% 65%)`; g.lineWidth = 4; g.beginPath(); g.ellipse(x, y, r, r * .85, clock * (2 + i) * (o.hue > 200 ? 1 : -1), 0, 5.2); g.stroke(); }
      const gr = g.createRadialGradient(x, y, 0, x, y, o.r * .6); gr.addColorStop(0, '#fff'); gr.addColorStop(1, `hsla(${o.hue},90%,65%,0)`); g.fillStyle = gr; g.beginPath(); g.arc(x, y, o.r * .6, 0, 7); g.fill();
    } else if (o.type === 'ufo') {
      const s = o.s; g.translate(x, y);
      g.fillStyle = '#7fe7ffcc'; g.beginPath(); g.arc(0, -s * .08, s * .28, Math.PI, 0); g.fill(); g.stroke();
      g.fillStyle = '#7ddf64'; g.beginPath(); g.arc(0, -s * .14, s * .13, 0, 7); g.fill(); g.lineWidth = 1.5; g.stroke();
      g.fillStyle = '#14122b'; g.beginPath(); g.arc(-s * .05, -s * .16, s * .03, 0, 7); g.arc(s * .05, -s * .16, s * .03, 0, 7); g.fill();
      g.lineWidth = 2.5; g.fillStyle = '#b8c0d0'; g.beginPath(); g.ellipse(0, 0, s * .55, s * .16, 0, 0, 7); g.fill(); g.stroke();
      for (let i = 0; i < 5; i++) { g.fillStyle = Math.sin(clock * 6 + i) > 0 ? ['#ff5d5d', '#ffd23f', '#1fb35a', '#3a86ff', '#ff4fa3'][i] : '#555'; g.beginPath(); g.arc((i - 2) * s * .2, s * .03, s * .045, 0, 7); g.fill(); }
    }
    g.restore();
  }
}
export function drawComets(g, comets) {
  for (const c of comets) {
    const tx = c.x - c.vx * .22, ty = c.y - c.vy * .22, gr = g.createLinearGradient(c.x, c.y, tx, ty);
    gr.addColorStop(0, '#ffffffee'); gr.addColorStop(1, '#7fd3ff00');
    g.strokeStyle = gr; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(tx, ty); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(c.x, c.y, 3.5, 0, 7); g.fill();
  }
}
