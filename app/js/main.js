// App shell: players, game lobby, level picker, play screen, settings.
import * as store from './core/store.js';
import { ICON, ellieSVG } from './core/art.js';
import { AVATARS, avatarKey, avatarSrc } from './core/avatars.js';
import * as music from './core/music.js';
import { FONTS, preloadFonts, numberFont } from './core/fonts.js';
import * as speech from './core/speech.js';
import * as voice from './core/voice.js';
import * as input from './core/input.js';
import * as lv from './core/levels.js';
import { sfx, audio, setSoundGetter } from './core/sfx.js';
import rescue from './games/rescue.js';
import rocket from './games/rocket.js';
import maze from './games/maze.js';
import crane from './games/crane.js';
import buckets from './games/buckets.js';

const GAMES = [rescue, rocket, maze, crane, buckets];
const COMMON = [
  { key: 'prompt', type: 'seg', label: 'How the numbers are given', choices: [['see', 'See it'], ['hear', 'Hear it'], ['both', 'See and hear']], note: '“Hear it” hides the digit and says the number instead, so the child has to know what it looks like.' },
  { key: 'voice', type: 'toggle', label: 'Listen for spoken numbers (microphone always on while playing)' },
  { key: 'hint', type: 'toggle', label: 'Light up the right key (beginner help)' },
];
const COMMON_DEF = { prompt: 'see', voice: false, hint: false };
const PLAYER_OPTS = [
  { key: 'fonts', type: 'toggle', label: 'Show numbers in lots of different fonts' },
  { key: 'autoLevel', type: 'toggle', label: 'Move up a level automatically when one is mastered' },
  { key: 'freeLevels', type: 'toggle', label: 'Let the player choose any level, even ones not reached yet' },
  { key: 'speakOut', type: 'toggle', label: 'Say numbers out loud' },
  { key: 'sound', type: 'toggle', label: 'Sound effects' },
  { key: 'music', type: 'toggle', label: 'Background music' },
];
const PCOL = ['#ff5d5d', '#ff9f1c', '#1fb35a', '#3a86ff', '#8f5bff', '#ff4fa3', '#2ec4b6', '#e6b800'];
const MIC = { loading: 'Getting ready…', listening: 'Listening', nomodel: 'Voice files missing', denied: 'Microphone blocked', error: 'Voice problem', off: '' };

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let D, P = null, G = null, gs = null, inst = null, paused = false;
const sheetOpen = () => !$('#sheet').hidden || !$('#modal').hidden;
const avatar = (p, size) => `<span class="av" style="--pc:${p.color};${size ? `width:${size}px;height:${size}px` : ''}"><img src="${avatarSrc(p.avatar)}" alt=""></span>`;

function show(screen, theme = 'home') { document.body.dataset.screen = screen; document.body.dataset.theme = theme; scrollTo(0, 0); music.play(theme); }

/* ---------- players ---------- */
function renderWho() {
  stopPlay(); P = null;
  $('#players').innerHTML = D.profiles.map(p => `<div class="player" role="button" tabindex="0" data-id="${p.id}">${avatar(p)}<span>${esc(p.name)}</span><button class="ed" data-edit="${p.id}" aria-label="Edit ${esc(p.name)}">${ICON.edit}</button></div>`).join('')
    + `<button class="player add" id="addP">${ICON.plus}<span>Add a player</span></button>`;
  show('who');
}
$('#players').addEventListener('click', e => {
  const ed = e.target.closest('[data-edit]');
  if (ed) { editPlayer(store.profile(ed.dataset.edit)); return; }
  if (e.target.closest('#addP')) { editPlayer(null); return; }
  const t = e.target.closest('.player[data-id]'); if (t) choosePlayer(t.dataset.id);
});
$('#players').addEventListener('keydown', e => { const t = e.target.closest('.player[data-id]'); if (t && (e.key === 'Enter' || e.key === ' ') && e.target === t) { e.preventDefault(); choosePlayer(t.dataset.id); } });
function choosePlayer(id) { audio(); P = store.profile(id); if (!P) return; D.current = id; store.save(); renderHome(); music.refresh(); }

