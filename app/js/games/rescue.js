// Number Rescue: animals creep toward numbers; answer the number to save it.
import { AN, sprite, KC, ICON } from '../core/art.js';

const SKY = `<div class="sky"><div class="cl" style="left:12%;top:22px"></div><div class="cl" style="left:46%;top:14px;transform:scale(.8)"></div><div class="sun"></div>
<svg viewBox="0 0 100 20" preserveAspectRatio="none"><path d="M0 20V11Q12 1 26 9T52 7T78 8T100 5V20Z" fill="#8fd16a"/><path d="M0 20V15Q20 8 40 14T80 13T100 12V20Z" fill="#62bb45"/></svg></div>`;

export default {
  id: 'rescue', title: 'Number Rescue', theme: 'rescue',
  tag: 'Animals are creeping up on the numbers. Answer the number to save it!',
  art: () => `<div class="art-rescue">${sprite('croc')}<span class="blob" style="--c:${KC[5]}">5</span></div>`,
  levels: [
    { name: 'First steps', desc: 'Numbers 1 to 5, one at a time, very sleepy animals', range: [1, 5], count: 1, secs: 30 },
    { name: 'Two at once', desc: 'Numbers 1 to 5, two at a time', range: [1, 5], count: 2, secs: 20 },
    { name: 'All the digits', desc: 'Numbers 0 to 9, two at a time', range: [0, 9], count: 2, secs: 18 },
    { name: 'Busy meadow', desc: 'Numbers 0 to 9, three at a time, quicker animals', range: [0, 9], count: 3, secs: 12 },
    { name: 'Big numbers', desc: 'Numbers 10 to 20, one at a time', range: [10, 20], count: 1, secs: 26 },
    { name: 'Number hero', desc: 'Numbers 0 to 20, two at a time', range: [0, 20], count: 2, secs: 16 },
  ],
  options: [
    { key: 'animals', type: 'chips', label: 'Which animals come out to play?', choices: Object.keys(AN).map(k => [k, AN[k].n, sprite(k)]) },
    { key: 'speed', type: 'seg', label: 'Animal speed', choices: [[-1, 'Slower'], [0, 'Normal for the level'], [1, 'Faster']] },
  ],
  defaults: { animals: Object.keys(AN), speed: 0 },

  create(ctx) {
    const lvl = ctx.level, opts = ctx.opts;
    const root = document.createElement('div'); root.className = 'rs';
    root.innerHTML = SKY + '<div class="field"></div>';
    ctx.stage.append(root);
    const field = root.querySelector('.field');
    const dur = lvl.secs * ([1.5, 1, .7][(opts.speed | 0) + 1] || 1);
    const showDigit = opts.prompt !== 'hear', sayOnSpawn = opts.prompt !== 'see';
    const animals = (opts.animals || []).filter(k => AN[k]); if (!animals.length) animals.push('croc');
    let W = 0, H = 0, lh = 0, ns = 0, pw = 0, ph = 0, fleers = [], saved = 0, eaten = 0, repeatT = 5;

    for (let i = 0; i < lvl.count; i++) {
      const l = document.createElement('div'); l.className = 'lane';
      l.style.top = i * 100 / lvl.count + '%'; l.style.height = 100 / lvl.count + '%'; field.append(l);
    }
    const slots = Array.from({ length: lvl.count }, (_, i) => ({ i, st: 'wait', t: .6 + i * 1.2 }));
    const geom = () => { W = field.clientWidth; H = field.clientHeight; lh = H / lvl.count; ns = Math.min(lh * .78, 116, W * .24); pw = Math.min(lh * 1.55, 200, W * .4); ph = pw * 80 / 120; };
    const hud = () => ctx.hud([['Saved', saved, '#1fb35a'], ['Eaten', eaten, '#ef4b4b']]);
    const face = (n, font) => `<b style="font-family:'${font}',Fredoka">${n}</b>`;

    function pos(s) {
      const cx = s.x * W, cy = (s.i + .5) * lh;
      s.nEl.style.setProperty('--s', ns + 'px');
      s.nEl.style.transform = `translate(${cx - ns / 2}px,${cy - ns / 2}px)`;
      if (!s.pEl) return;
      const a = s.dir > 0 ? -pw - 10 : W + 10, b = s.dir > 0 ? cx - ns * .2 - pw * .93 : cx + ns * .2 - pw * .07;
      s.px = a + (b - a) * s.p; s.py = cy + ns / 2 - ph * .94;
      s.pEl.style.width = pw + 'px';
      s.pEl.style.transform = `translate(${s.px}px,${s.py}px)`;
    }
    function spawn(s) {
      const busy = slots.filter(o => o !== s && (o.st === 'run' || o.st === 'eat')).map(o => o.n);
      const n = ctx.pick(s.last === undefined ? busy : busy.concat(s.last));
      Object.assign(s, { n, last: n, x: .32 + Math.random() * .36, dir: Math.random() < .5 ? 1 : -1, p: 0, st: 'run', born: performance.now(), font: ctx.font() });
      const ne = document.createElement('div');
      ne.className = 'num'; ne.style.setProperty('--c', KC[n % 10]); ne.style.setProperty('--look', s.dir > 0 ? -1 : 1); ne.style.zIndex = s.i * 2 + 1;
      ne.innerHTML = `<div class="bd"><div class="eyes"><i></i><i></i></div>${showDigit ? face(n, s.font) : `<span class="spk">${ICON.speaker}</span>`}</div>`;
      ne.addEventListener('click', () => ctx.say(s.n));
      const pe = document.createElement('div');
      pe.className = 'pr' + (s.dir < 0 ? ' f' : ''); pe.style.zIndex = s.i * 2 + 2;
      pe.innerHTML = sprite(animals[Math.floor(Math.random() * animals.length)]);
      field.append(ne, pe); s.nEl = ne; s.pEl = pe; pos(s);
      if (sayOnSpawn) { ctx.say(n); repeatT = 5; }
      ctx.targetsChanged();
    }
    const clearEl = s => { s.nEl && s.nEl.remove(); s.pEl && s.pEl.remove(); s.nEl = s.pEl = null; };
    const mostScared = () => slots.filter(s => s.st === 'run').sort((a, b) => b.p - a.p)[0];

    function eat(s) {
      s.st = 'eat'; s.t = .75;
      s.pEl.classList.add('chomp'); s.nEl.classList.remove('scared'); s.nEl.classList.add('eaten');
      eaten++; hud(); ctx.sfx.eat(); ctx.record(s.n, false);
      ctx.say(['oh_no', 'that_was', s.n]);
      ctx.targetsChanged();
    }
    function rescue(s) {
      s.st = 'saved'; s.t = .8;
      if (!showDigit) s.nEl.querySelector('.bd').insertAdjacentHTML('beforeend', face(s.n, s.font)), s.nEl.querySelector('.spk').remove();
      s.nEl.classList.remove('scared'); s.nEl.classList.add('saved');
      for (let j = 0; j < 8; j++) {
        const e = document.createElement('i'), a = j / 8 * Math.PI * 2; e.className = 'sp';
        e.style.left = s.x * W - 8 + 'px'; e.style.top = (s.i + .5) * lh - 8 + 'px';
        e.style.setProperty('--dx', Math.cos(a) * ns * .9 + 'px'); e.style.setProperty('--dy', Math.sin(a) * ns * .9 + 'px');
        field.append(e); setTimeout(() => e.remove(), 750);
      }
      const pe = s.pEl; pe.classList.toggle('f'); pe.classList.add('flee');
      fleers.push({ el: pe, x: s.px, y: s.py, v: -s.dir * Math.max(W, 400) * 1.1 }); s.pEl = null;
      saved++; hud(); ctx.sfx.yay(); ctx.record(s.n, true, performance.now() - s.born);
      ctx.say(s.n);
      if (saved % 10 === 0) setTimeout(() => ctx.party(`${saved} numbers saved!`, ['hooray', saved, 'numbers_saved']), 350);
      ctx.targetsChanged();
    }
    geom(); hud();

    return {
      twoDigit: lvl.range[1] >= 10,
      targets: () => slots.filter(s => s.st === 'run').map(s => s.n),
      answer(n) { const s = slots.find(o => o.st === 'run' && o.n === n); if (s) rescue(s); },
      wrong() { const s = mostScared(); ctx.sfx.no(); if (s) ctx.record(s.n, false); },
      frame(dt, paused) {
        if (paused) return;
        geom();
        for (const s of slots) {
          if (s.st === 'run') {
            s.p += dt / dur;
            if (s.p >= 1) { s.p = 1; pos(s); eat(s); } else { s.nEl.classList.toggle('scared', s.p > .62); pos(s); }
          } else if (s.st === 'eat') { s.t -= dt; if (s.t <= 0) { clearEl(s); s.st = 'wait'; s.t = 1; } }
          else if (s.st === 'saved') { s.t -= dt; if (s.t <= 0) { clearEl(s); s.st = 'wait'; s.t = .5; } }
          else if (s.st === 'wait') { s.t -= dt; if (s.t <= 0) spawn(s); }
        }
        fleers = fleers.filter(f => { f.x += f.v * dt; f.el.style.transform = `translate(${f.x}px,${f.y}px)`; if (f.x < -pw * 1.5 || f.x > W + pw * .5) { f.el.remove(); return false; } return true; });
        if (!showDigit) { repeatT -= dt; if (repeatT <= 0) { const s = mostScared(); if (s) ctx.say(s.n); repeatT = 5; } }
      },
      destroy() { root.remove(); },
    };
  },
};
