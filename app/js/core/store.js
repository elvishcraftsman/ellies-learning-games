// Saves players and progress: a JSON file in the app's data folder under Electron,
// localStorage when the web build runs in a plain browser.
const KEY = 'elliesLearningGames.data';
const native = window.native || null;
let data = null, timer = null;

export async function load() {
  let raw = null;
  try { raw = native ? await native.load() : JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { raw = null; }
  data = raw && typeof raw === 'object' && Array.isArray(raw.profiles) ? raw : { version: 1, current: null, profiles: [] };
  return data;
}
export const get = () => data;
export function save() { clearTimeout(timer); timer = setTimeout(flush, 250); }
export function flush(sync = false) {
  clearTimeout(timer);
  const s = JSON.stringify(data);
  try {
    if (native) sync ? native.saveSync(s) : native.save(s);
    else localStorage.setItem(KEY, s);
  } catch (e) { console.warn('save failed', e); }
}
addEventListener('beforeunload', () => flush(true));

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'p' + Date.now() + Math.random().toString(36).slice(2));
// App-wide settings (not per player). main.js reads `updates`/`updateUrl` from the data file too.
export const APP_DEFAULTS = { updates: 'auto', updateUrl: '' };
export const appSettings = () => (data.app = { ...APP_DEFAULTS, ...data.app });
export const PLAYER_DEFAULTS = { fonts: true, autoLevel: true, freeLevels: false, speakOut: true, sound: true, music: true };

export function addProfile(name, avatar, color) {
  const p = { id: uid(), name, avatar, color, settings: { ...PLAYER_DEFAULTS }, games: {} };
  data.profiles.push(p); save(); return p;
}
export function removeProfile(id) {
  data.profiles = data.profiles.filter(p => p.id !== id);
  if (data.current === id) data.current = null;
  save();
}
export function profile(id) {
  const p = data.profiles.find(x => x.id === id) || null;
  if (p) p.settings = { ...PLAYER_DEFAULTS, ...p.settings };
  return p;
}
// Per-player, per-game state: chosen level, highest unlocked level, options, mastery records.
export function gameState(p, game, commonDefaults) {
  const g = p.games[game.id] ||= { level: 1, unlocked: 1, opts: {}, mastery: {}, done: {} };
  g.opts = { ...commonDefaults, ...game.defaults, ...g.opts };
  g.level = Math.min(Math.max(1, g.level || 1), game.levels.length);
  g.unlocked = Math.min(Math.max(1, g.unlocked || 1), game.levels.length);
  g.done ||= {};
  return g;
}