function editPlayer(p) {
  const isNew = !p;
  const draft = p ? { name: p.name, avatar: avatarKey(p.avatar), color: p.color } : { name: '', avatar: AVATARS[D.profiles.length % AVATARS.length][0], color: PCOL[D.profiles.length % PCOL.length] };
  let armed = false;
  const draw = () => {
    $('#panel').innerHTML = `<h2>${isNew ? 'New player' : 'Edit player'}</h2>
      <h3><label for="pname">Name</label></h3><input type="text" id="pname" maxlength="24" value="${esc(draft.name)}" autocomplete="off">
      <h3>Pick an animal</h3><div class="avs" id="avs">${AVATARS.map(([k, n]) => `<button data-a="${k}" class="${k === draft.avatar ? 'on' : ''}" aria-label="${n}" title="${n}">${avatar({ avatar: k, color: draft.color })}</button>`).join('')}</div>
      <h3>Pick a colour</h3><div class="seg" id="cols">${PCOL.map(c => `<button class="sw8${c === draft.color ? ' on' : ''}" style="--sc:${c}" data-c="${c}" aria-label="Colour"></button>`).join('')}</div>
      <div class="foot">${isNew ? '<button class="btn s" id="pcancel">Cancel</button>' : `<button class="btn danger" id="pdel">${armed ? 'Tap again to delete' : 'Delete player'}</button>`}<button class="btn" id="psave">Save</button></div>`;
    const nm = $('#pname'); nm.addEventListener('input', () => { draft.name = nm.value; });
    $('#avs').onclick = e => { const b = e.target.closest('[data-a]'); if (b) { draft.avatar = b.dataset.a; draw(); } };
    $('#cols').onclick = e => { const b = e.target.closest('[data-c]'); if (b) { draft.color = b.dataset.c; draw(); } };
    $('#psave').onclick = () => {
      const name = draft.name.trim() || 'Player';
      if (isNew) store.addProfile(name, draft.avatar, draft.color); else Object.assign(p, { name, avatar: draft.avatar, color: draft.color });
      store.save(); closeSheet(); renderWho();
    };
    if (isNew) $('#pcancel').onclick = closeSheet;
    else $('#pdel').onclick = () => { if (!armed) { armed = true; draw(); return; } store.removeProfile(p.id); closeSheet(); renderWho(); };
  };
  draw(); openSheet(); setTimeout(() => $('#pname').focus(), 30);
}

/* ---------- lobby ---------- */
function renderHome() {
  stopPlay();
  $('#me').innerHTML = `${avatar(P, 64)}<span>Hi, ${esc(P.name)}!</span>`;
  $('#games').innerHTML = GAMES.map(g => {
    const s = store.gameState(P, g, COMMON_DEF), def = g.levels[s.level - 1];
    return `<button class="game" data-g="${g.id}"><div class="art">${g.art()}</div><div class="tx"><h2>${g.title}</h2><p>${g.tag}</p>
      <div class="meta"><span>Level ${s.level}: ${def.name}</span><span>${Math.round(lv.progress(s, s.level, def) * 100)}%</span></div>
      <div class="meter"><i style="width:${lv.progress(s, s.level, def) * 100}%"></i></div></div></button>`;
  }).join('');
  show('home');
}
$('#games').addEventListener('click', e => { const b = e.target.closest('button.game'); if (b) openGame(GAMES.find(g => g.id === b.dataset.g)); });
$('#switch').addEventListener('click', renderWho);
$('#playerSet').addEventListener('click', () => openSettings(false));

