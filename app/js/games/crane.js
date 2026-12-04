// Cargo Crane: count the crates on the dock and answer with one number. The crane lifts one notch
// per count (each notch lights one crate), then swings toward the ship.
//   too few  -> the load is too low, bumps into the ship's side and comes back down
//   too many -> the load goes too high and the crates tumble down (back onto the dock, or into the sea)
// The last two levels swap the crane for a catapult: too few lands short, too many flies past the ship.
// Every three loads the ship sounds its horn and sails off, and another one comes in.
import { COUNT_OPTS, COUNT_DEFAULTS, countsAlong, ease, lerp, clamp, pickA, timeline, arrange, fit, counter, drawBadge, rrect, canvas } from './count.js';

const LOADS_PER_SHIP = 3;
const CRATE_COLS = ['#c8843d', '#d9a05b', '#b5652b', '#3a86ff', '#1fb35a', '#ff5d5d', '#8f5bff', '#ff9f1c'];
const SHIPS = [['#d62828', '#1d3557'], ['#2a9d8f', '#264653'], ['#f4a261', '#3d405b'], ['#8f5bff', '#22223b'], ['#3a86ff', '#14213d']];

export const CRANE_ART = `<svg viewBox="0 0 160 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<rect width="160" height="110" fill="#8fd3ff"/><rect y="80" width="160" height="30" fill="#2f86c9"/>
<rect x="0" y="70" width="70" height="12" fill="#9b6a3c" stroke="#1f2a37" stroke-width="2"/>
<rect x="56" y="12" width="8" height="58" fill="#ffc83d" stroke="#1f2a37" stroke-width="2"/><rect x="8" y="10" width="140" height="6" fill="#ffc83d" stroke="#1f2a37" stroke-width="2"/>
<path d="M30 16V40M36 16V40" stroke="#1f2a37" stroke-width="1.5"/><rect x="20" y="40" width="26" height="22" rx="2" fill="none" stroke="#1f2a37" stroke-width="1.5" stroke-dasharray="3 2"/>
<g stroke="#1f2a37" stroke-width="1.5"><rect x="22" y="50" width="10" height="10" fill="#d9a05b"/><rect x="34" y="50" width="10" height="10" fill="#3a86ff"/><rect x="28" y="41" width="10" height="9" fill="#ff5d5d"/></g>
<path d="M86 60H156L148 92H94Z" fill="#d62828" stroke="#1f2a37" stroke-width="2"/><rect x="132" y="40" width="16" height="20" fill="#fff" stroke="#1f2a37" stroke-width="2"/><rect x="136" y="30" width="7" height="10" fill="#1d3557" stroke="#1f2a37" stroke-width="2"/>
<g stroke="#1f2a37" stroke-width="1.5"><rect x="100" y="51" width="9" height="9" fill="#d9a05b"/><rect x="110" y="51" width="9" height="9" fill="#1fb35a"/></g></svg>`;

