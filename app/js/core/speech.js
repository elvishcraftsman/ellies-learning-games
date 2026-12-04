// Speaking to the child. Uses pre-recorded clips from voice/ when present (made by
// scripts/make-voice.sh with Piper), otherwise the system voice via speech-dispatcher.
import { setMuted as muteMic } from './voice.js';
import { duck } from './music.js';
const setMuted = b => { muteMic(b); duck(b); };

export const PHRASES = {
  oh_no: 'Oh no!', that_was: 'That was', hooray: 'Hooray!', numbers_saved: 'numbers saved!',
  planets: 'planets!', level_up: 'Level up!', great: 'Great job!', find: 'Find',
  too_many: 'Too many!', not_enough: 'Not enough!', how_many: 'How many?', count_together: 'Let\'s count them together.',
  ships_loaded: 'ships loaded!', buckets_filled: 'buckets filled!',
};
let clips = null, enabled = () => true, cur = null, seq = 0;
export const setSpeakGetter = f => { enabled = f; };
export async function initSpeech() {
  try { const r = await fetch('voice/manifest.json'); if (r.ok) clips = new Set(await r.json()); } catch (e) { clips = null; }
}
const key = p => typeof p === 'number' ? 'n' + p : p;
const text = p => typeof p === 'number' ? String(p) : (PHRASES[p] || p);

export function stop() {
  seq++;
  if (cur) { cur.pause(); cur = null; }
  try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) { /* ignore */ }
  setMuted(false);
}
export function say(parts) {
  if (!enabled()) return;
  parts = [].concat(parts);
  stop();
  const my = seq;
  if (clips && parts.every(p => clips.has(key(p)))) {
    setMuted(true);
    const next = i => {
      if (my !== seq) return;
      if (i >= parts.length) { cur = null; setMuted(false); return; }
      const a = new Audio(`voice/${key(parts[i])}.wav`); cur = a;
      a.onended = () => next(i + 1); a.onerror = () => next(i + 1);
      a.play().catch(() => next(i + 1));
    };
    next(0);
    return;
  }
  try {
    if (!window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(parts.map(text).join(' '));
    u.rate = .9; u.pitch = 1.15;
    setMuted(true);
    const done = () => { if (my === seq) setMuted(false); };
    u.onend = done; u.onerror = done;
    setTimeout(done, 4000);
    speechSynthesis.speak(u);
  } catch (e) { setMuted(false); }
}