/* ---------- levels ---------- */
function openGame(g) { G = g; gs = store.gameState(P, g, COMMON_DEF); renderLevels(); }
const reachable = i => i <= gs.unlocked || P.settings.freeLevels;
function renderLevels() {
  stopPlay();
  $('#lvTitle').textContent = G.title; $('#lvTag').textContent = G.tag;
  $('#lvls').innerHTML = G.levels.map((d, i) => {
    const n = i + 1, ok = reachable(n), done = lv.mastered(gs, n, d) || n < gs.unlocked;
    return `<button class="lv${n === gs.level ? ' on' : ''}${ok ? '' : ' locked'}" data-l="${n}" ${ok ? '' : 'aria-disabled="true"'}>
      <span class="n">Level ${n}</span><h3>${d.name}</h3><p>${d.desc}</p>
      ${ok ? `<div class="meter"><i style="width:${lv.progress(gs, n, d) * 100}%"></i></div>` : ''}
      ${!ok ? `<span class="lk">${ICON.lock}</span>` : done ? '<span class="star">Mastered</span>' : ''}</button>`;
  }).join('');
  show('levels', G.theme);
}
$('#lvls').addEventListener('click', e => { const b = e.target.closest('.lv'); if (!b) return; const n = +b.dataset.l; if (!reachable(n)) return; gs.level = n; store.save(); renderLevels(); });
$('#lvls').addEventListener('dblclick', e => { if (e.target.closest('.lv:not(.locked)')) startPlay(); });
$('#lvBack').addEventListener('click', renderHome);
$('#lvSet').addEventListener('click', () => openSettings(true));
$('#lvPlay').addEventListener('click', startPlay);

