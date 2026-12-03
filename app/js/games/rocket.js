// Number Rocket: answer the planet's number to blast off. The quicker the answer, the faster the flight.
// From level 3, wrong answers drain the boost and the engine sputters; an empty boost means a slow limp.
import { ROCKET_ART } from '../core/art.js';
import { makeTrip, tripPos, drawScenery, drawComets } from './space.js';

const PC = ['#ff7a59', '#ffb703', '#2ec4b6', '#3a86ff', '#8f5bff', '#ff4fa3', '#52c27a', '#e76f51', '#4cc9f0'];
const RC = [['#ef3b3b', 'Red'], ['#3a86ff', 'Blue'], ['#1fb35a', 'Green'], ['#ff4fa3', 'Pink'], ['#ff8a00', 'Orange']];
const shade = (h, a) => { const n = parseInt(h.slice(1), 16), c = [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(a > 0 ? v + (255 - v) * a : v * (1 + a))); return `rgb(${c})`; };
const pickA = a => a[Math.floor(Math.random() * a.length)];

export default {
  id: 'rocket', title: 'Number Rocket', theme: 'rocket',
  tag: 'Answer the planet’s number to blast off. Quick answers mean warp speed!',
  art: () => ROCKET_ART,
  levels: [
    { name: 'First flight', desc: 'Numbers 1 to 5, a long-lasting boost', range: [1, 5], boost: 20, space: 1 },
    { name: 'Star hopper', desc: 'Numbers 0 to 9. Loop-the-loops and asteroids to weave through', range: [0, 9], boost: 12, space: 2 },
    { name: 'Careful pilot', desc: 'Numbers 0 to 9. Black holes and friendly UFOs, and wrong answers make the engine sputter', range: [0, 9], boost: 12, penalty: true, space: 3 },
    { name: 'Teen galaxy', desc: 'Numbers 10 to 20. Glowing nebulas and meteor showers; wrong answers sputter', range: [10, 20], boost: 15, penalty: true, space: 4 },
    { name: 'Space ace', desc: 'Numbers 0 to 20, a quick boost, wormholes, and wrong answers sputter', range: [0, 20], boost: 8, penalty: true, space: 5 },
  ],
  options: [
    { key: 'color', type: 'swatch', label: 'Rocket colour', choices: RC.map(([c, n], i) => [i, n, c]) },
    { key: 'speed', type: 'seg', label: 'How long the boost lasts', choices: [[-1, 'Longer'], [0, 'Normal for the level'], [1, 'Shorter']] },
  ],
  defaults: { color: 0, speed: 0 },

  create(ctx) {
    const lvl = ctx.level, opts = ctx.opts;
    const root = document.createElement('div'); root.className = 'rk';
    root.innerHTML = `<canvas></canvas><div class="boost" aria-hidden="true">Boost<div class="bar"><i></i></div></div><div class="pop"></div>`;
    ctx.stage.append(root);
    const cv = root.querySelector('canvas'), g = cv.getContext('2d'), bf = root.querySelector('.bar i'), pop = root.querySelector('.pop');
    const T = lvl.boost * ([1.5, 1, .7][(opts.speed | 0) + 1] || 1), col = (RC[opts.color] || RC[0])[0];
    const showDigit = opts.prompt !== 'hear', sayOnLand = opts.prompt !== 'see';
    let W = 600, H = 400;
    const fit = () => { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); W = r.width || 600; H = r.height || 400; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); };
    const ro = new ResizeObserver(fit); ro.observe(cv); fit();
    const STARS = [.08, .22, .5].map(k => Array.from({ length: k < .3 ? 70 : 30 }, () => ({ x: Math.random(), y: Math.random(), s: Math.random() * 1.4 + .6 + k * 1.5, k })));

    let planets = [], idx = 0, st = 'land', t = 0, loss = 0, lt = 0, ft = 0, dur = 3, boost = 1, used = 1, limp = false;
    let trip = null, scen = [], comets = [], clock = 0, labelShown = false;
    let cam = 0, lastCam = 0, vel = 0, parts = [], pops = 0, shake = 0, visited = 0, warps = 0, answered = false, repeatT = 5;

    function planet(i) {
      while (planets.length <= i) {
        const j = planets.length, prev = planets[j - 1];
        planets.push({ n: ctx.pick(prev ? [prev.n] : []), font: 'Fredoka', c: PC[(j * 4 + Math.floor(Math.random() * 3)) % PC.length], ty: pickA(['ring', 'crater', 'stripe', 'crater', 'ring']), yf: Math.random(), rf: .88 + Math.random() * .24, cr: Array.from({ length: 3 }, () => [Math.random() * 1.2 - .6, Math.random() * 1.2 - .6, .12 + Math.random() * .14]) });
      }
      return planets[i];
    }
    const D = () => Math.max(W * .78, 300), R0 = () => Math.min(H * .19, W * .16), RS = () => Math.min(H * .2, R0() * 1.15);
    const geo = i => { const p = planet(i), r = R0() * p.rf, x = i * D(), y = H * (.6 + .13 * p.yf); return { p, r, x, y, top: y - r }; };
    const hud = () => ctx.hud([['Planets', visited, '#3a86ff'], ['Warp jumps', warps, '#e6b800']]);
    const setBoost = b => { bf.style.width = Math.max(4, b * 100) + '%'; bf.style.background = `hsl(${Math.round(b * 125)} 80% 48%)`; };
    const popText = w => { pop.textContent = w; pop.classList.remove('on'); void pop.offsetWidth; pop.classList.add('on'); };

    function drawSpeaker(x, y, s) {
      g.save(); g.translate(x - s * .5, y - s * .5); g.scale(s / 24, s / 24);
      g.fillStyle = '#fff'; g.strokeStyle = '#14122b'; g.lineWidth = 1.6; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(4, 9); g.lineTo(8, 9); g.lineTo(13, 5); g.lineTo(13, 19); g.lineTo(8, 15); g.lineTo(4, 15); g.closePath(); g.stroke(); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 2.2; g.lineCap = 'round';
      g.beginPath(); g.arc(13, 12, 4.5, -.9, .9); g.stroke(); g.beginPath(); g.arc(13, 12, 8, -.9, .9); g.stroke();
      g.restore();
    }
    function drawPlanet(o, sx, label, sc) {
      const { p, r, y } = o;
      const ring = front => { g.save(); g.translate(sx, y); g.rotate(-.25); g.strokeStyle = shade(p.c, .45); g.lineWidth = r * .13; g.beginPath(); g.ellipse(0, 0, r * 1.6, r * .36, 0, front ? 0 : Math.PI, front ? Math.PI : 2 * Math.PI); g.stroke(); g.restore(); };
      if (p.ty === 'ring') ring(false);
      const gr = g.createRadialGradient(sx - r * .4, y - r * .4, r * .1, sx, y, r);
      gr.addColorStop(0, shade(p.c, .35)); gr.addColorStop(.6, p.c); gr.addColorStop(1, shade(p.c, -.35));
      g.beginPath(); g.arc(sx, y, r, 0, 7); g.fillStyle = gr; g.fill();
      g.save(); g.clip();
      if (p.ty === 'stripe') { g.fillStyle = shade(p.c, -.18); for (let k = -3; k < 4; k += 2) g.fillRect(sx - r, y + k * r * .26, r * 2, r * .2); }
      if (p.ty === 'crater') { g.fillStyle = shade(p.c, -.22); for (const [cx, cy, cr] of p.cr) { g.beginPath(); g.arc(sx + cx * r, y + cy * r, cr * r, 0, 7); g.fill(); } }
      g.restore();
      g.lineWidth = 3; g.strokeStyle = '#14122b'; g.beginPath(); g.arc(sx, y, r, 0, 7); g.stroke();
      if (p.ty === 'ring') ring(true);
      if (label === 'speaker') { drawSpeaker(sx, y + r * .12, r * .9 * sc); return; }
      const s = String(label), fs = r * (s.length > 1 ? .78 : .95) * sc;
      g.save(); g.translate(sx, y + r * .14);
      g.font = `400 ${fs}px "${label === '?' ? 'Fredoka' : p.font}", Fredoka, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineJoin = 'round'; g.lineWidth = Math.max(4, r * .09); g.strokeStyle = '#14122b'; g.strokeText(s, 0, 0); g.fillStyle = '#fff'; g.fillText(s, 0, 0);
      g.restore();
    }
    function drawRocket(x, y, ang, s, thr) {
      const w = s * .38;
      g.save(); g.translate(x, y); g.rotate(ang + Math.PI / 2);
      if (thr > 0) {
        const fl = s * (.25 + thr * .55) * (.85 + Math.random() * .3);
        g.beginPath(); g.moveTo(-w * .36, s * .36); g.quadraticCurveTo(0, s * .36 + fl * 1.1, w * .36, s * .36); g.fillStyle = '#ff8a00'; g.fill();
        g.beginPath(); g.moveTo(-w * .2, s * .36); g.quadraticCurveTo(0, s * .36 + fl * .65, w * .2, s * .36); g.fillStyle = '#ffe14d'; g.fill();
      }
      g.lineWidth = 3; g.strokeStyle = '#14122b'; g.fillStyle = col;
      for (const m of [-1, 1]) { g.beginPath(); g.moveTo(m * w * .48, s * .08); g.lineTo(m * w, s * .42); g.lineTo(m * w * .48, s * .36); g.closePath(); g.fill(); g.stroke(); }
      const body = new Path2D();
      body.moveTo(0, -s / 2); body.quadraticCurveTo(w * .66, -s * .26, w / 2, s * .1); body.lineTo(w * .44, s * .38); body.lineTo(-w * .44, s * .38); body.lineTo(-w / 2, s * .1); body.quadraticCurveTo(-w * .66, -s * .26, 0, -s / 2);
      g.fillStyle = '#f4f6fb'; g.fill(body);
      g.save(); g.clip(body); g.fillStyle = col; g.fillRect(-w, -s / 2, w * 2, s * .22); g.fillRect(-w, s * .27, w * 2, s * .12); g.fillStyle = '#0001'; g.fillRect(w * .12, -s / 2, w, s); g.restore();
      g.stroke(body);
      g.beginPath(); g.arc(0, -s * .07, w * .24, 0, 7); g.fillStyle = '#7fd3ff'; g.fill(); g.stroke();
      g.beginPath(); g.arc(-w * .07, -s * .1, w * .07, 0, 7); g.fillStyle = '#fff'; g.fill();
      g.restore();
    }
    function rocketPos() {
      const a = geo(idx), s = RS();
      let x = a.x, y = a.top - s * .42, ang = -Math.PI / 2, thr = 0, sc = 1;
      if (st === 'land' && shake > 0) { x += (Math.random() - .5) * 8; ang += (Math.random() - .5) * .25; thr = .15; }
      if (st === 'launch') { const k = Math.min(1, lt / .4); y -= k * s * .25; x += (Math.random() - .5) * 4 * (1 - k * .5); thr = .4 + k * .4; }
      if (st === 'fly') {
        const e = ft < .5 ? 2 * ft * ft : 1 - 2 * (1 - ft) ** 2, p = tripPos(trip, e);
        x = p.x; y = p.y; sc = p.scale;
        const hd = p.hd, k = Math.max(0, Math.min(1, (ft - .82) / .16)), kk = k * k * (3 - 2 * k);
        let dif = -Math.PI / 2 - hd; if (dif < -Math.PI * 1.5) dif += Math.PI * 2;
        ang = hd + dif * kk;
        if (limp) { y += Math.sin(ft * 40) * s * .05; ang += Math.sin(ft * 33) * .12; }
        thr = ft > .92 ? .35 : limp ? .15 + Math.random() * .2 : .6 + used * .4;
      }
      return { x, y, ang, thr, s, sc };
    }
    function draw() {
      const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#090a2a'); bg.addColorStop(1, '#1d1452'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      for (const [px, py, rr, c] of [[.2, .3, .5, '#ff4fa322'], [.75, .7, .45, '#3a86ff22']]) {
        const sx = ((px * W * 2 - cam * .04) % (W * 2) + W * 2) % (W * 2) - W * .4, n = g.createRadialGradient(sx, py * H, 0, sx, py * H, rr * H);
        n.addColorStop(0, c); n.addColorStop(1, '#0000'); g.fillStyle = n; g.fillRect(0, 0, W, H);
      }
      const span = W + 60, streak = Math.min(160, Math.abs(vel) * .045);
      for (const L of STARS) for (const s of L) {
        const sx = ((s.x * span - cam * s.k) % span + span) % span - 30, sy = s.y * H, len = streak * s.k * 2;
        g.globalAlpha = .55 + s.k * .8;
        if (len > 2) { g.strokeStyle = '#fff'; g.lineWidth = s.s; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + len * Math.sign(vel || 1), sy); g.stroke(); }
        else { g.fillStyle = '#fff'; g.fillRect(sx, sy, s.s, s.s); }
      }
      g.globalAlpha = 1;
      drawComets(g, comets);
      drawScenery(g, scen, cam, clock, 'back');
      const i0 = Math.max(0, Math.floor((cam - W) / D())), i1 = Math.ceil((cam + W * 2) / D());
      for (let i = i0; i <= i1; i++) {
        const o = geo(i);
        let label = '?';
        if (i < idx) label = o.p.n;
        else if (i === idx && st !== 'land') label = o.p.n;
        else if (i === idx) label = answered || showDigit ? o.p.n : 'speaker';
        drawPlanet(o, o.x - cam, label, i === idx && st === 'land' ? 1 + .3 * Math.max(0, 1 - pops / .3) : 1);
      }
      drawScenery(g, scen, cam, clock, 'front');
      for (const p of parts) { g.globalAlpha = Math.max(0, p.l / p.L) * .8; g.fillStyle = p.c; g.beginPath(); g.arc(p.x - cam, p.y, p.r * (1.6 - p.l / p.L), 0, 7); g.fill(); }
      g.globalAlpha = 1;
      const r = rocketPos(); if (r.sc > .02) drawRocket(r.x - cam, r.y, r.ang, r.s * r.sc, r.thr);
    }
    const puff = (r, n, c, spread = 1) => { for (let j = 0; j < n; j++) parts.push({ x: r.x + (Math.random() - .5) * r.s * .6 * spread, y: r.y + r.s * .45, r: r.s * .12, l: .8, L: .8, c, vx: (Math.random() - .5) * 80 * spread, vy: -10 - Math.random() * 20 }); };
    function landed() {
      for (const o of scen) if (o.follow) { o.follow = false; o.vx = 260; o.vy = -180; }
      idx++; st = 'land'; t = 0; loss = 0; pops = 0; answered = false; repeatT = 5; limp = false;
      planet(idx).font = ctx.font();
      visited++; hud(); ctx.sfx.land(); puff(rocketPos(), 10, '#d8d2ff', 1.6);
      if (sayOnLand) ctx.say(planet(idx).n);
      if (visited % 10 === 0) ctx.party(`${visited} planets visited!`, ['hooray', visited, 'planets']);
      ctx.targetsChanged();
    }
    function launch() {
      used = boost; answered = true;
      limp = !!lvl.penalty && used < .12;
      dur = limp ? 6.5 : 4.6 - 3.5 * used; st = 'launch'; lt = 0;
      const a = geo(idx), b = geo(idx + 1), s = RS();
      trip = makeTrip({ x0: a.x, y0: a.top - s * .42 - s * .25, x3: b.x, y3: b.top - s * .42, W, H, s, k: lvl.space || 1, limp, planets: [a, b] });
      dur *= Math.min(1.7, Math.max(1, trip.total / trip.base));
      scen = scen.filter(o => o.x + (o.r || 80) * 3 > cam - 60).concat(trip.scen); labelShown = false;
      if (used > .75) { warps++; hud(); }
      popText(limp ? 'Limping along…' : used > .75 ? 'Warp speed!' : used > .45 ? 'Zoom!' : used > .2 ? 'Whoosh!' : 'Puff, puff…');
      limp ? ctx.sfx.sputter() : ctx.sfx.go(dur + .4, used);
      ctx.say(planet(idx).n);
      ctx.targetsChanged();
    }
    cv.addEventListener('click', () => { if (st === 'land') ctx.say(planet(idx).n); });
    planet(0).font = ctx.font(); hud(); setBoost(1);
    if (sayOnLand) setTimeout(() => ctx.say(planet(0).n), 400);

    return {
      twoDigit: lvl.range[1] >= 10,
      targets: () => st === 'land' ? [planet(idx).n] : [],
      answer() { if (st !== 'land') return; ctx.record(planet(idx).n, true, t * 1000); launch(); },
      wrong() {
        if (st !== 'land') return;
        ctx.record(planet(idx).n, false);
        if (lvl.penalty) { loss += .34; shake = .5; popText('Sputter!'); ctx.sfx.sputter(); puff(rocketPos(), 8, '#8b8fa8'); }
        else ctx.sfx.no();
      },
      frame(dt, paused) {
        if (!paused) {
          const r = rocketPos();
          if (st === 'land') {
            t += dt; pops += dt; shake = Math.max(0, shake - dt);
            boost = Math.max(0, 1 - t / T - loss); setBoost(boost);
            if (!showDigit && !answered) { repeatT -= dt; if (repeatT <= 0) { ctx.say(planet(idx).n); repeatT = 5; } }
          } else if (st === 'launch') {
            lt += dt; puff(r, 2, '#c9cbe0');
            if (lt >= .4) { st = 'fly'; ft = 0; }
          } else if (st === 'fly') {
            ft += dt / dur;
            if (!labelShown && trip.label && ft > .2) { labelShown = true; popText(trip.label); }
            if (Math.random() < trip.cometRate * dt) comets.push({ x: W * (.3 + Math.random() * .8), y: -20, vx: -250 - Math.random() * 200, vy: 150 + Math.random() * 120 });
            const back = r.ang + Math.PI;
            if (r.sc > .3) parts.push({ x: r.x + Math.cos(back) * r.s * .45, y: r.y + Math.sin(back) * r.s * .45, r: r.s * .09, l: .5, L: .5, c: limp ? '#8b8fa8' : pickA(['#ff8a00', '#ffd23f', '#ff5d5d']), vx: 0, vy: 0 });
            if (limp && Math.random() < .04) ctx.sfx.sputter();
            if (ft >= 1) landed();
          }
          clock += dt;
          for (const o of scen) { if (o.follow) { o.x = r.x + o.ox + Math.sin(clock * 2) * 10; o.y = r.y + o.oy + Math.sin(clock * 3) * 8; } else if (o.vx) { o.x += o.vx * dt; o.y += o.vy * dt; } }
          comets = comets.filter(c => { c.x += c.vx * dt; c.y += c.vy * dt; return c.y < H + 40 && c.x > -60; });
          parts = parts.filter(p => { p.l -= dt; p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt; return p.l > 0; });
          const rr = rocketPos(); cam = rr.x - W * .3; vel = (cam - lastCam) / Math.max(dt, .001); lastCam = cam;
        } else vel = 0;
        draw();
      },
      destroy() { ro.disconnect(); root.remove(); },
    };
  },
};
