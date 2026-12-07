// Bucket Brigade: count the buckets and answer with one number. Ellie sprays one bucket per count.
//   too few  -> some buckets stay empty, and whatever needed the water isn't helped
//   too many -> Ellie keeps spraying past the last bucket and it spills: a puddle for the duck,
//               a soaked cat, and on the campfire levels a flooded picnic
// Then the full buckets fly over and are tipped out where the water is needed: the garden blooms,
// the pig's trough fills, the campfire goes out.
import { COUNT_OPTS, COUNT_DEFAULTS, countsAlong, ease, lerp, clamp, pickA, timeline, arrange, fit, counter, drawBadge, rrect, canvas } from './count.js';
import { drawEllie } from '../core/art.js';

const BCOL = ['#3a86ff', '#ff5d5d', '#1fb35a', '#ffb703', '#8f5bff', '#ff4fa3', '#2ec4b6'];
const GOAL = {
  garden: { hud: 'Flowers', party: 'The garden is blooming!' },
  pig: { hud: 'Happy pigs', party: 'Happy pigs!' },
  fire: { hud: 'Fires out', party: 'Fire chief!' },
};

export const BUCKET_ART = `<svg viewBox="0 0 160 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<rect width="160" height="110" fill="#bfe9ff"/><rect y="74" width="160" height="36" fill="#7bc86c"/>
<g stroke="#1f2a37" stroke-width="2" stroke-linejoin="round">
<polygon points="34,16 54,16 44,52" fill="#8a9cc6"/><polygon points="34,16 26,24 40,30" fill="#b9c7e6"/><polygon points="54,16 62,24 48,30" fill="#b9c7e6"/>
<path d="M24 74h18l-3 20h-12z" fill="#3a86ff"/><path d="M56 74h18l-3 20h-12z" fill="#3a86ff"/><path d="M88 74h18l-3 20h-12z" fill="#3a86ff"/>
<path d="M25.5 80h15l-1.6 12h-11.8z" fill="#7fd3ff" stroke="none"/><path d="M57.5 80h15l-1.6 12h-11.8z" fill="#7fd3ff" stroke="none"/></g>
<g fill="#7fd3ff"><circle cx="44" cy="58" r="2.5"/><circle cx="43" cy="64" r="2.5"/><circle cx="45" cy="70" r="2.5"/></g>
<g stroke="#1f2a37" stroke-width="2"><path d="M128 74v-18" stroke="#2f7a2c"/><circle cx="128" cy="52" r="7" fill="#ff4fa3"/><circle cx="128" cy="52" r="2.5" fill="#ffd23f"/>
<path d="M144 74v-14" stroke="#2f7a2c"/><circle cx="144" cy="56" r="6" fill="#ffb703"/><circle cx="144" cy="56" r="2" fill="#fff"/></g></svg>`;