/* ---------- play ---------- */
function pick(exclude = []) {
  const def = G.levels[gs.level - 1], [a, b] = def.range, all = [];
  for (let n = a; n <= b; n++) if (!exclude.includes(n)) all.push(n);
  if (!all.length) return a;
  const weak = lv.weak(gs, gs.level, def).filter(n => all.includes(n));
  const pool = weak.length && Math.random() < .5 ? weak : all;
  return pool[Math.floor(Math.random() * pool.length)];
}
function hud(items) { $('#hud').innerHTML = items.map(([l, v, c]) => `<span class="pill" style="--dot:${c}"><i></i>${l} ${v}</span>`).join(''); }
function levelChip() { const def = G.levels[gs.level - 1]; $('#plLevel').textContent = `Level ${gs.level} · ${Math.round(lv.progress(gs, gs.level, def) * 100)}%`; }
function party(text, words) {
  const sc = $('#scene'), b = document.createElement('div'); b.className = 'ban'; b.textContent = text; sc.append(b); setTimeout(() => b.remove(), 2300);
  const cols = ['#ff5d5d', '#ff9f1c', '#1fb35a', '#3a86ff', '#8f5bff', '#ff4fa3', '#ffd23f'];
  for (let j = 0; j < 36; j++) { const c = document.createElement('i'); c.className = 'cf'; c.style.left = Math.random() * 100 + '%'; c.style.background = cols[j % cols.length]; c.style.animationDelay = Math.random() * .5 + 's'; c.style.setProperty('--dx', (Math.random() * 120 - 60) + 'px'); sc.append(c); setTimeout(() => c.remove(), 2500); }
  sfx.party(); if (words) setTimeout(() => speech.say(words), 600);
}
function record(n, ok) {
  const def = G.levels[gs.level - 1];
  lv.record(gs, gs.level, n, ok); store.save(); levelChip();
  if (!ok || !lv.mastered(gs, gs.level, def)) return;
  if (gs.level < G.levels.length && gs.unlocked <= gs.level) { gs.unlocked = gs.level + 1; store.save(); setTimeout(levelUp, 900); }
  else if (gs.level === G.levels.length && !gs.done[gs.level]) { gs.done[gs.level] = true; store.save(); setTimeout(() => modal(`<div class="ellie">${ellieSVG()}</div><p class="big">Champion!</p><p>${esc(P.name)} mastered every level of ${G.title}!</p><div class="row"><button class="btn" data-m="close">Keep playing</button></div>`, { close: closeModal }), 900); }
}
function levelUp() {
  const next = G.levels[gs.level];
  sfx.levelup(); speech.say(['level_up']);
  const go = () => { closeModal(); gs.level += 1; store.save(); startPlay(); };
  if (P.settings.autoLevel) modal(`<div class="ellie">${ellieSVG()}</div><p class="big">Level up!</p><p>On to level ${gs.level + 1}: <b>${next.name}</b>. ${next.desc}.</p><div class="row"><button class="btn" data-m="go">Let's go!</button></div>`, { go });
  else modal(`<div class="ellie">${ellieSVG()}</div><p class="big">Level ${gs.level} mastered!</p><p>Level ${gs.level + 1}, <b>${next.name}</b>, is open now.</p><div class="row"><button class="btn" data-m="go">Try level ${gs.level + 1}</button><button class="btn s" data-m="stay">Stay here</button></div>`, { go, stay: closeModal });
}
function micStatus(s) { music.setListening(s === 'listening' || s === 'loading'); const m = $('#mic'); m.hidden = s === 'off'; m.dataset.s = s; m.innerHTML = `${ICON.mic}<span>${MIC[s] || ''}</span>`; m.title = s === 'nomodel' ? 'Run scripts/fetch-model.sh to download the speech model' : ''; }
let heardT = null;
function onSpoken(n) {
  const ok = input.spoken(n), h = $('#heard');
  if (ok === null) return;
  h.textContent = `I heard ${n}`; h.className = 'heard on ' + (ok ? 'ok' : 'no');
  clearTimeout(heardT); heardT = setTimeout(() => { h.className = 'heard'; }, 1600);
}
function startPlay() {
  stopPlay(); audio();
  const def = G.levels[gs.level - 1];
  $('#plTitle').textContent = G.title; levelChip(); $('#hud').innerHTML = '';
  show('play', G.theme);
  paused = false; $('#pauseOv').hidden = true;
  const ctx = {
    stage: $('#stage'), level: def, opts: gs.opts, avatar: avatarSrc(P.avatar),
    font: () => numberFont(P.settings.fonts),
    say: parts => speech.say(parts), sfx, hud, party, pick,
    record: (n, ok) => record(n, ok),
    targetsChanged: () => input.hints(),
  };
  inst = G.create(ctx);
  if (location.search.includes('test')) window.__inst = inst;
  input.setGame(inst, gs.opts);
  if (gs.opts.voice) voice.start(def.range[1], onSpoken, micStatus); else micStatus('off');
}
function stopPlay() {
  if (!inst) return;
  voice.stop(); speech.stop(); input.setGame(null);
  inst.destroy(); inst = null; $('#stage').innerHTML = '';
  $('#scene').querySelectorAll('.ban,.cf').forEach(e => e.remove());
}
function setPause(b) { if (!inst) return; paused = b; $('#pauseOv').hidden = !b; if (b) speech.stop(); }
$('#plBack').addEventListener('click', renderLevels);
$('#plPause').addEventListener('click', () => setPause(!paused));
$('#resume').addEventListener('click', () => setPause(false));
$('#plSet').addEventListener('click', () => openSettings(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) setPause(true); });

let last = 0;
function frame(ts) {
  const dt = Math.min(.1, (ts - last) / 1000 || 0); last = ts;
  if (inst) inst.frame(dt, paused || sheetOpen());
  requestAnimationFrame(frame);
}

