// Turns keypad taps, keyboard digits and spoken numbers into answers for the current game.
// A game only has to say which numbers are answerable right now (targets()) and handle
// answer(n) / wrong(n).
import { KC } from './art.js';

let game = null, buf = '', pend = null, bufT = null, hintOn = false, els = {}, keys = {}, canInput = () => true;

export function initInput(e, can) {
  els = e; canInput = can;
  e.pad.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(d => `<button class="k" data-d="${d}" style="--kc:${KC[d]}" aria-label="${d}">${d}</button>`).join('');
  e.pad.querySelectorAll('.k').forEach(k => { keys[k.dataset.d] = k; k.addEventListener('click', () => digit(k.dataset.d)); });
  e.clear.addEventListener('click', reset);
}
export function setGame(g, opts = {}) { game = g; hintOn = !!opts.hint; els.typed.hidden = !(g && g.twoDigit); reset(); }
export function reset() { buf = ''; clearTimeout(pend); pend = null; clearTimeout(bufT); show(); hints(); }
function show() { els.buf.textContent = buf ? buf + '_' : ''; }
function flash(d, c) {
  const k = keys[d]; if (!k) return;
  k.classList.remove('ok', 'no', 'dn'); void k.offsetWidth; k.classList.add(c);
  setTimeout(() => k.classList.remove(c), c === 'dn' ? 120 : 350);
}
export function press(d) { flash(d, 'dn'); digit(d); }

export function digit(d) {
  if (!game || !canInput()) return;
  const ts = game.targets();
  if (!ts.length) return;
  clearTimeout(pend); pend = null;
  buf += d;
  const ex = ts.find(n => String(n) === buf);
  const longer = ts.some(n => String(n).length > buf.length && String(n).startsWith(buf));
  if (ex !== undefined && !longer) { buf = ''; flash(d, 'ok'); game.answer(ex, 'key'); }
  else if (ex !== undefined) {
    flash(d, 'ok');
    pend = setTimeout(() => { pend = null; buf = ''; if (game && game.targets().includes(ex)) game.answer(ex, 'key'); show(); hints(); }, 900);
  } else if (longer) { clearTimeout(bufT); bufT = setTimeout(reset, 3000); }
  else { const n = +buf; buf = ''; flash(d, 'no'); game.wrong(n, 'key'); }
  show(); hints();
}
// Returns true if the spoken number was right, false if wrong, null if nothing was waiting.
export function spoken(n) {
  if (!game || !canInput()) return null;
  const ts = game.targets();
  if (!ts.length) return null;
  reset();
  const d = String(n)[0], ok = ts.includes(n);
  flash(d, ok ? 'ok' : 'no');
  ok ? game.answer(n, 'voice') : game.wrong(n, 'voice');
  return ok;
}
export function hints() {
  const want = new Set();
  if (hintOn && game) for (const n of game.targets()) { const s = String(n); if (s.startsWith(buf) && s.length > buf.length) want.add(s[buf.length]); }
  for (const d in keys) keys[d].classList.toggle('hint', want.has(d));
}
