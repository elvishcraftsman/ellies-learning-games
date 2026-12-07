// Lantern Maze: the player's animal walks dark tunnels by lantern light. It walks corridors on its own and
// stops at every fork, where each path has a numbered sign. Answering a number sends her that way.
// The lantern lights the first stretch of each path, so a dead end can often be spotted before choosing.
// A wrong turn walks her a little way in, a door swings shut behind her, and answering the number on the
// door opens it. She walks back to the same fork, that path stays shut, and the child chooses again.
import { MAZE_ART, drawEllie } from '../core/art.js';

const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const pickA = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const GEMC = ['#ff4fa3', '#3a86ff', '#1fb35a', '#ffd23f', '#8f5bff', '#ff8a00'];

// Growing-tree maze: half newest-cell (long corridors), half random-cell (more forks).
function makeMaze(N, start) {
  const open = new Array(N * N).fill(0), seen = new Array(N * N).fill(false), live = [start];
  seen[start] = true;
  while (live.length) {
    const i = Math.random() < .5 ? live.length - 1 : Math.floor(Math.random() * live.length), c = live[i], x = c % N, y = (c / N) | 0;
    const nb = [0, 1, 2, 3].filter(d => { const nx = x + DX[d], ny = y + DY[d]; return nx >= 0 && ny >= 0 && nx < N && ny < N && !seen[ny * N + nx]; });
    if (!nb.length) { live.splice(i, 1); continue; }
    const d = pickA(nb), n = (y + DY[d]) * N + x + DX[d];
    open[c] |= 1 << d; open[n] |= 1 << ((d + 2) % 4); seen[n] = true; live.push(n);
  }
  return open;
}