/* ---------- settings ---------- */
function optHTML(o, obj, scope) {
  const v = obj[o.key];
  let body = '';
  if (o.type === 'toggle') return `<div class="tog"><span id="l-${scope}${o.key}">${o.label}</span><button class="sw" role="switch" data-s="${scope}" data-k="${o.key}" aria-checked="${!!v}" aria-labelledby="l-${scope}${o.key}"></button></div>`;
  if (o.type === 'seg') body = `<div class="seg">${o.choices.map(([cv, l]) => `<button data-s="${scope}" data-k="${o.key}" data-v="${cv}" class="${String(cv) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  if (o.type === 'swatch') body = `<div class="seg">${o.choices.map(([cv, l, c]) => `<button class="sw8${String(cv) === String(v) ? ' on' : ''}" style="--sc:${c}" data-s="${scope}" data-k="${o.key}" data-v="${cv}" aria-label="${l}"></button>`).join('')}</div>`;
  if (o.type === 'chips') body = `<div class="chips">${o.choices.map(([cv, l, art]) => `<button data-s="${scope}" data-k="${o.key}" data-m="${cv}" class="${(v || []).includes(cv) ? 'on' : ''}" aria-pressed="${(v || []).includes(cv)}">${art}<span>${l}</span></button>`).join('')}</div>`;
  return `<h3>${o.label}</h3>${body}${o.note ? `<p class="note">${o.note}</p>` : ''}`;
}
let snapshot = '', inGame = false;
function openSettings(withGame) {
  inGame = withGame && !!G;
  snapshot = JSON.stringify(inGame ? gs.opts : {});
  const sample = FONTS.map(([f]) => `<span style="font-family:'${f}'">7</span>`).join('');
  $('#panel').innerHTML = `<h2>Settings</h2>
    ${inGame ? `<h4>${G.title}</h4>${COMMON.filter(o => !G.common || G.common.includes(o.key)).map(o => optHTML(o, gs.opts, 'g')).join('')}${G.options.map(o => optHTML(o, gs.opts, 'g')).join('')}` : ''}
    <h4>For ${esc(P.name)}, in every game</h4>${PLAYER_OPTS.map(o => optHTML(o, P.settings, 'p')).join('')}
    <p class="note">The number fonts:</p><div class="fontrow">${sample}</div>
    ${updSettingsHTML()}
    <div class="foot">${inGame ? '<button class="btn s" id="resetLv">Reset this game’s progress</button>' : '<span></span>'}<button class="btn" id="done">Done</button></div>`;
  openSheet();
  $('#done').onclick = closeSettings;
  updNote();
  const rl = $('#resetLv');
  if (rl) rl.onclick = () => { if (rl.dataset.armed) { Object.assign(gs, { level: 1, unlocked: 1, mastery: {}, done: {} }); store.save(); closeSettings(true); } else { rl.dataset.armed = 1; rl.textContent = 'Tap again to reset'; } };
}
$('#panel').addEventListener('click', e => {
  const b = e.target.closest('[data-k]'); if (!b) return;
  const obj = b.dataset.s === 'g' ? gs.opts : P.settings, k = b.dataset.k;
  if (b.classList.contains('sw')) { obj[k] = !obj[k]; b.setAttribute('aria-checked', obj[k]); }
  else if (b.dataset.m !== undefined) {
    const list = new Set(obj[k] || []), m = b.dataset.m;
    if (list.has(m)) { if (list.size === 1) return; list.delete(m); } else list.add(m);
    obj[k] = [...list]; b.classList.toggle('on', list.has(m)); b.setAttribute('aria-pressed', list.has(m));
  } else if (b.dataset.v !== undefined) {
    const raw = b.dataset.v; obj[k] = /^-?\d+$/.test(raw) ? +raw : raw;
    b.parentElement.querySelectorAll('[data-k]').forEach(x => x.classList.toggle('on', x === b));
  }
  if (k === 'music') music.refresh();
  store.save();
});
function closeSettings(force) {
  closeSheet(); store.save();
  const changed = force === true || (inGame && JSON.stringify(gs.opts) !== snapshot);
  if (document.body.dataset.screen === 'play' && changed) startPlay();
  else if (document.body.dataset.screen === 'levels') renderLevels();
  else if (document.body.dataset.screen === 'home') renderHome();
}
function openSheet() { $('#sheet').hidden = false; }
function closeSheet() { $('#sheet').hidden = true; }
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') ($('#done') ? closeSettings() : closeSheet()); });