export default {
  id: 'buckets', title: 'Bucket Brigade', theme: 'buckets',
  tag: 'Count the buckets, then say how many. Ellie fills that many: too few leaves some empty, too many spills!',
  art: () => BUCKET_ART,
  common: ['voice', 'hint'],
  levels: [
    { name: 'Flower garden', desc: 'Count 1 to 5 buckets to water the flowers. Ellie counts along', range: [1, 5], style: ['row'], countAlong: true, goal: 'garden', spill: 'duck' },
    { name: 'Garden party', desc: '1 to 5 buckets, spaced out or in two rows. Watch out for the cat!', range: [1, 5], style: ['gaps', 'rows'], countAlong: true, goal: 'garden', spill: 'cat' },
    { name: 'Thirsty pig', desc: 'Up to 10 buckets for a thirsty pig', range: [1, 10], style: ['row', 'rows', 'gaps'], goal: 'pig', spill: 'cat' },
    { name: 'Campfire', desc: 'Up to 10 buckets to put out the campfire. Too many floods the picnic', range: [1, 10], style: ['rows', 'fives'], goal: 'fire', spill: 'picnic' },
    { name: 'Fire brigade', desc: '6 to 20 buckets in fives for a big fire', range: [6, 20], style: ['fives'], goal: 'fire', spill: 'picnic', big: true },
  ],
  options: COUNT_OPTS,
  defaults: COUNT_DEFAULTS,

  create(ctx) {
    const lvl = ctx.level, opts = ctx.opts, along = countsAlong(opts, lvl), goal = lvl.goal;
    const root = document.createElement('div'); root.className = 'bk';
    ctx.stage.append(root);
    const tl = timeline(), marks = counter(ctx);
    const { g, view, stop } = canvas(root, tap);

    let N = 0, cells = [], buckets = [], font = 'Fredoka', col = BCOL[0], misses = 0, helped = false, round = 0;
    let phase = 'idle', pt = 0, answer = 0, step = 0, spray = null, ell = null, clock = 0, pop = 0;
    let puddle = 0, spillHit = 0, mood = 0, moodT = 0, done = 0, total = 0, fireK = 1, steam = [], flyers = [], bloomed = 0, growT = 1;
    const sprayed = new Set();

    // ---------------- geometry ----------------
    const G = () => {
      const { W, H } = view;
      return { W, H, groundY: H * .5, area: { x: W * .04, y: H * .5, w: W * .62, h: H * .44 }, goalX: W * .85 };
    };
    const layout = () => { const k = G(); return fit(cells.length ? cells : [{ x: 0, y: 0 }], k.area, Math.min(k.H * .2, k.W * .095)); };
    // Where the spill lands: just past the last bucket of the front row.
    const spillAt = () => {
      const L = layout(), maxY = Math.max(...L.pts.map(p => p.y)), front = L.pts.filter(p => p.y > maxY - 1);
      return { x: Math.max(...front.map(p => p.x)) + L.s * 1.45, y: maxY + L.s * .35, s: L.s };
    };
    const hud = () => ctx.hud([['Buckets', total, '#3a86ff'], [GOAL[goal].hud, done, goal === 'fire' ? '#ef4b4b' : '#1fb35a']]);
    const ellieSize = () => Math.max(layout().s * 1.3, G().H * .14);
    const restPos = () => { const k = G(), L = layout(), top = Math.min(...L.pts.map(p => p.y)); return { x: Math.max(ellieSize() * .6, L.pts[0].x - L.s * 1.2), y: Math.max(ellieSize() * .6, top - L.s * .5 - ellieSize() * 1.1) }; };
    const overPos = i => { const L = layout(), p = L.pts[i]; return { x: p.x, y: p.y - L.s * .45 - ellieSize() * .85 }; };

    // ---------------- rounds ----------------
    function newRound() {
      round++; N = ctx.pick(N ? [N] : []); misses = 0; helped = false;
      let st = pickA(lvl.style);
      if (st === 'gaps') { cells = []; let x = 0; for (let i = 0; i < N; i++) { cells.push({ x, y: 0 }); x += 1.25 + Math.random() * 1.1; } }
      else cells = arrange(N, st);
      font = ctx.font(); col = pickA(BCOL);
      buckets = cells.map(() => ({ fill: 0, from: 0, to: 0, t: 1, shake: 0, col: Math.random() < .7 ? col : pickA(BCOL) }));
      resetAttempt(); pop = 0; phase = 'idle'; pt = 0;
      if (goal === 'fire') fireK = 0;
      if (round === 1) tl.at(.4, () => ctx.say(['how_many']));
      ctx.targetsChanged();
    }
    function resetAttempt() {
      sprayed.clear(); marks.reset(); spray = null; puddle = 0; spillHit = 0; mood = 0;
      ell = { ...restPos() };
    }
    const stepDur = () => (along ? .78 : clamp(.6 - N * .015, .34, .55));
    function startAttempt(n) {
      answer = Math.min(n, N + 4); step = 0; phase = 'fill'; pt = 0;
      marks.reset(); ctx.targetsChanged();
      nextStep();
    }
    function nextStep() {
      if (step >= answer) { spray = null; tl.at(.35, judge); return; }
      step++;
      const i = step - 1, d = stepDur();
      const L = layout();
      const target = i < N ? overPos(i) : (() => { const sp = spillAt(); return { x: sp.x - L.s * .3 + (i - N) * L.s * .45, y: sp.y - L.s * .5 - ellieSize() * .9 }; })();
      glide(target, d * .35);
      tl.at(d * .35, () => {
        if (along) ctx.say(step);
        ctx.sfx.pour();
        if (i < N) { sprayed.add(i); const b = buckets[i]; b.from = b.fill; b.to = 1; b.t = 0; }
        else { puddle = Math.min(4, puddle + 1); if (!spillHit) spillHit = 1e-6; }
        spray = { i, t: 0, d: d * .6 };
      });
      tl.at(d, nextStep);
    }
    function glide(to, dur) { ell.from = { x: ell.x, y: ell.y }; ell.to = to; ell.t = 0; ell.d = Math.max(.05, dur); }
    function judge() {
      glide({ x: ell.x, y: ell.y - layout().s * .2 }, .3);
      if (answer === N) {
        if (!along) ctx.say(N);
        ctx.sfx.yay(); total += N; done++; hud();
        if (!helped) ctx.record(N, true);
        phase = 'deliver'; pt = 0; deliver();
      } else {
        ctx.record(N, false); misses++;
        ctx.say([answer < N ? 'not_enough' : 'too_many']);
        phase = answer < N ? 'under' : 'over'; pt = 0;
        if (answer < N) { mood = -1; moodT = 0; buckets.forEach((b, i) => { if (!sprayed.has(i)) b.shake = 1; }); if (goal === 'fire') { fireK = 1.45; ctx.sfx.whoosh(); } }
        else ctx.sfx.splash();
        tl.at(2.4, drain);
      }
    }
    // The full buckets fly over to where the water is needed and are tipped out there, one after another.
    const FLY = .7, POUR = .6, FADE = .3;
    function pourSpot(j, n) {
      const k = G(), base = k.H * .84, f = n > 1 ? j / (n - 1) : .5;
      if (goal === 'garden') return { x: k.goalX + (f - .5) * k.W * .16, y: base - k.H * .36, ground: base - k.H * .02 };
      if (goal === 'pig') return { x: k.goalX - k.W * .075 + f * k.W * .07, y: base - k.H * .26, ground: base - k.H * .03 };
      return { x: k.goalX + (f - .5) * k.W * .1, y: base - k.H * .34, ground: base - k.H * .05 };
    }
    function deliver() {
      const L = layout(), gap = Math.min(.14, 1.3 / N);
      flyers = L.pts.map((p, i) => ({ from: { x: p.x, y: p.y }, to: pourSpot(i, N), t: -i * gap, col: buckets[i].col, poured: false }));
      const landed = gap * (N - 1) + FLY + POUR;
      tl.at(FLY + POUR * .4, () => { if (goal === 'fire') fireK = .6; });
      tl.at(landed, () => {
        mood = 1; moodT = 0;
        if (goal === 'garden') { bloomed++; growT = 0; ctx.sfx.yay(); }
        else if (goal === 'pig') ctx.sfx.yay();
        else { ctx.sfx.splash(); fireK = 0; const k = G(); for (let j = 0; j < 10; j++) steam.push({ x: k.goalX + (Math.random() - .5) * k.W * .08, y: k.H * .7, t: Math.random() * -.4 }); }
      });
      tl.at(landed + FADE + 1.3, () => {
        if (done % 5 === 0) ctx.party(GOAL[goal].party, ['hooray']);
        phase = 'leave'; pt = 0;
      });
    }
    function drain() {
      phase = 'drain'; pt = 0;
      buckets.forEach(b => { b.from = b.fill; b.to = 0; b.t = 0; b.shake = 0; });
      glide(restPos(), .6);
      tl.at(.8, () => {
        resetAttempt(); phase = 'idle'; ctx.targetsChanged();
        if (goal === 'fire' && fireK > 1) fireK = 1;
        if (misses >= 2 && opts.helpAfter && !helped) helpCount();
      });
    }
    function helpCount() {
      helped = true; ctx.say(['count_together']);
      for (let i = 0; i < N; i++) tl.at(1.6 + i * .8, () => { if (phase === 'idle' && !marks.marks.has(i)) marks.tap(i); });
    }
    function tap(x, y) {
      if (phase !== 'idle' || !opts.tapCount) return;
      const L = layout();
      let best = -1, bd = Infinity;
      L.pts.forEach((p, i) => { const d = Math.max(Math.abs(p.x - x), Math.abs(p.y - y)); if (d < L.s * .65 && d < bd) { bd = d; best = i; } });
      marks.tap(best);
    }

    // ---------------- update ----------------
    function update(dt) {
      clock += dt; tl.tick(dt); pt += dt; pop = Math.min(1, pop + dt * 2.5); moodT += dt;
      if (!N && phase === 'idle') newRound();
      if (ell && ell.to) { ell.t += dt; const e = ease(Math.min(1, ell.t / ell.d)); ell.x = lerp(ell.from.x, ell.to.x, e); ell.y = lerp(ell.from.y, ell.to.y, e); }
      if (spray) spray.t += dt;
      for (const b of buckets) { if (b.t < 1) { b.t = Math.min(1, b.t + dt / .45); b.fill = lerp(b.from, b.to, ease(b.t)); } if (b.shake) b.shake = Math.max(0, b.shake - dt * .5); }
      if (spillHit) spillHit += dt;
      if (goal === 'fire' && phase === 'idle' && fireK < 1) fireK = Math.min(1, fireK + dt * 1.2);
      if (phase === 'under' && goal === 'fire') fireK = lerp(fireK, 1.15, dt);
      if (phase === 'leave') { if (pt >= .5) { flyers = []; newRound(); } }
      flyers.forEach(f => { f.t += dt; if (!f.poured && f.t >= FLY) { f.poured = true; ctx.sfx.pour(); } });
      growT = Math.min(1, growT + dt / .9);
      steam = steam.filter(s => (s.t += dt) < 1.6);
      if (mood && moodT > 2.2 && phase !== 'under') mood = 0;
    }

    // ---------------- drawing ----------------
    function draw() {
      const k = G(), { W, H } = k;
      const sky = g.createLinearGradient(0, 0, 0, k.groundY); sky.addColorStop(0, goal === 'fire' ? '#ffb38a' : '#8fd3ff'); sky.addColorStop(1, '#e6f7ff');
      g.fillStyle = sky; g.fillRect(0, 0, W, H);
      g.fillStyle = '#ffe27a'; g.beginPath(); g.arc(W * .12, H * .14, H * .06, 0, 7); g.fill();
      g.fillStyle = '#9bd98a'; g.beginPath(); g.moveTo(0, k.groundY); for (let x = 0; x <= W; x += 20) g.lineTo(x, k.groundY - 18 - Math.sin(x / 90) * 14); g.lineTo(W, k.groundY); g.fill();
      g.fillStyle = '#7bc86c'; g.fillRect(0, k.groundY, W, H - k.groundY);
      g.strokeStyle = '#5fae52'; g.lineWidth = 2;
      for (let x = 10; x < W; x += 37) { const y = k.groundY + 10 + ((x * 7) % 60); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3, y - 7); g.moveTo(x, y); g.lineTo(x + 3, y - 7); g.stroke(); }
      drawGoal(k);
      if (N) drawSpill(k);
      if (N) drawBuckets(k);
      for (const f of flyers) drawFlyer(f, k);
      for (const s of steam) if (s.t > 0) { g.globalAlpha = Math.max(0, .7 - s.t * .45); g.fillStyle = '#eef2f7'; g.beginPath(); g.arc(s.x + Math.sin(s.t * 3) * 10, s.y - s.t * H * .25, 10 + s.t * 18, 0, 7); g.fill(); g.globalAlpha = 1; }
      if (ell && N) {
        const s = ellieSize(), bob = Math.sin(clock * 2.4) * 4;
        if (spray && spray.t < spray.d) drawSpray(ell.x, ell.y + bob + s * .5, spray);
        drawEllie(g, ell.x, ell.y + bob, s);
      }
      if (step && ['fill', 'under', 'over'].includes(phase) && ell) drawBadge(g, ell.x + ellieSize() * .55, ell.y - ellieSize() * .45, Math.max(16, H * .05), step, font, step > N ? '#ef4b4b' : '#ff9f1c');
    }
    function drawFlyer(f, k) {
      const L = layout(), t = f.t;
      let x = f.from.x, y = f.from.y, rot = 0, a = 1, fill = 1, pour = -1, s = L.s;
      const small = Math.min(L.s, k.H * .13);
      if (t >= 0 && t < FLY) { const p = ease(t / FLY); x = lerp(f.from.x, f.to.x, p); y = lerp(f.from.y, f.to.y, p) - k.H * .7 * p * (1 - p); rot = .35 * p; s = lerp(L.s, small, p); }
      else if (t >= FLY) {
        x = f.to.x; y = f.to.y; s = small;
        const q = Math.min(1, (t - FLY) / POUR);
        rot = .35 + 1.75 * ease(Math.min(1, q * 1.8)); fill = 1 - q; pour = q;
        if (t >= FLY + POUR) { a = 1 - (t - FLY - POUR) / FADE; if (a <= 0) return; }
      }
      g.save(); g.translate(x, y); g.rotate(rot); bucketShape(0, 0, s, f.col, a, fill); g.restore();
      if (pour > .1 && pour < 1) { // water tipping out of the mouth down onto the target
        const hh = s * .41, mx = x + Math.sin(rot) * hh, my = y - Math.cos(rot) * hh;
        g.fillStyle = '#4fb3ff';
        for (let j = 0; j < 10; j++) { const fr = (j / 10 + clock * 2.2) % 1; g.beginPath(); g.arc(mx + fr * s * .25 + Math.sin(j * 5) * 3, lerp(my, f.to.ground, fr), 3 + fr * 3, 0, 7); g.fill(); }
        g.fillStyle = '#7fd3ffaa'; g.beginPath(); g.ellipse(mx + s * .25, f.to.ground, s * .35 * pour, s * .08 * pour, 0, 0, 7); g.fill();
      }
    }
    function drawSpray(x, y, sp) {
      const L = layout(), t = sp.i < N ? (() => { const p = L.pts[sp.i]; return { x: p.x, y: p.y - L.s * .35 }; })() : (() => { const s = spillAt(); return { x: s.x - L.s * .3 + (sp.i - N) * L.s * .45, y: s.y }; })();
      g.fillStyle = '#4fb3ff';
      for (let j = 0; j < 9; j++) { const f = (j / 9 + clock * 2.6) % 1, px = lerp(x, t.x, f) + Math.sin(j * 7 + clock * 9) * 3, py = lerp(y, t.y, f); g.beginPath(); g.arc(px, py, 3 + f * 2.5, 0, 7); g.fill(); }
    }
    function bucketShape(x, y, s, c, a = 1, fill = 0, shake = 0) {
      g.save(); g.globalAlpha = a; g.translate(x + Math.sin(clock * 30) * shake * 4, y);
      const tw = s * .9, bw = s * .66, h = s * .82, top = -h / 2;
      g.lineWidth = Math.max(2, s * .06); g.strokeStyle = '#1f2a37'; g.lineJoin = 'round';
      g.beginPath(); g.arc(0, top, tw * .42, Math.PI, 0); g.stroke();
      const body = new Path2D(); body.moveTo(-tw / 2, top); body.lineTo(tw / 2, top); body.lineTo(bw / 2, h / 2); body.lineTo(-bw / 2, h / 2); body.closePath();
      g.fillStyle = c; g.fill(body);
      if (fill > 0) { g.save(); g.clip(body); g.fillStyle = '#7fd3ff'; const wy = h / 2 - fill * h * .92; g.fillRect(-tw, wy, tw * 2, h); g.fillStyle = '#ffffff88'; g.fillRect(-tw, wy, tw * 2, s * .05); g.restore(); }
      g.fillStyle = '#ffffff33'; g.fillRect(-tw * .3, top + h * .12, tw * .1, h * .6);
      g.stroke(body);
      g.beginPath(); g.ellipse(0, top, tw / 2, s * .07, 0, 0, 7); g.fillStyle = fill > .95 ? '#7fd3ff' : '#1f2a37aa'; g.fill(); g.stroke();
      g.restore();
    }
    function drawBuckets(k) {
      const L = layout(), sc = .5 + .5 * ease(pop);
      const order = L.pts.map((p, i) => i).sort((a, b) => L.pts[a].y - L.pts[b].y);
      for (const i of order) {
        const p = L.pts[i], b = buckets[i]; if (!b) continue;
        if (phase === 'leave' || flyers.length) continue;
        g.fillStyle = '#00000022'; g.beginPath(); g.ellipse(p.x, p.y + L.s * .42, L.s * .4, L.s * .08, 0, 0, 7); g.fill();
        bucketShape(p.x, p.y, L.s * sc, b.col, 1, b.fill, b.shake);
        const m = sprayed.has(i) && phase !== 'drain' ? i + 1 : marks.marks.get(i);
        if (m) drawBadge(g, p.x + L.s * .36, p.y - L.s * .48, Math.max(10, L.s * .22), m, font, sprayed.has(i) ? '#1fb35a' : '#3a86ff');
        if (b.shake > .2) { g.font = `700 ${L.s * .5}px Fredoka`; g.fillStyle = '#ef4b4b'; g.textAlign = 'center'; g.fillText('?', p.x, p.y - L.s * .75); }
      }
    }
    function drawSpill(k) {
      const sp = spillAt(), s = sp.s;
      if (puddle) { g.fillStyle = '#7fd3ffcc'; g.beginPath(); g.ellipse(sp.x, sp.y + s * .15, s * (.5 + puddle * .35), s * (.15 + puddle * .05), 0, 0, 7); g.fill(); }
      const hit = spillHit > 0 && (phase === 'over' || phase === 'fill'), t = spillHit;
      if (lvl.spill === 'duck') {
        const y = sp.y - s * .1 + (hit ? -Math.abs(Math.sin(t * 9)) * s * .2 : 0);
        g.lineWidth = 2.5; g.strokeStyle = '#1f2a37';
        g.fillStyle = '#ffd23f'; g.beginPath(); g.ellipse(sp.x + s * .2, y, s * .35, s * .22, 0, 0, 7); g.fill(); g.stroke();
        g.beginPath(); g.arc(sp.x + s * .45, y - s * .28, s * .17, 0, 7); g.fill(); g.stroke();
        g.fillStyle = '#ff8a00'; g.beginPath(); g.moveTo(sp.x + s * .6, y - s * .3); g.lineTo(sp.x + s * .78, y - s * .25); g.lineTo(sp.x + s * .6, y - s * .2); g.fill(); g.stroke();
        g.fillStyle = '#1f2a37'; g.beginPath(); g.arc(sp.x + s * .5, y - s * .32, s * .03, 0, 7); g.fill();
        if (hit && t < 2) say('Quack!', sp.x + s * .5, y - s * .6);
      } else if (lvl.spill === 'cat') {
        const jump = hit ? Math.max(0, Math.sin(Math.min(1, t / .7) * Math.PI)) * s * .9 : 0, y = sp.y - s * .15 - jump;
        g.lineWidth = 2.5; g.strokeStyle = '#1f2a37'; g.fillStyle = '#9aa0ab';
        g.beginPath(); g.moveTo(sp.x - s * .25, y); g.quadraticCurveTo(sp.x - s * .6, y - s * .2, sp.x - s * .5, y - s * .55); g.stroke();
        g.beginPath(); g.ellipse(sp.x, y, s * .3, s * .22, 0, 0, 7); g.fill(); g.stroke();
        g.beginPath(); g.arc(sp.x + s * .25, y - s * .25, s * .18, 0, 7); g.fill(); g.stroke();
        for (const m of [-1, 1]) { g.beginPath(); g.moveTo(sp.x + s * .25 + m * s * .15, y - s * .32); g.lineTo(sp.x + s * .25 + m * s * .12, y - s * .5); g.lineTo(sp.x + s * .25 + m * s * .02, y - s * .4); g.closePath(); g.fill(); g.stroke(); }
        g.fillStyle = '#1f2a37'; for (const m of [-1, 1]) { g.beginPath(); g.arc(sp.x + s * .25 + m * s * .07, y - s * .27, s * .025, 0, 7); g.fill(); }
        if (hit) { g.fillStyle = '#4fb3ff'; for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(sp.x - s * .2 + j * s * .15, y + s * .3 + ((t * 2 + j * .3) % 1) * s * .4, 3, 0, 7); g.fill(); } if (t < 2) say('Mrrow!', sp.x + s * .3, y - s * .7); }
      } else if (lvl.spill === 'picnic') {
        const x = sp.x - s * .1, y = sp.y;
        g.save(); g.translate(x, y); g.transform(1, 0, -.5, .45, 0, 0);
        for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { g.fillStyle = (r + c) % 2 ? '#fff' : '#ef4b4b'; g.fillRect(c * s * .28 - s * .3, r * s * .28 - s * .9, s * .28, s * .28); }
        g.restore();
        const fl = hit ? Math.sin(t * 4) * s * .05 - Math.min(1, t) * s * .08 : 0;
        g.lineWidth = 2.5; g.strokeStyle = '#1f2a37'; g.fillStyle = '#c8843d';
        rrect(g, x + s * .05, y - s * .45 + fl, s * .4, s * .28, 4); g.fill(); g.stroke();
        g.beginPath(); g.arc(x + s * .25, y - s * .45 + fl, s * .14, Math.PI, 0); g.stroke();
        g.fillStyle = '#ffe0a3'; g.beginPath(); g.moveTo(x - s * .25, y - s * .15 + fl * 1.5); g.lineTo(x + s * .02, y - s * .15 + fl * 1.5); g.lineTo(x - s * .12, y - s * .32 + fl * 1.5); g.closePath(); g.fill(); g.stroke();
        if (hit && t < 2) say('Soggy sandwiches!', x + s * .2, y - s * .8);
      }
    }
    function say(text, x, y) {
      g.font = `700 ${Math.max(15, G().H * .045)}px Fredoka`; g.textAlign = 'center';
      g.lineWidth = 4; g.strokeStyle = '#fff'; g.strokeText(text, x, y); g.fillStyle = '#1f2a37'; g.fillText(text, x, y);
    }
    function drawGoal(k) {
      const { H, W, goalX, groundY } = k, base = H * .84;
      g.lineWidth = 2.5; g.strokeStyle = '#1f2a37'; g.lineJoin = 'round';
      if (goal === 'garden') {
        g.fillStyle = '#8a5a2e'; g.beginPath(); g.ellipse(goalX, base, W * .11, H * .05, 0, 0, 7); g.fill(); g.stroke();
        // Flowers open one per watered round (five, then the bed starts again). The newest grows once, bud to bloom.
        const bloom = bloomed ? (bloomed - 1) % 5 + 1 : 0, cs = ['#ff4fa3', '#ffb703', '#8f5bff', '#ff5d5d', '#3a86ff'];
        for (let j = 0; j < 5; j++) {
          const x = goalX + (j - 2) * W * .04, droop = mood < 0 ? .5 : 0, growing = j === bloom - 1 && growT < 1;
          const gr = growing ? ease(growT) : 1, open = j < bloom && gr > .45;
          const hgt = H * (.14 + (j < bloom ? .05 * gr : 0));
          const tx = x + Math.sin(droop) * hgt * .5, ty = base - Math.cos(droop) * hgt;
          g.strokeStyle = '#2f7a2c'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, base); g.quadraticCurveTo(x, ty + hgt * .3, tx, ty); g.stroke();
          g.lineWidth = 2.5; g.strokeStyle = '#1f2a37';
          if (open) { const ps = growing ? (gr - .45) / .55 : 1; g.fillStyle = cs[j]; for (let q = 0; q < 6; q++) { const a = q / 6 * Math.PI * 2; g.beginPath(); g.arc(tx + Math.cos(a) * H * .022 * ps, ty + Math.sin(a) * H * .022 * ps, H * .018 * Math.max(.3, ps), 0, 7); g.fill(); g.stroke(); } g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(tx, ty, H * .016, 0, 7); g.fill(); g.stroke(); }
          else { g.fillStyle = '#5fae52'; g.beginPath(); g.ellipse(tx, ty, H * .012, H * .022, droop, 0, 7); g.fill(); g.stroke(); }
        }
      } else if (goal === 'pig') {
        g.fillStyle = '#8a5a2e'; rrect(g, goalX - W * .09, base - H * .04, W * .1, H * .05, 4); g.fill(); g.stroke();
        if (mood > 0) { g.fillStyle = '#7fd3ff'; g.fillRect(goalX - W * .085, base - H * .035, W * .09, H * .015); }
        const px = goalX + W * .05, py = base - H * .13, s = H * .14;
        g.fillStyle = '#ffa8c5';
        for (const lx of [-.5, -.2, .2, .5]) { g.fillRect(px + lx * s - s * .07, py + s * .3, s * .14, s * .35); g.strokeRect(px + lx * s - s * .07, py + s * .3, s * .14, s * .35); }
        g.beginPath(); g.ellipse(px, py, s * .8, s * .5, 0, 0, 7); g.fill(); g.stroke();
        const hx = px - s * .75 + (mood > 0 ? Math.sin(moodT * 10) * s * .04 : 0), hy = py - s * .15 + (mood > 0 ? s * .15 : 0);
        g.beginPath(); g.arc(hx, hy, s * .38, 0, 7); g.fill(); g.stroke();
        g.beginPath(); g.ellipse(hx - s * .3, hy + s * .06, s * .13, s * .1, 0, 0, 7); g.fillStyle = '#ff85a8'; g.fill(); g.stroke();
        g.fillStyle = '#1f2a37'; g.beginPath(); g.arc(hx - s * .05, hy - s * .1, s * .04, 0, 7); g.fill();
        g.beginPath(); g.arc(hx - s * .05, hy + s * .2, s * .1, mood < 0 ? Math.PI * 1.2 : .2, mood < 0 ? Math.PI * 1.8 : Math.PI - .2, false); g.stroke();
        g.strokeStyle = '#1f2a37'; g.beginPath(); g.moveTo(px + s * .78, py - s * .1); g.bezierCurveTo(px + s * 1.05, py - s * .35, px + s * .85, py - s * .5, px + s * .95, py - s * .25); g.stroke();
        if (mood > 0) say('Slurp!', hx, hy - s * .55);
        if (mood < 0) say('Still thirsty…', px, py - s * .75);
      } else {
        const big = lvl.big ? 1.4 : 1, s = H * .1 * big, fx = goalX, fy = base;
        g.fillStyle = '#6b4423';
        for (const a of [-.35, .35]) { g.save(); g.translate(fx, fy); g.rotate(a); rrect(g, -s * .9, -s * .1, s * 1.8, s * .2, 5); g.fill(); g.stroke(); g.restore(); }
        g.fillStyle = '#9aa0ab'; for (let j = -3; j <= 3; j++) { g.beginPath(); g.arc(fx + j * s * .3, fy + s * .12, s * .12, 0, 7); g.fill(); g.stroke(); }
        if (fireK > .02) {
          const f = fireK * s;
          for (const [c, k2] of [['#ff5d2c', 1], ['#ff9f1c', .72], ['#ffe14d', .45]]) {
            g.fillStyle = c; g.beginPath(); g.moveTo(fx - f * .7 * k2, fy);
            for (let j = 0; j <= 4; j++) { const xx = fx - f * .7 * k2 + j * f * .35 * k2, hh = f * 1.6 * k2 * (j % 2 ? .75 : 1) * (1 + Math.sin(clock * 9 + j * 2) * .12); g.quadraticCurveTo(xx - f * .1, fy - hh * .5, xx + f * .17 * k2, fy - hh); }
            g.lineTo(fx + f * .7 * k2, fy); g.closePath(); g.fill();
          }
        } else if (phase !== 'idle') say('Phew!', fx, fy - s * 1.5);
        if (phase === 'under') say('Not out yet!', fx, fy - s * 2.1);
      }
    }

    hud();
    return {
      twoDigit: lvl.range[1] >= 10,
      targets: () => (phase === 'idle' && N ? [N] : []),
      answer(n) { if (phase === 'idle') startAttempt(n); },
      wrong(n) { if (phase === 'idle' && n > 0) startAttempt(n); else ctx.sfx.no(); },
      frame(dt, paused) { if (!paused) update(dt); draw(); },
      destroy() { stop(); root.remove(); },
    };
  },
};