export default {
  id: 'maze', title: 'Lantern Maze', theme: 'maze',
  tag: 'Find the way to the treasure by lantern light. Wrong turn? A door shuts behind you, and its number opens it!',
  art: MAZE_ART,
  levels: [
    { name: 'Little cave', desc: 'A small maze, numbers 1 to 5. Dead ends are easy to spot', range: [1, 5], size: 4, light: 3.4, peek: 3 },
    { name: 'Twisty tunnels', desc: 'A bigger maze, numbers 0 to 9', range: [0, 9], size: 5, light: 3.1, peek: 2 },
    { name: 'Dark caves', desc: 'Numbers 0 to 9 and a dimmer lantern', range: [0, 9], size: 6, light: 2.7, peek: 2 },
    { name: 'Deep dungeon', desc: 'Numbers 10 to 20', range: [10, 20], size: 6, light: 2.7, peek: 2 },
    { name: 'Maze master', desc: 'Numbers 0 to 20, a big maze and a small lantern that only shows the first step', range: [0, 20], size: 8, light: 2.3, peek: 1 },
  ],
  options: [
    { key: 'footprints', type: 'toggle', label: 'Show footprints where Ellie has been' },
    { key: 'sniff', type: 'toggle', label: 'After two wrong turns in a row, Ellie sniffs out the right way' },
    { key: 'walk', type: 'seg', label: 'Walking speed', choices: [[-1, 'Slower'], [0, 'Normal'], [1, 'Faster']] },
  ],
  defaults: { footprints: true, sniff: true, walk: 0 },

  create(ctx) {
    const lvl = ctx.level, opts = ctx.opts, N = lvl.size;
    const showDigit = opts.prompt !== 'hear', speakOpts = opts.prompt !== 'see';
    const speed = 2.4 * ([.7, 1, 1.4][(opts.walk | 0) + 1] || 1);
    const root = document.createElement('div'); root.className = 'mz';
    root.innerHTML = '<canvas></canvas><div class="pop"></div>';
    ctx.stage.append(root);
    const cv = root.querySelector('canvas'), g = cv.getContext('2d'), pop = root.querySelector('.pop');
    const dk = document.createElement('canvas'), dg = dk.getContext('2d');
    const av = new Image(); if (ctx.avatar) av.src = ctx.avatar;
    let W = 600, H = 400, dpr = 1;
    const fit = () => { const r = cv.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = r.width || 600; H = r.height || 400; for (const c of [cv, dk]) { c.width = W * dpr; c.height = H * dpr; } g.setTransform(dpr, 0, 0, dpr, 0, 0); dg.setTransform(dpr, 0, 0, dpr, 0, 0); };
    const ro = new ResizeObserver(fit); ro.observe(cv); fit();

    let open, start, exit, toward, gems, visited, cur, st, mv, choice, winT = 0;
    // astray: the wrong turn being walked ({ fork, d, outs, path }); door: the door shut behind her; shut: doors left closed
    let astray = null, door = null, shut = new Map(), back = [], wrongRun = 0, doorHear = 0;
    let forkDirs = [], gemsGot = 0, mazes = 0, camX = null, camY = null, clock = 0, hearQ = [], hearT = 0, repeatT = 0, decidedAt = 0, signs = [];
    const xy = c => [c % N, (c / N) | 0];
    const nbr = (c, d) => { const [x, y] = xy(c); return (y + DY[d]) * N + x + DX[d]; };
    const dirs = c => [0, 1, 2, 3].filter(d => open[c] & (1 << d));
    const hud = () => ctx.hud([['Gems', gemsGot, '#ff4fa3'], ['Mazes', mazes, '#1fb35a']]);
    const popText = w => { pop.textContent = w; pop.classList.remove('on'); void pop.offsetWidth; pop.classList.add('on'); };
    // Follow a path from cell c in direction d for up to k cells, stopping at the next fork.
    function follow(c, d, k) {
      const out = []; let x = c, dir = d;
      for (let i = 0; i < k; i++) {
        x = nbr(x, dir); out.push(x);
        const nx = dirs(x).filter(e => e !== (dir + 2) % 4);
        if (nx.length !== 1) break;
        dir = nx[0];
      }
      return out;
    }

    function newMaze() {
      start = (N - 1) * N; open = makeMaze(N, start);
      const bfs = from => { const dist = new Array(N * N).fill(-1), par = new Array(N * N).fill(-1), q = [from]; dist[from] = 0; while (q.length) { const c = q.shift(); for (const d of dirs(c)) { const n = nbr(c, d); if (dist[n] < 0) { dist[n] = dist[c] + 1; par[n] = c; q.push(n); } } } return { dist, par }; };
      const s0 = bfs(start); exit = s0.dist.indexOf(Math.max(...s0.dist));
      // toward[c]: the direction from c that leads to the exit
      const e0 = bfs(exit); toward = [...Array(N * N).keys()].map(c => dirs(c).find(d => nbr(c, d) === e0.par[c]) ?? -1);
      const route = []; for (let c = start; c !== exit; c = e0.par[c]) route.push(c);
      // gems lie along the right route, spread out, never at a fork or the start
      gems = new Map(); visited = new Set(); shut = new Map(); astray = null; door = null; back = []; wrongRun = 0;
      const spots = route.filter(c => c !== start && dirs(c).length < 3), k = Math.max(2, Math.round(N / 2));
      for (let i = 0; i < Math.min(k, spots.length); i++) gems.set(spots[Math.floor((i + .5) * spots.length / k)], GEMC[i % GEMC.length]);
      cur = start; mv = null; choice = null; st = 'walk'; camX = camY = null;
      arrive(start, -1);
    }

    function arrive(c, dir) {
      cur = c; visited.add(c); mv = null;
      if (st === 'back') { // walking out again after the door opened
        if (back.length) { go(c, back.shift(), speed * 1.6); return; }
        shut.set(astray.fork * 4 + astray.d, true);
        const f = astray, left = f.outs.filter(d => !shut.has(f.fork * 4 + d)); astray = null;
        decide(f.fork, left); return;
      }
      if (astray) { // inside a wrong turn: go a little way in, then the door shuts behind
        astray.path.push(dir);
        const outs = dirs(c).filter(d => d !== (dir + 2) % 4);
        if (outs.length === 1 && astray.path.length < 2) { go(c, outs[0], speed); return; }
        trap(); return;
      }
      if (c === exit) { win(); return; }
      if (gems.has(c)) { gems.delete(c); gemsGot++; hud(); ctx.sfx.yay(); popText('A gem!'); }
      const bk = dir < 0 ? -1 : (dir + 2) % 4, outs = dirs(c).filter(d => d !== bk);
      if (outs.length === 1) go(c, outs[0], speed);
      else decide(c, outs);
    }
    function go(c, d, v) { st = st === 'back' ? 'back' : 'walk'; mv = { from: c, to: nbr(c, d), d, t: 0, v }; }
    function decide(c, outs) {
      st = 'decide'; mv = null; decidedAt = performance.now(); forkDirs = outs.slice();
      const used = [], hint = opts.sniff && wrongRun >= 2;
      choice = { c, opts: outs.map(d => { const n = ctx.pick(used); used.push(n); return { d, n, font: ctx.font(), peek: follow(c, d, lvl.peek), hl: 0, hint: hint && d === toward[c] }; }) };
      if (hint) popText('Ellie sniffs… this way!');
      if (speakOpts) queueHear(); else repeatT = 0;
      ctx.targetsChanged();
    }
    function queueHear() { hearQ = choice.opts.map((o, i) => ({ at: .3 + i * 1.3, o })); hearT = 0; repeatT = 7; }
    function choose(c, d) {
      if (d === toward[c]) { wrongRun = 0; go(c, d, speed); return; }
      wrongRun++; astray = { fork: c, d, outs: forkDirs.slice(), path: [] };
      go(c, d, speed);
    }
    function trap() {
      st = 'trapped'; mv = null;
      door = { cell: astray.fork, d: astray.d, n: ctx.pick([]), font: ctx.font(), t: 0, open: false, hl: 0 };
      ctx.sfx.clunk(); popText('Oops! The door shut!');
      doorHear = .9; ctx.targetsChanged();
    }
    function openDoor() {
      door.open = true; st = 'opening'; ctx.sfx.whoosh(); ctx.targetsChanged();
      // the way back out: reverse every step taken into the wrong turn
      back = astray.path.slice().reverse().map(d => (d + 2) % 4);
    }
    function win() {
      st = 'win'; winT = 2.8; mazes++; hud(); choice = null;
      ctx.party('Maze complete!', ['hooray']);
      ctx.targetsChanged();
    }

    // ---------- drawing ----------
    const Tsz = () => Math.min(W, H) / 7.2;
    function playerTile() {
      if (mv && mv.to !== undefined) { const [ax, ay] = xy(mv.from), [bx, by] = xy(mv.to), e = mv.t; return [2 * (ax + (bx - ax) * e) + 1, 2 * (ay + (by - ay) * e) + 1]; }
      const [x, y] = xy(cur); return [2 * x + 1, 2 * y + 1];
    }
    const isFloor = (tx, ty) => {
      if (tx <= 0 || ty <= 0 || tx >= 2 * N || ty >= 2 * N) return false;
      if (tx % 2 && ty % 2) return true;
      if (tx % 2 && !(ty % 2)) { const c = ((ty / 2 - 1) * N) + (tx - 1) / 2; return ty / 2 - 1 >= 0 && !!(open[c] & 4); }
      if (!(tx % 2) && ty % 2) { const c = ((ty - 1) / 2) * N + tx / 2 - 1; return tx / 2 - 1 >= 0 && !!(open[c] & 2); }
      return false;
    };
    const walked = (tx, ty) => {
      if (tx % 2 && ty % 2) return visited.has(((ty - 1) / 2) * N + (tx - 1) / 2);
      const a = tx % 2 ? [(tx - 1) / 2, ty / 2 - 1] : [tx / 2 - 1, (ty - 1) / 2], b = tx % 2 ? [a[0], a[1] + 1] : [a[0] + 1, a[1]];
      return visited.has(a[1] * N + a[0]) && visited.has(b[1] * N + b[0]);
    };
    function drawGem(x, y, s, c) {
      const b = Math.sin(clock * 3 + x) * s * .05;
      g.save(); g.translate(x, y + b); g.fillStyle = c; g.strokeStyle = '#14122b'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(0, -s * .3); g.lineTo(s * .26, -s * .08); g.lineTo(0, s * .32); g.lineTo(-s * .26, -s * .08); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#ffffffaa'; g.beginPath(); g.moveTo(-s * .1, -s * .14); g.lineTo(0, -s * .24); g.lineTo(s * .06, -s * .12); g.closePath(); g.fill();
      g.restore();
    }
    function drawChest(x, y, s) {
      const opened = st === 'win';
      g.save(); g.translate(x, y); g.lineWidth = 3; g.strokeStyle = '#14122b';
      if (opened) { // lid up, treasure glowing
        g.fillStyle = '#c47a37'; g.beginPath(); g.moveTo(-s * .4, -s * .1); g.lineTo(-s * .36, -s * .52); g.quadraticCurveTo(0, -s * .72, s * .36, -s * .52); g.lineTo(s * .4, -s * .1); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#ffd23f'; g.shadowColor = '#ffe14d'; g.shadowBlur = 20; g.beginPath(); g.ellipse(0, -s * .1, s * .36, s * .1, 0, 0, 7); g.fill(); g.shadowBlur = 0;
      }
      g.fillStyle = '#a0612b'; g.fillRect(-s * .4, -s * .1, s * .8, s * .4); g.strokeRect(-s * .4, -s * .1, s * .8, s * .4);
      if (!opened) { g.beginPath(); g.moveTo(-s * .4, -s * .1); g.quadraticCurveTo(0, -s * .5, s * .4, -s * .1); g.closePath(); g.fillStyle = '#c47a37'; g.fill(); g.stroke(); }
      g.fillStyle = '#ffd23f'; g.fillRect(-s * .06, -s * .14, s * .12, s * .18); g.strokeRect(-s * .06, -s * .14, s * .12, s * .18);
      for (let i = 0; i < 3; i++) { const a = clock * 2 + i * 2.1; g.fillStyle = '#fff6b0'; g.beginPath(); g.arc(Math.cos(a) * s * .45, -s * .3 + Math.sin(a * 1.3) * s * .15, s * .04, 0, 7); g.fill(); }
      g.restore();
    }
    function drawSign(x, y, s, o) {
      const k = 1 + (o.hl > 0 ? .18 : 0), w = s * .9 * k, h = s * .78 * k;
      g.save(); g.translate(x, y);
      g.fillStyle = '#7a4a22'; g.fillRect(-s * .05, 0, s * .1, s * .45);
      if (o.hl > 0 || o.hint) { g.shadowColor = o.hint ? '#7dff9a' : '#ffd23f'; g.shadowBlur = o.hint ? 18 + Math.sin(clock * 5) * 10 : 24; }
      g.fillStyle = '#f4d29a'; g.strokeStyle = '#14122b'; g.lineWidth = 3;
      g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, s * .14); g.fill(); g.shadowBlur = 0; g.stroke();
      if (showDigit) {
        const t = String(o.n), fs = h * (t.length > 1 ? .62 : .78);
        g.font = `400 ${fs}px "${o.font}", Fredoka, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1f2a37';
        g.fillText(t, 0, h * .04);
      } else {
        const q = h * .55; g.translate(-q * .5, -q * .5); g.scale(q / 24, q / 24); g.fillStyle = '#1f2a37'; g.strokeStyle = '#1f2a37'; g.lineWidth = 2.2; g.lineCap = 'round';
        g.beginPath(); g.moveTo(4, 9); g.lineTo(8, 9); g.lineTo(13, 5); g.lineTo(13, 19); g.lineTo(8, 15); g.lineTo(4, 15); g.closePath(); g.fill();
        g.beginPath(); g.arc(13, 12, 4.5, -.9, .9); g.stroke(); g.beginPath(); g.arc(13, 12, 8, -.9, .9); g.stroke();
      }
      g.restore();
    }
    // A door across the corridor tile between a fork and one of its paths. k: 0 open .. 1 shut.
    function drawDoor(x, y, s, k, plate) {
      if (k <= .01) return;
      const w = s * .92, h = s * 1.1 * k, top = y + s * .45 - h;
      g.save(); g.lineWidth = 3; g.strokeStyle = '#14122b';
      g.fillStyle = '#8a5a2e'; g.fillRect(x - w / 2, top, w, h); g.strokeRect(x - w / 2, top, w, h);
      g.strokeStyle = '#5c3b1e'; g.lineWidth = 2; for (let j = 1; j < 4; j++) { g.beginPath(); g.moveTo(x - w / 2 + j * w / 4, top + 3); g.lineTo(x - w / 2 + j * w / 4, top + h - 3); g.stroke(); }
      g.fillStyle = '#6b6f7a'; for (const yy of [.25, .75]) g.fillRect(x - w / 2, top + h * yy - s * .04, w, s * .08);
      if (plate && k > .95) drawSign(x, y - s * .05, s * .78, plate);
      else if (!plate && k > .95) { g.strokeStyle = '#ef4b4b'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - s * .15, y - s * .15); g.lineTo(x + s * .15, y + s * .15); g.moveTo(x + s * .15, y - s * .15); g.lineTo(x - s * .15, y + s * .15); g.stroke(); }
      g.restore();
    }
    const doorTile = (c, d) => { const [cx, cy] = xy(c); return [2 * cx + 1 + DX[d], 2 * cy + 1 + DY[d]]; };
    function draw() {
      const T = Tsz(), hgt = T * .34, [ptx, pty] = playerTile();
      // while a door is shut behind her, keep both her and the door in view
      const [fx, fy] = door ? doorTile(door.cell, door.d) : [ptx, pty], vx = (ptx + fx) / 2, vy = (pty + fy) / 2;
      const tx = vx * T + T / 2 - W / 2, ty = vy * T + T / 2 - H / 2 - T * .3;
      if (camX === null) { camX = tx; camY = ty; } else { camX += (tx - camX) * .15; camY += (ty - camY) * .15; }
      g.fillStyle = '#0b0a14'; g.fillRect(0, 0, W, H);
      const x0 = Math.max(0, Math.floor(camX / T) - 1), x1 = Math.min(2 * N, Math.ceil((camX + W) / T) + 1);
      const y0 = Math.max(0, Math.floor(camY / T) - 1), y1 = Math.min(2 * N, Math.ceil((camY + H) / T) + 2);
      const SX = tx2 => tx2 * T - camX, SY = ty2 => ty2 * T - camY;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (isFloor(x, y)) {
        g.fillStyle = opts.footprints && walked(x, y) ? '#9a8566' : ((x * 7 + y * 13) % 5 ? '#856f53' : '#7d684d');
        g.fillRect(SX(x), SY(y), T + 1, T + 1);
        if (opts.footprints && x % 2 && y % 2 && visited.has(((y - 1) / 2) * N + (x - 1) / 2)) { g.fillStyle = '#4a3a2888'; g.beginPath(); g.arc(SX(x) + T * .4, SY(y) + T * .6, T * .06, 0, 7); g.arc(SX(x) + T * .6, SY(y) + T * .45, T * .06, 0, 7); g.fill(); }
      }
      const ents = [];
      for (const [c, col] of gems) { const [cx, cy] = xy(c); ents.push([2 * cy + 1, () => drawGem(SX(2 * cx + 1) + T / 2, SY(2 * cy + 1) + T / 2, T, col)]); }
      for (const key of shut.keys()) { const [dx, dy] = doorTile(Math.floor(key / 4), key % 4); ents.push([dy, () => drawDoor(SX(dx) + T / 2, SY(dy) + T / 2, T, 1, null)]); }
      if (door) { const [dx, dy] = doorTile(door.cell, door.d); ents.push([dy, () => drawDoor(SX(dx) + T / 2, SY(dy) + T / 2, T, door.t, door)]); }
      { const [cx, cy] = xy(exit); ents.push([2 * cy + 1, () => drawChest(SX(2 * cx + 1) + T / 2, SY(2 * cy + 1) + T / 2, T)]); }
      const shake = 0, walkBob = st === 'walk' || st === 'back' ? Math.abs(Math.sin(clock * 10)) * T * .06 : 0;
      ents.push([Math.round(pty), () => {
        const px = SX(ptx) + T / 2 + shake, py = SY(pty) + T / 2 - walkBob;
        g.fillStyle = '#0005'; g.beginPath(); g.ellipse(px, py + T * .36, T * .3, T * .07, 0, 0, 7); g.fill();
        if (av.complete && av.naturalWidth) g.drawImage(av, px - T * .4, py - T * .44, T * .8, T * .8); else drawEllie(g, px, py - T * .02, T * .72);
        g.strokeStyle = '#14122b'; g.lineWidth = 2; g.beginPath(); g.moveTo(px + T * .06, py + T * .3); g.lineTo(px + T * .2, py + T * .18); g.stroke();
        g.fillStyle = '#ffd23f'; g.beginPath(); g.roundRect(px + T * .14, py + T * .18, T * .14, T * .17, 3); g.fill(); g.stroke();
      }]);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) if (!isFloor(x, y)) {
          const sx = SX(x), sy = SY(y);
          if (isFloor(x, y + 1)) { g.fillStyle = '#231d36'; g.fillRect(sx, sy + T - hgt, T + 1, hgt + 1); }
          g.fillStyle = (x + y) % 2 ? '#4b4170' : '#463c69'; g.fillRect(sx, sy - hgt, T + 1, T + 1); g.fillStyle = '#5c5285'; g.fillRect(sx, sy - hgt, T + 1, 3);
        }
        for (const [r, f] of ents) if (r === y) f();
      }
      // darkness, with the lantern and the peeks cut out of it
      dg.globalCompositeOperation = 'source-over'; dg.clearRect(0, 0, W, H); dg.fillStyle = 'rgba(6,5,14,.97)'; dg.fillRect(0, 0, W, H);
      dg.globalCompositeOperation = 'destination-out';
      const hole = (x, y, r, a) => { const gr = dg.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(.55, `rgba(0,0,0,${a * .85})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); dg.fillStyle = gr; dg.beginPath(); dg.arc(x, y, r, 0, 7); dg.fill(); };
      hole(SX(ptx) + T / 2, SY(pty) + T / 2, lvl.light * T * (1 + Math.sin(clock * 7) * .02), 1);
      { const [cx, cy] = xy(exit); hole(SX(2 * cx + 1) + T / 2, SY(2 * cy + 1) + T / 2, T * 1.3, .75); }
      if (choice) for (const o of choice.opts) for (const c of o.peek) { const [cx, cy] = xy(c); hole(SX(2 * cx + 1) + T / 2, SY(2 * cy + 1) + T / 2, T * 1.15, .85); const [ax, ay] = xy(c); hole(SX(2 * ax + 1 - DX[o.d]) + T / 2, SY(2 * ay + 1 - DY[o.d]) + T / 2, T * .9, .8); }
      if (door) { const [dx, dy] = doorTile(door.cell, door.d); hole(SX(dx) + T / 2, SY(dy) + T / 2, T * 1.3, 1); }
      { const lx = SX(ptx) + T / 2, ly = SY(pty) + T / 2, wr = g.createRadialGradient(lx, ly, 0, lx, ly, lvl.light * T); wr.addColorStop(0, 'rgba(255,200,110,.22)'); wr.addColorStop(1, 'rgba(255,200,110,0)'); g.fillStyle = wr; g.fillRect(0, 0, W, H); }
      g.drawImage(dk, 0, 0, W, H);
      signs = [];
      if (choice) for (const o of choice.opts) {
        const [cx, cy] = xy(choice.c), x = SX(2 * cx + 1 + DX[o.d] * 1.05) + T / 2, y = SY(2 * cy + 1 + DY[o.d] * 1.05) + T / 2 - (o.d === 0 ? T * .1 : 0);
        drawSign(x, y, T, o); signs.push({ x, y, r: T * .5, o });
      }
    }
    cv.addEventListener('click', e => {
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const s = signs.find(s => Math.hypot(s.x - x, s.y - y) < s.r);
      if (s) { s.o.hl = .9; ctx.say(s.o.n); }
      else if (door && st === 'trapped') { door.hl = .9; ctx.say(door.n); }
    });
    hud(); newMaze();

    return {
      twoDigit: lvl.range[1] >= 10,
      // for tests: which sign at the current fork leads toward the treasure
      debug: () => ({ st, cur, fork: choice && choice.c, opts: choice ? choice.opts.map(o => ({ n: o.n, right: o.d === toward[choice.c] })) : [], door: door && door.n, shut: shut.size }),
      targets: () => (st === 'decide' && choice ? choice.opts.map(o => o.n) : st === 'trapped' && door ? [door.n] : []),
      answer(n) {
        if (st === 'trapped' && door && n === door.n) { ctx.record(n, true); ctx.say(n); openDoor(); return; }
        if (st !== 'decide' || !choice) return;
        const o = choice.opts.find(x => x.n === n); if (!o) return;
        ctx.record(n, true, performance.now() - decidedAt); ctx.say(n);
        const c = choice.c; choice = null; mv = null; ctx.targetsChanged();
        choose(c, o.d);
      },
      wrong() {
        if (st === 'trapped' && door) { ctx.record(door.n, false); ctx.sfx.no(); if (speakOpts) doorHear = .6; return; }
        if (st !== 'decide' || !choice) return;
        ctx.record(choice.opts[0].n, false); ctx.sfx.no();
        if (speakOpts) queueHear();
      },
      frame(dt, paused) {
        if (!paused) {
          clock += dt;
          if ((st === 'walk' || st === 'back') && mv && mv.to !== undefined) { mv.t += dt * mv.v; if (mv.t >= 1) arrive(mv.to, mv.d); }
          else if (st === 'trapped' && door) {
            door.t = Math.min(1, door.t + dt * 3); door.hl = Math.max(0, door.hl - dt);
            if (speakOpts) { doorHear -= dt; if (doorHear <= 0) { door.hl = 1; ctx.say(door.n); doorHear = 6; } }
          }
          else if (st === 'opening') {
            door.t = Math.max(0, door.t - dt * 2.5);
            if (door.t <= 0) { door = null; st = 'back'; if (back.length) go(cur, back.shift(), speed * 1.6); else arrive(cur, -1); }
          }
          else if (st === 'win') { winT -= dt; if (winT <= 0) newMaze(); }
          else if (st === 'decide' && choice) {
            for (const o of choice.opts) o.hl = Math.max(0, o.hl - dt);
            if (speakOpts) {
              hearT += dt;
              while (hearQ.length && hearQ[0].at <= hearT) { const q = hearQ.shift(); q.o.hl = 1; ctx.say(q.o.n); }
              if (!hearQ.length) { repeatT -= dt; if (repeatT <= 0) queueHear(); }
            }
          }
        }
        draw();
      },
      destroy() { ro.disconnect(); root.remove(); },
    };
  },
};