function modal(html, handlers) {
  $('#modalBox').innerHTML = html; $('#modal').hidden = false;
  $('#modalBox').onclick = e => { const b = e.target.closest('[data-m]'); if (b && handlers[b.dataset.m]) handlers[b.dataset.m](); };
  setTimeout(() => { const f = $('#modalBox [data-m]'); if (f) f.focus(); }, 30);
}
function closeModal() { $('#modal').hidden = true; }

/* ---------- app updates (AppImage only; see updater.js) ---------- */
const UPD = window.native && window.native.updates;
let U = { state: 'unsupported' };
const UPD_MODES = [['auto', 'Install automatically'], ['ask', 'Ask first'], ['off', 'Don’t check']];
function updSettingsHTML() {
  if (!UPD) return '';
  const a = store.appSettings();
  return `<h4>Updates, for everyone on this computer</h4>
    <div class="seg" id="updMode">${UPD_MODES.map(([v, l]) => `<button data-u="${v}" class="${a.updates === v ? 'on' : ''}">${l}</button>`).join('')}</div>
    <p class="note" id="updNote"></p>
    <div class="updrow"><button class="btn s" id="updCheck">Check now</button></div>
    <h3><label for="updUrl">Update source (optional)</label></h3>
    <input type="text" id="updUrl" value="${esc(a.updateUrl)}" placeholder="This project’s GitHub releases" autocomplete="off" spellcheck="false">
    <p class="note">Leave empty for the usual releases. Or give a GitHub repository, or a web folder holding latest-linux.yml.</p>`;
}
function updText() {
  const v = U.version, cur = U.current ? `You have version ${U.current}.` : '';
  switch (U.state) {
    case 'unsupported': return `Updates work in the AppImage version of the app. ${cur}`;
    case 'checking': return 'Checking for updates…';
    case 'current': return `${cur} That’s the newest.`;
    case 'available': return `Version ${v} is available. ${cur}`;
    case 'downloading': return `Downloading version ${v}… ${U.percent || 0}%`;
    case 'ready': return `Version ${v} is downloaded. It installs when the app closes, or use “Restart to update” in the corner.`;
    case 'error': return `Couldn’t update: ${U.message || 'unknown problem'}`;
    default: return cur;
  }
}
function updNote() { const n = $('#updNote'); if (n) n.textContent = updText(); const c = $('#updCheck'); if (c) c.disabled = ['checking', 'downloading', 'ready', 'unsupported'].includes(U.state); }
// The little button in the corner: only when there's something to do.
function updButton() {
  const b = $('#upd'), s = U.state;
  b.hidden = !(s === 'available' || s === 'downloading' || s === 'ready' || (s === 'error' && U.version));
  b.disabled = s === 'downloading';
  b.dataset.s = s;
  b.innerHTML = `${ICON.download}<span>${s === 'ready' ? 'Restart to update' : s === 'downloading' ? `Updating… ${U.percent || 0}%` : s === 'error' ? 'Update didn’t finish' : 'New version'}</span>`;
}
function updStatus(s) { U = s || { state: 'unsupported' }; updButton(); updNote(); }
$('#upd').addEventListener('click', () => {
  const v = esc(U.version || '');
  if (U.state === 'ready') modal(`<div class="ellie">${ellieSVG()}</div><p class="big">Ready to update</p><p>Version ${v} is downloaded. Restart now to start using it? Everyone’s progress is saved.</p><div class="row"><button class="btn" data-m="go">Restart now</button><button class="btn s" data-m="later">Later</button></div>`,
    { go: () => { closeModal(); store.flush(true); UPD.install(); }, later: closeModal });
  else if (U.state === 'available') modal(`<div class="ellie">${ellieSVG()}</div><p class="big">New version</p><p>Version ${v} is available (you have ${esc(U.current || '')}). Download it now? You can keep playing while it downloads.</p><div class="row"><button class="btn" data-m="go">Update</button><button class="btn s" data-m="later">Not now</button></div>`,
    { go: () => { closeModal(); UPD.download(); }, later: closeModal });
  else if (U.state === 'error') modal(`<p class="big">Update didn’t finish</p><p>${esc(U.message || '')}</p><div class="row"><button class="btn" data-m="go">Try again</button><button class="btn s" data-m="later">Not now</button></div>`,
    { go: () => { closeModal(); UPD.download(); }, later: closeModal });
});
$('#panel').addEventListener('click', e => {
  if (!UPD) return;
  const m = e.target.closest('[data-u]');
  if (m) {
    const a = store.appSettings(); a.updates = m.dataset.u; store.flush();
    $('#updMode').querySelectorAll('[data-u]').forEach(x => x.classList.toggle('on', x === m));
    if (a.updates === 'auto' && U.state === 'available') UPD.download();
    else if (a.updates !== 'off' && ['idle', 'disabled'].includes(U.state)) UPD.check({ mode: a.updates, url: a.updateUrl });
  }
  if (e.target.id === 'updCheck') { const a = store.appSettings(); store.flush(); UPD.check({ mode: a.updates, url: a.updateUrl }); }
});
$('#panel').addEventListener('change', e => { if (e.target.id === 'updUrl') { store.appSettings().updateUrl = e.target.value.trim(); store.flush(); } });