export default {
  id: 'crane', title: 'Cargo Crane', theme: 'crane',
  tag: 'Count the crates, then say how many. The right number lifts them just high enough to reach the ship!',
  art: () => CRANE_ART,
  common: ['voice', 'hint'],
  levels: [
    { name: 'Little crates', desc: 'Count 1 to 5 crates in a row. Ellie counts along', range: [1, 5], style: ['row'], countAlong: true, high: 'dock' },
    { name: 'Crate pile', desc: '1 to 5 crates in piles and dice patterns. Too high, and they splash into the sea', range: [1, 5], style: ['scatter', 'dice'], countAlong: true, high: 'sea' },
    { name: 'Big ship', desc: 'Count up to 10 crates', range: [1, 10], style: ['rows', 'dice', 'scatter'], high: 'sea' },
    { name: 'Catapult', desc: 'Up to 10 crates, flung by catapult. Too few lands short, too many flies right past the ship', range: [1, 10], style: ['dice', 'rows', 'scatter'], fling: true },
    { name: 'Catapult captain', desc: '6 to 20 crates in stacks of five, by catapult, with seagulls to startle', range: [6, 20], style: ['stacks'], fling: true, gulls: true, tall: true },
  ],
  options: COUNT_OPTS,
  defaults: COUNT_DEFAULTS,

  create(ctx) {
    const lvl = ctx.level, opts = ctx.opts, fling = !!lvl.fling, along = countsAlong(opts, lvl);
    const root = document.createElement('div'); root.className = 'cg';
    ctx.stage.append(root);
    const tl = timeline(), marks = counter(ctx);
    const { g, view, stop } = canvas(root, tap);

    let N = 0, cells = [], cols = [], font = 'Fredoka', crates = [], misses = 0, round = 0, helped = false;
    let phase = 'enter', pt = 0, notch = 0, answer = 0, rise = 0, riseFrom = 0, riseTo = 0, trolley = null, swing = 0, swingT = 0, armK = 0;
    let shipNo = 0, loads = 0, cargo = 0, shipX = 0, shipsSent = 0, total = 0, clock = 0, splashes = [], gull = null, pop = 0;
    const lit = new Set();

    // ---------------- geometry (recomputed from the canvas size) ----------------
    const G = () => {
      const { W, H } = view, seaY = H * .8, dockY = H * .75, dockR = W * (fling ? .42 : .45);
      const area = fling ? (lvl.tall ? { x: W * .03, y: H * .2, w: W * .26, h: H * .53 } : { x: W * .03, y: H * .53, w: W * .24, h: H * .2 }) : { x: W * .04, y: H * .51, w: W * .3, h: H * .23 };
      const deckY = fling ? H * .6 : H * .5, x0 = (fling ? W * .58 : W * .56) + shipX, x1 = (fling ? W * .84 : W * .97) + shipX;
      return { W, H, seaY, dockY, dockR, area, deckY, railTop: deckY - H * .035, x0, x1, holdX: fling ? (x0 + x1) / 2 - (x1 - x0) * .08 : x0 + (x1 - x0) * .38, jibY: H * .07, mastX: W * .42, pivX: W * .37, pivY: dockY - H * .16, arm: H * .17 };
    };
    const layout = () => { const k = G(); return fit(cells.length ? cells : [{ x: 0, y: 0 }], k.area, Math.min(k.H * (lvl.tall ? .1 : .13), k.W * .075)); };
    const homeOf = i => layout().pts[i];
    const groupBox = () => { const L = layout(), xs = L.pts.map(p => p.x), ys = L.pts.map(p => p.y), h = L.s / 2; return { x0: Math.min(...xs) - h, x1: Math.max(...xs) + h, y0: Math.min(...ys) - h, y1: Math.max(...ys) + h, s: L.s }; };
    // How far the load must rise for its bottom to clear the ship's rail.
    const needed = () => { const k = G(), b = groupBox(); return b.y1 - (k.railTop - k.H * .015); };
    const maxRise = () => { const k = G(), b = groupBox(); return b.y0 - (k.jibY + k.H * .06); };
    // One notch per count. Short answers always end clearly below the rail, long ones clearly above.
    const riseAt = c => {
      const k = G(), need = needed(), st = need / N;
      if (c === N) return need;
      if (c < N) return Math.min(need * c / N, need - Math.max(st, k.H * .09));
      return Math.min(maxRise(), need + (c - N) * Math.max(st, k.H * .06));
    };
    // The cup at the end of the catapult arm: winding pulls it back, firing throws it forward.
    const armAng = () => (phase === 'fly' ? -1.25 : -2.55 - .45 * Math.min(1, armK / Math.max(1, N, answer)));
    const cupPos = () => { const k = G(), a = armAng(); return { x: k.pivX + Math.cos(a) * k.arm, y: k.pivY + Math.sin(a) * k.arm }; };
    const flingSize = () => Math.min(layout().s * .92, G().H * .05);

    const hud = () => ctx.hud([['Ships', shipsSent, '#3a86ff'], ['Crates', total, '#c8843d']]);
    const pickStyle = () => pickA(lvl.style);

    // ---------------- rounds ----------------
    function newRound() {
      round++; N = ctx.pick(N ? [N] : []); misses = 0; helped = false;
      cells = arrange(N, pickStyle()); font = ctx.font();
      const base = pickA(CRATE_COLS);
      cols = cells.map(() => Math.random() < .55 ? base : pickA(CRATE_COLS));
      crates = cells.map(() => ({ mode: 'home', a: 1, segs: [] }));
      resetAttempt(); pop = 0; phase = 'idle'; pt = 0;
      if (round === 1 || loads === 0) tl.at(.3, () => ctx.say(['how_many']));
      ctx.targetsChanged();
    }
    function resetAttempt() {
      lit.clear(); marks.reset(); rise = 0; swing = 0; armK = 0;
      const k = G(); trolley = fling ? null : (groupBox().x0 + groupBox().x1) / 2;
      for (const c of crates) { c.mode = 'home'; c.a = 1; c.segs = []; }
      void k;
    }
    function startAttempt(n) {
      // a very big wrong answer acts out as a lot too many
      answer = Math.min(n, N + 5); notch = 0; phase = 'lift'; pt = 0; riseFrom = rise;
      marks.reset(); lit.clear();
      ctx.targetsChanged();
      nextNotch();
    }
    const stepDur = () => (along ? .72 : clamp(.62 - N * .015, .32, .55));
    function nextNotch() {
      if (notch >= answer) { tl.at(.25, afterLift); return; }
      notch++;
      if (notch <= N) lit.add(notch - 1);
      ctx.sfx.notch(Math.min(notch, 14));
      if (along) ctx.say(notch);
      riseFrom = fling ? armK : rise; riseTo = fling ? notch : riseAt(notch); pt = 0;
      tl.at(stepDur(), nextNotch);
    }
    function afterLift() {
      if (!along && answer === N) ctx.say(N);
      if (fling) { gather(); return; }
      if (answer > N && riseAt(answer) >= maxRise() - 1) { ctx.sfx.clunk(); swing = 1; swingT = 0; }
      phase = 'move'; pt = 0;
    }

    // ---------------- crane outcomes ----------------
    function hold(x) { return G().holdX - x; }
    function moved() { // trolley has reached the ship
      if (answer < N) { bump(); return; }
      if (answer === N) {
        phase = 'lower'; pt = 0; riseFrom = rise; riseTo = groupBox().y1 - (G().railTop + G().H * .01);
      } else {
        // too high: let go; the crates tumble
        ctx.say(['too_many']); ctx.record(N, false); misses++;
        phase = 'tumble';
        const k = G(), L = layout(), dx = trolley - (groupBox().x0 + groupBox().x1) / 2;
        crates.forEach((c, i) => {
          const p = L.pts[i], from = { x: p.x + dx, y: p.y - rise }, land = { x: clamp(from.x + (Math.random() - .5) * L.s, k.x0 + L.s, k.x1 - L.s), y: k.deckY - L.s / 2 };
          c.mode = 'free';
          const segs = [{ k: 'fall', from, to: land, dur: Math.sqrt(Math.max(4, land.y - from.y) / (k.H * 2.2)) + .05, delay: i * .03, sfx: i === 0 ? 'thud' : null }];
          if (lvl.high === 'dock') segs.push({ k: 'arc', from: land, to: { x: p.x, y: p.y }, h: k.H * .28, dur: 1 + Math.random() * .2, sfx: i === 0 ? 'thud' : null });
          else {
            const wet = { x: lerp(k.dockR + L.s * .4, k.x0 - L.s * .4, Math.random()), y: k.seaY + L.s * .1 };
            segs.push({ k: 'arc', from: land, to: wet, h: k.H * .2, dur: .9 + Math.random() * .2, splash: true }, { k: 'bob', at: wet, dur: 1.1 }, { k: 'fade', dur: .35 }, { k: 'home', i });
          }
          c.segs = segs;
        });
        tl.at(lvl.high === 'dock' ? 2.1 : 3.2, retry);
        trolleyHome();
      }
    }
    function bump() { // too low: the load hits the side of the ship
      ctx.sfx.thud(); ctx.say(['not_enough']); ctx.record(N, false); misses++;
      phase = 'bump'; pt = 0; swing = 1; swingT = 0;
      tl.at(.9, () => { phase = 'back'; pt = 0; riseFrom = trolley; });
    }
    function trolleyHome() { phase = phase === 'tumble' ? 'tumble' : 'back'; pt = 0; riseFrom = trolley; }
    function retry() {
      resetAttempt(); phase = 'idle'; pt = 0; ctx.targetsChanged();
      if (misses >= 2 && opts.helpAfter && !helped) helpCount();
    }
    function helpCount() {
      helped = true; ctx.say(['count_together']);
      for (let i = 0; i < N; i++) tl.at(1.6 + i * .8, () => { if (phase === 'idle' && !marks.marks.has(i)) marks.tap(i); });
    }
    function loaded() {
      cargo += N; total += N; loads++; hud(); ctx.sfx.yay();
      if (!helped) ctx.record(N, true);
      crates.forEach(c => { c.mode = 'free'; c.segs = [{ k: 'fade', dur: .4 }]; });
      tl.at(.6, () => {
        if (loads >= LOADS_PER_SHIP) { phase = 'sail'; pt = 0; ctx.sfx.horn(); }
        else { phase = fling ? 'next' : 'return'; pt = 0; riseFrom = trolley; if (fling) tl.at(.4, newRound); }
      });
    }

    // ---------------- catapult ----------------
    function gather() {
      const k = G(), L = layout();
      phase = 'gather'; pt = 0;
      crates.forEach((c, i) => {
        const p = L.pts[i], slot = cupSlot(i);
        c.mode = 'free'; c.segs = [{ k: 'arc', from: { x: p.x, y: p.y }, to: slot, h: k.H * .08, dur: .5, delay: i * .015, shrink: true }, { k: 'wait' }];
      });
      tl.at(.8, launch);
    }
    function cupSlot(i) { // a compact pile in the catapult's cup
      const c = cupPos(), s = flingSize() * .75, per = Math.max(2, Math.ceil(Math.sqrt(N * 1.4))), r = Math.floor(i / per), q = i % per;
      return { x: c.x + (q - (per - 1) / 2) * s + (r % 2) * s * .3, y: c.y - s * .4 - r * s * .8 };
    }
    function launch() {
      const k = G(), span = k.x1 - k.x0;
      let land, where;
      if (answer === N) { land = k.holdX; where = 'ship'; }
      else if (answer < N) { land = k.x0 - k.W * (.04 + .22 * (N - answer) / N); where = land < k.dockR ? 'dock' : 'sea'; }
      else { land = Math.min(k.W * 1.08, k.x1 + k.W * (.04 + .2 * Math.min(1, 2 * (answer - N) / N))); where = 'sea'; }
      const cup = cupPos(), sz = flingSize();
      ctx.sfx.whoosh(); phase = 'fly';
      const y = where === 'ship' ? k.railTop - sz / 2 : where === 'dock' ? k.dockY - sz / 2 : k.seaY;
      const h = k.H * (.25 + .2 * Math.min(1.5, answer / N));
      crates.forEach((c, i) => {
        const from = cupSlot(i), to = { x: land + (from.x - cup.x) * .9, y: y + (from.y - cup.y) * (where === 'sea' ? 0 : .9) };
        c.segs = [{ k: 'arc', from, to, h, dur: 1.15, splash: where === 'sea' && i === 0, sfx: where !== 'sea' && i === 0 ? 'thud' : null }];
        if (where === 'sea') c.segs.push({ k: 'bob', at: to, dur: 1 }, { k: 'fade', dur: .35 }, { k: 'home', i });
        else if (where === 'dock') c.segs.push({ k: 'arc', from: to, to: homeOf(i), h: k.H * .1, dur: .7 });
        else c.segs.push({ k: 'wait' });
      });
      if (answer > N && lvl.gulls) gull = { x: k.x1 + k.W * .05, y: k.H * .45, t: 0 };
      tl.at(1.2, () => {
        if (where === 'ship') { loaded(); return; }
        ctx.say([answer < N ? 'not_enough' : 'too_many']); ctx.record(N, false); misses++;
        tl.at(where === 'dock' ? 1 : 2.4, retry);
      });
    }

    // ---------------- taps ----------------
    function tap(x, y) {
      if (phase !== 'idle' || !opts.tapCount) return;
      const L = layout();
      let best = -1, bd = Infinity;
      L.pts.forEach((p, i) => { const d = Math.max(Math.abs(p.x - x), Math.abs(p.y - y)); if (d < L.s * .6 && d < bd) { bd = d; best = i; } });
      marks.tap(best);
    }

    // ---------------- per-frame update ----------------
    function update(dt) {
      clock += dt; tl.tick(dt); pt += dt; pop = Math.min(1, pop + dt * 3);
      if (swing) { swingT += dt; if (swingT > 1.4) swing = 0; }
      const k = G();
      if (phase === 'enter') { shipX = k.W * .6 * (1 - ease(Math.min(1, pt / 2.2))); if (pt >= 2.2) { shipX = 0; newRound(); } }
      if (phase === 'lift') {
        const e = ease(Math.min(1, pt / .32));
        if (fling) armK = lerp(riseFrom, riseTo, e); else rise = lerp(riseFrom, riseTo, e);
      }
      if (phase === 'move') {
        const b = groupBox(), from = (b.x0 + b.x1) / 2, to = k.holdX, dur = 1.3;
        const x = lerp(from, to, ease(Math.min(1, pt / dur)));
        const right = x + (b.x1 - b.x0) / 2, bottom = b.y1 - rise, side = k.x0 - (k.x1 - k.x0) * .04;
        if (answer < N && right >= side - 2 && bottom > k.railTop) { trolley = side - 2 - (b.x1 - b.x0) / 2; bump(); }
        else { trolley = x; if (pt >= dur) moved(); }
      }
      if (phase === 'lower') {
        rise = lerp(riseFrom, riseTo, ease(Math.min(1, pt / .7)));
        if (pt >= .7) { phase = 'drop'; ctx.sfx.thud(); loaded(); }
      }
      if (phase === 'back' || phase === 'return' || phase === 'tumble') {
        const b = groupBox(), home = (b.x0 + b.x1) / 2, e = ease(Math.min(1, pt / 1.1));
        trolley = lerp(riseFrom, home, e);
        if (phase === 'back') { if (pt >= 1.1) { riseFrom = rise; phase = 'down'; pt = 0; } }
        else if (phase === 'return') { rise = lerp(rise, 0, Math.min(1, dt * 4)); if (pt >= 1.1) newRound(); }
        else rise = lerp(rise, 0, Math.min(1, dt * 3));
      }
      if (phase === 'down') { rise = lerp(riseFrom, 0, ease(Math.min(1, pt / .6))); if (pt >= .6) { ctx.sfx.thud(); retry(); } }
      if (phase === 'sail') {
        shipX = k.W * .8 * ease(Math.min(1, pt / 2.6));
        if (!fling && trolley != null) { const b = groupBox(); trolley = lerp(trolley, (b.x0 + b.x1) / 2, Math.min(1, dt * 2)); rise = lerp(rise, 0, Math.min(1, dt * 3)); }
        if (pt >= 2.6) {
          shipsSent++; hud(); loads = 0; cargo = 0; shipNo++; phase = 'enter'; pt = 0; shipX = k.W * .6;
          if (shipsSent % 3 === 0) ctx.party(`${shipsSent} ships loaded!`, ['hooray', shipsSent, 'ships_loaded']);
        }
      }
      for (const c of crates) if (c.mode === 'free') stepCrate(c, dt);
      splashes = splashes.filter(s => (s.t += dt) < .9);
      if (gull) { gull.t += dt; if (gull.t > 3) gull = null; }
    }
    function stepCrate(c, dt) {
      const s = c.segs[0]; if (!s) return;
      if (s.delay > 0) { s.delay -= dt; return; }
      s.t = (s.t || 0) + dt;
      const p = s.dur ? Math.min(1, s.t / s.dur) : 0;
      if (s.k === 'fall') { c.x = lerp(s.from.x, s.to.x, p); c.y = lerp(s.from.y, s.to.y, p * p); }
      else if (s.k === 'arc') { c.x = lerp(s.from.x, s.to.x, p); c.y = lerp(s.from.y, s.to.y, p) - 4 * s.h * p * (1 - p); c.rot = (c.rot || 0) + dt * 5; }
      else if (s.k === 'bob') { c.x = s.at.x; c.y = s.at.y + Math.sin(s.t * 6) * 3; }
      else if (s.k === 'fade') c.a = 1 - p;
      else if (s.k === 'home') { c.mode = 'home'; c.a = 0; c.fadeIn = 0; c.rot = 0; c.segs = []; return; }
      else if (s.k === 'wait') return;
      if (p >= 1) {
        if (s.splash) { splashes.push({ x: c.x, y: G().seaY, t: 0 }); ctx.sfx.splash(); }
        if (s.sfx) ctx.sfx[s.sfx]();
        c.segs.shift();
        if (!c.segs.length && s.k !== 'fade') { c.mode = 'free'; }
      }
    }

    // ---------------- drawing ----------------
    function draw() {
      const k = G(), { W, H } = k;
      const sky = g.createLinearGradient(0, 0, 0, k.seaY); sky.addColorStop(0, '#6cc4ff'); sky.addColorStop(1, '#d6f0ff');
      g.fillStyle = sky; g.fillRect(0, 0, W, H);
      g.fillStyle = '#ffe27a'; g.beginPath(); g.arc(W * .86, H * .12, H * .06, 0, 7); g.fill();
      for (const [cx, cy, r] of [[.2, .16, 1], [.62, .1, .8], [.95, .26, .7]]) cloud(((cx * W + clock * 12 * r) % (W + 200)) - 100, cy * H, H * .045 * r);
      // sea
      g.fillStyle = '#2f86c9'; g.fillRect(0, k.seaY, W, H - k.seaY);
      g.strokeStyle = '#ffffff55'; g.lineWidth = 2;
      for (let row = 0; row < 3; row++) { g.beginPath(); for (let x = 0; x <= W; x += 12) { const y = k.seaY + 6 + row * (H - k.seaY) / 3 + Math.sin(x / 30 + clock * 2 + row) * 3; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
      drawShip(k);
      // dock
      g.fillStyle = '#6b4423'; for (let x = W * .03; x < k.dockR; x += W * .07) g.fillRect(x, k.dockY, W * .018, H - k.dockY);
      const floor = Math.max(k.area.y, H * .51);
      g.fillStyle = '#b07a45'; g.fillRect(0, floor - H * .02, k.dockR, k.dockY - floor + H * .02);
      g.strokeStyle = '#8a5a2e'; g.lineWidth = 1.5;
      for (let y = floor; y < k.dockY; y += H * .035) { g.beginPath(); g.moveTo(0, y); g.lineTo(k.dockR, y); g.stroke(); }
      g.fillStyle = '#8a5a2e'; g.fillRect(0, k.dockY, k.dockR, H * .025);
      g.strokeStyle = '#1f2a37'; g.lineWidth = 3; g.strokeRect(-2, floor - H * .02, k.dockR + 2, k.dockY - floor + H * .045);
      if (fling) drawCatapult(k); else drawCrane(k);
      drawCrates(k);
      for (const s of splashes) splash(s.x, s.y, s.t);
      if (notch && ['lift', 'move', 'gather', 'bump', 'lower'].includes(phase)) {
        const b = groupBox(), over = notch > N;
        const bx = fling ? k.pivX + k.H * .02 : (trolley ?? (b.x0 + b.x1) / 2) + swingOff() + (b.x1 - b.x0) / 2 + b.s * .7;
        const by = fling ? k.pivY - k.H * .2 : b.y0 - rise - b.s * .2;
        drawBadge(g, bx, by, Math.max(16, k.H * .05), notch, font, over ? '#ef4b4b' : '#ff9f1c');
      }
      if (gull) drawGull(k);
    }
    function cloud(x, y, r) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.arc(x + r, y - r * .4, r * 1.1, 0, 7); g.arc(x + r * 2.1, y, r * .9, 0, 7); g.fill(); }
    function splash(x, y, t) {
      g.save(); g.globalAlpha = 1 - t / .9; g.fillStyle = '#e8f6ff';
      for (let j = 0; j < 7; j++) { const a = Math.PI * (j + .5) / 7, r = 6 + t * 50; g.beginPath(); g.arc(x - Math.cos(a) * r, y - Math.sin(a) * r * 1.4 + t * t * 60, 4, 0, 7); g.fill(); }
      g.restore();
    }
    function drawShip(k) {
      const [hull, top] = SHIPS[shipNo % SHIPS.length], { x0, x1, deckY, H, W } = k, bot = k.seaY + H * .06, bob = Math.sin(clock * 1.6) * 2;
      if (x0 > W + 10) return;
      g.save(); g.translate(0, bob);
      g.lineWidth = 3; g.strokeStyle = '#1f2a37'; g.lineJoin = 'round';
      // cabin + funnel at the back
      const cx = x1 - (x1 - x0) * .14, cw = (x1 - x0) * .13;
      g.fillStyle = '#fff'; g.fillRect(cx - cw / 2, deckY - H * .14, cw, H * .14); g.strokeRect(cx - cw / 2, deckY - H * .14, cw, H * .14);
      g.fillStyle = top; g.fillRect(cx - cw * .2, deckY - H * .22, cw * .35, H * .08); g.strokeRect(cx - cw * .2, deckY - H * .22, cw * .35, H * .08);
      g.fillStyle = '#7fd3ff'; for (let j = 0; j < 2; j++) g.fillRect(cx - cw * .35 + j * cw * .4, deckY - H * .11, cw * .25, H * .04);
      // cargo already loaded, stacked on deck
      const s = Math.min(H * .045, (x1 - x0) * .055), left = x0 + (x1 - x0) * .08, room = cx - cw / 2 - left - s * .2, per = Math.max(1, Math.floor(room / (s * 1.02)));
      for (let i = 0; i < cargo; i++) { const r = Math.floor(i / per), q = i % per; crateShape(left + q * s * 1.02 + s / 2 + (r % 2) * s * .3, deckY - H * .035 - s / 2 - r * s, s, CRATE_COLS[(i * 3 + shipNo) % CRATE_COLS.length], 1); }
      // hull
      g.beginPath(); g.moveTo(x0 - (x1 - x0) * .04, k.railTop); g.lineTo(x1 + (x1 - x0) * .02, k.railTop); g.lineTo(x1 - (x1 - x0) * .05, bot); g.lineTo(x0 + (x1 - x0) * .06, bot); g.closePath();
      g.fillStyle = hull; g.fill(); g.stroke();
      g.fillStyle = top; g.fillRect(x0 - (x1 - x0) * .02, k.railTop, (x1 - x0) * 1.03, H * .045);
      g.fillStyle = '#fff'; for (let x = x0 + (x1 - x0) * .12; x < x1 - (x1 - x0) * .1; x += (x1 - x0) * .13) { g.beginPath(); g.arc(x, deckY + H * .06, H * .013, 0, 7); g.fill(); g.stroke(); }
      g.restore();
    }
    function drawCrane(k) {
      const { H, W, mastX, jibY, dockY } = k, mw = W * .022;
      g.lineWidth = 3; g.strokeStyle = '#1f2a37';
      g.fillStyle = '#ffc83d'; g.fillRect(mastX - mw / 2, jibY, mw, k.area.y - jibY); g.strokeRect(mastX - mw / 2, jibY, mw, k.area.y - jibY);
      g.lineWidth = 1.5; g.beginPath(); for (let y = jibY; y < k.area.y - mw; y += mw) { g.moveTo(mastX - mw / 2, y); g.lineTo(mastX + mw / 2, y + mw); g.moveTo(mastX + mw / 2, y); g.lineTo(mastX - mw / 2, y + mw); } g.stroke();
      g.lineWidth = 3; g.fillStyle = '#6b6f7a'; g.fillRect(mastX - mw * 1.6, k.area.y - H * .03, mw * 3.2, H * .03); g.strokeRect(mastX - mw * 1.6, k.area.y - H * .03, mw * 3.2, H * .03);
      const jx0 = W * .015, jx1 = W * .92, jh = H * .035;
      g.fillStyle = '#ffc83d'; g.fillRect(jx0, jibY - jh, jx1 - jx0, jh); g.strokeRect(jx0, jibY - jh, jx1 - jx0, jh);
      g.lineWidth = 1.5; g.beginPath(); for (let x = jx0; x < jx1 - jh; x += jh) { g.moveTo(x, jibY - jh); g.lineTo(x + jh, jibY); } g.stroke();
      g.lineWidth = 3; g.fillStyle = '#ffd86b'; g.fillRect(mastX - mw * 1.4, jibY, mw * 2.8, H * .06); g.strokeRect(mastX - mw * 1.4, jibY, mw * 2.8, H * .06);
      g.fillStyle = '#7fd3ff'; g.fillRect(mastX - mw, jibY + H * .012, mw * 2, H * .025);
      g.fillStyle = '#6b6f7a'; g.fillRect(jx0, jibY, W * .05, H * .05); g.strokeRect(jx0, jibY, W * .05, H * .05);
      // trolley, ropes and net
      if (!N) return;
      const b = groupBox(), sw = swingOff(), tx = trolley ?? (b.x0 + b.x1) / 2, top = b.y0 - rise - b.s * .25;
      g.fillStyle = '#3d405b'; g.fillRect(tx - W * .025, jibY - 2, W * .05, H * .025); g.strokeRect(tx - W * .025, jibY - 2, W * .05, H * .025);
      const attached = crates.some(c => c.mode === 'home');
      const hookY = attached ? top : Math.min(top, jibY + H * .25);
      g.strokeStyle = '#1f2a37'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(tx, jibY + H * .02); g.lineTo(tx + sw, hookY - H * .02); g.stroke();
      g.beginPath(); g.arc(tx + sw, hookY - H * .01, H * .013, 0, Math.PI); g.stroke();
      if (attached && (rise > 1 || phase === 'lift' || phase === 'move')) {
        const w = (b.x1 - b.x0) / 2 + b.s * .15, cx = tx + sw;
        g.strokeStyle = '#1f2a37aa'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(cx, hookY); g.lineTo(cx - w, b.y0 - rise + b.s * .2); g.moveTo(cx, hookY); g.lineTo(cx + w, b.y0 - rise + b.s * .2); g.stroke();
      }
    }
    function swingOff() { return swing ? Math.sin(swingT * 9) * 14 * Math.max(0, 1 - swingT / 1.4) : 0; }
    function drawCatapult(k) {
      const { H, pivX, pivY, dockY } = k, c = cupPos();
      g.lineWidth = 3; g.strokeStyle = '#1f2a37'; g.lineJoin = 'round';
      g.fillStyle = '#8a5a2e'; rrect(g, pivX - H * .16, dockY - H * .09, H * .3, H * .05, 6); g.fill(); g.stroke();
      for (const wx of [pivX - H * .11, pivX + H * .09]) { g.fillStyle = '#5c3b1e'; g.beginPath(); g.arc(wx, dockY - H * .035, H * .035, 0, 7); g.fill(); g.stroke(); }
      g.fillStyle = '#a06a35'; g.beginPath(); g.moveTo(pivX - H * .045, dockY - H * .09); g.lineTo(pivX, pivY); g.lineTo(pivX + H * .045, dockY - H * .09); g.closePath(); g.fill(); g.stroke();
      g.lineWidth = 7; g.beginPath(); g.moveTo(pivX, pivY); g.lineTo(c.x, c.y); g.stroke();
      g.strokeStyle = '#a06a35'; g.lineWidth = 3; g.beginPath(); g.moveTo(pivX, pivY); g.lineTo(c.x, c.y); g.stroke();
      g.strokeStyle = '#1f2a37'; g.fillStyle = '#5c3b1e'; g.beginPath(); g.ellipse(c.x, c.y, H * .045, H * .02, armAng() + Math.PI / 2, 0, Math.PI); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#6b6f7a'; g.beginPath(); g.arc(pivX, pivY, H * .014, 0, 7); g.fill(); g.stroke();
      // a click mark for every notch the arm is wound back
      if (phase === 'lift' || phase === 'gather') for (let j = 0; j < Math.ceil(armK - .01); j++) {
        g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(pivX - H * .14 + (j % 10) * H * .028, dockY - H * .065 - Math.floor(j / 10) * H * .02, H * .009, 0, 7); g.fill();
      }
    }
    function crateShape(x, y, s, col, a, glow) {
      g.save(); g.globalAlpha = a; g.lineWidth = Math.max(1.5, s * .06); g.strokeStyle = '#1f2a37';
      if (glow) { g.shadowColor = '#ffe14d'; g.shadowBlur = s * .5; }
      g.fillStyle = col; rrect(g, x - s / 2, y - s / 2, s, s, s * .1); g.fill(); g.shadowBlur = 0; g.stroke();
      g.strokeStyle = '#1f2a3766'; g.beginPath(); g.moveTo(x - s * .4, y - s * .4); g.lineTo(x + s * .4, y + s * .4); g.moveTo(x - s / 2, y - s * .15); g.lineTo(x + s / 2, y - s * .15); g.moveTo(x - s / 2, y + s * .15); g.lineTo(x + s / 2, y + s * .15); g.stroke();
      if (glow) { g.strokeStyle = '#ffe14d'; g.lineWidth = Math.max(2, s * .08); rrect(g, x - s / 2 - 2, y - s / 2 - 2, s + 4, s + 4, s * .12); g.stroke(); }
      g.restore();
    }
    function drawCrates(k) {
      const L = layout(), b = groupBox(), dx = (trolley ?? (b.x0 + b.x1) / 2) - (b.x0 + b.x1) / 2 + swingOff(), sc = phase === 'idle' ? .6 + .4 * ease(pop) : 1;
      const order = L.pts.map((p, i) => i).sort((a, c) => L.pts[a].y - L.pts[c].y);
      for (const i of order) {
        const c = crates[i]; if (!c) continue;
        let x, y, s = L.s * .92;
        if (c.mode === 'home') { const p = L.pts[i]; x = p.x + (fling ? 0 : dx); y = p.y - (fling ? 0 : rise); if (c.a < 1) c.a = Math.min(1, c.a + 1 / 20); s *= sc; }
        else {
          x = c.x; y = c.y; if (x == null) continue;
          if (fling) { const sg = c.segs[0]; s = sg && sg.shrink ? lerp(s, flingSize(), Math.min(1, (sg.t || 0) / sg.dur)) : flingSize(); }
        }
        g.save(); g.translate(x, y); if (c.mode === 'free' && c.rot) g.rotate(Math.sin(c.rot) * .4); crateShape(0, 0, s, cols[i], c.a, lit.has(i)); g.restore();
        const m = lit.has(i) ? i + 1 : marks.marks.get(i);
        if (m && c.a > .5 && (c.mode === 'home' || phase === 'tumble' || phase === 'gather')) drawBadge(g, x + s * .32, y - s * .34, Math.max(9, s * .24), m, font, lit.has(i) ? '#1fb35a' : '#3a86ff');
      }
    }
    function drawGull(k) {
      const t = gull.t, x = gull.x + t * k.W * .12, y = gull.y - t * k.H * .12, f = Math.sin(t * 18) * .6;
      g.strokeStyle = '#1f2a37'; g.lineWidth = 3; g.fillStyle = '#fff';
      g.beginPath(); g.ellipse(x, y, 12, 7, 0, 0, 7); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(x - 4, y - 3); g.lineTo(x - 22, y - 14 - f * 14); g.moveTo(x + 4, y - 3); g.lineTo(x + 22, y - 14 - f * 14); g.stroke();
      g.fillStyle = '#ff9f1c'; g.beginPath(); g.moveTo(x + 11, y - 2); g.lineTo(x + 20, y); g.lineTo(x + 11, y + 2); g.fill();
      if (t < 1.2) { g.font = '600 18px Fredoka'; g.fillStyle = '#1f2a37'; g.fillText('Squawk!', x - 30, y - 26); }
    }

    hud(); shipX = view.W * .6;
    return {
      twoDigit: lvl.range[1] >= 10,
      targets: () => (phase === 'idle' ? [N] : []),
      answer(n) { if (phase === 'idle') startAttempt(n); },
      wrong(n) { if (phase === 'idle' && n > 0) startAttempt(n); else ctx.sfx.no(); },
      frame(dt, paused) { if (!paused) update(dt); draw(); },
      destroy() { stop(); root.remove(); },
    };
  },
};