/* ---------- keyboard ---------- */
addEventListener('keydown', e => {
  if (!$('#modal').hidden) return;
  if (!$('#sheet').hidden) { if (e.key === 'Escape') ($('#done') ? closeSettings() : closeSheet()); return; }
  if (e.target.tagName === 'INPUT') return;
  const scr = document.body.dataset.screen;
  if (scr === 'play') {
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); if (paused) setPause(false); input.press(e.key); }
    else if (e.key === ' ') { e.preventDefault(); setPause(!paused); }
    else if (e.key === 'Backspace') input.reset();
    else if (e.key === 'Escape') renderLevels();
  } else if (scr === 'levels') {
    if (e.key === 'Enter' && e.target === document.body) startPlay();
    if (e.key === 'Escape') renderHome();
  }
});

/* ---------- boot ---------- */
(async () => {
  D = await store.load();
  setSoundGetter(() => !P || P.settings.sound);
  music.setMusicGetter(() => { const p = P || (D.current && store.profile(D.current)); return !p || p.settings.music !== false; });
  const wake = () => { audio(); music.kick(); };
  addEventListener('pointerdown', wake); addEventListener('keydown', wake);
  speech.setSpeakGetter(() => !P || P.settings.speakOut);
  input.initInput({ pad: $('#pad'), typed: $('#typed'), buf: $('#buf'), clear: $('#clr') }, () => !!inst && !paused && !sheetOpen());
  $('#brand').innerHTML = `${ellieSVG()}<span>Ellie's Learning Games</span>`;
  $('#logo').innerHTML = ellieSVG();
  for (const [id, ic] of [['#lvBack', 'back'], ['#plBack', 'back'], ['#lvSet', 'gear'], ['#plSet', 'gear'], ['#plPause', 'pause']]) $(id).innerHTML = ICON[ic];
  if (UPD) { UPD.onStatus(updStatus); UPD.status().then(updStatus).catch(() => {}); }
  await Promise.all([preloadFonts(), speech.initSpeech(), music.initMusic()]);
  const p = D.current && store.profile(D.current);
  if (p) { P = p; renderHome(); } else renderWho();
  requestAnimationFrame(frame);
})();
