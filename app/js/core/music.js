// Background music. Uses your own tracks from music/ when music/manifest.json lists them
// (scripts/fetch-music.sh downloads a CC0 set), otherwise plays gentle built-in tunes.
// Music quietens while the app is speaking, and plays softer while the microphone is listening.
import { getAC } from './sfx.js';

// Built-in tunes: MIDI note numbers per eighth note (null = rest). Bass changes every 4 steps.
const SONGS = {
  home: { bpm: 100, wave: 'triangle',
    mel: [72, null, 76, null, 79, null, 76, null, 74, null, 72, null, 69, null, null, null, 72, null, 76, null, 79, null, 81, null, 79, null, 76, null, 74, null, null, null,
      76, null, 74, null, 72, null, 74, null, 76, null, 79, null, 76, null, null, null, 74, null, 72, null, 69, null, 72, null, 74, null, 72, null, null, null, null, null],
    bass: [48, 48, 45, 43, 48, 48, 45, 43, 45, 45, 43, 43, 41, 43, 48, 48] },
  rescue: { bpm: 108, wave: 'triangle',
    mel: [67, 71, 74, null, 72, 71, 69, null, 67, 69, 71, null, 74, null, null, null, 76, 74, 72, null, 71, 69, 67, null, 69, 71, 67, null, null, null, null, null,
      74, null, 76, 74, 72, null, 71, null, 69, 71, 72, null, 74, null, null, null, 72, 71, 69, null, 67, null, 69, 71, 67, null, null, null, null, null, null, null],
    bass: [43, 43, 48, 50, 43, 43, 48, 50, 48, 48, 43, 47, 48, 50, 43, 43] },
  rocket: { bpm: 84, wave: 'sine', echo: true,
    mel: [69, 72, 76, 81, 76, 72, 69, 72, 65, 69, 72, 77, 72, 69, 65, 69, 67, 71, 74, 79, 74, 71, 67, 71, 64, 68, 71, 76, 71, 68, 64, 68],
    bass: [45, 45, 41, 41, 43, 43, 40, 40] },
  crane: { bpm: 96, wave: 'square',
    mel: [60, null, 64, 67, null, 64, 60, null, 62, null, 65, 69, null, 65, 62, null, 64, null, 67, 72, null, 67, 64, null, 67, 65, 64, 62, 60, null, null, null],
    bass: [36, 36, 38, 38, 40, 40, 43, 36] },
  buckets: { bpm: 112, wave: 'triangle',
    mel: [72, 74, 76, null, 79, null, 76, null, 77, 76, 74, null, 72, null, null, null, 74, 76, 77, null, 81, null, 77, null, 79, 77, 76, 74, 72, null, null, null],
    bass: [48, 48, 53, 53, 55, 55, 48, 48] },
  maze: { bpm: 76, wave: 'sine', echo: true,
    mel: [62, null, null, 65, null, null, 69, null, 67, null, null, 65, null, null, 62, null, 64, null, null, 65, null, 67, null, null, 65, null, 64, null, 62, null, null, null],
    bass: [38, 38, 41, 41, 43, 43, 38, 38] },
};
const BASE = .07, FILE_VOL = .35;
let on = () => true, theme = null, manifest = null, el = null, timer = null, gain = null, echo = null, step = 0, next = 0, ducked = false, listening = false;

export const setMusicGetter = f => { on = f; };
export async function initMusic() {
  try { const r = await fetch('music/manifest.json'); if (r.ok) manifest = await r.json(); } catch (e) { manifest = null; }
}
const level = () => (ducked ? .3 : 1) * (listening ? .4 : 1);
function applyVolume() {
  if (el) el.volume = FILE_VOL * level();
  const ac = gain && getAC();
  if (gain && ac) gain.gain.setTargetAtTime(BASE * level(), ac.currentTime, .15);
}
export function duck(b) { ducked = b; applyVolume(); }
export function setListening(b) { listening = b; applyVolume(); }

function stopAll() {
  clearInterval(timer); timer = null;
  if (el) { el.pause(); el = null; }
  if (gain) { const g = gain, ac = getAC(); if (ac) g.gain.setTargetAtTime(0, ac.currentTime, .2); setTimeout(() => g.disconnect(), 1200); gain = null; echo = null; }
}
export function play(t) {
  if (t === theme && (el || timer || !on())) return;
  theme = t; stopAll();
  if (!on() || !t) return;
  const file = manifest && manifest[t];
  if (file) {
    el = new Audio(`music/${file}`); el.loop = true; applyVolume();
    el.play().catch(() => { /* waits for the first click; kick() retries */ });
    return;
  }
  const ac = getAC(), song = SONGS[t] || SONGS.home;
  if (!ac) return;
  gain = ac.createGain(); gain.gain.value = 0; gain.connect(ac.destination);
  if (song.echo) { echo = ac.createDelay(); echo.delayTime.value = 60 / song.bpm * .75; const fb = ac.createGain(); fb.gain.value = .35; echo.connect(fb).connect(echo); echo.connect(gain); }
  applyVolume();
  step = 0; next = ac.currentTime + .1;
  const len = 60 / song.bpm / 2;
  timer = setInterval(() => {
    if (ac.state !== 'running') { next = ac.currentTime + .1; return; }
    while (next < ac.currentTime + .3) {
      const m = song.mel[step % song.mel.length];
      if (m != null) note(ac, m, next, len * 1.6, song.wave, .5);
      if (step % 4 === 0) note(ac, song.bass[(step / 4 | 0) % song.bass.length], next, len * 3.6, 'sine', .55);
      step++; next += len;
    }
  }, 60);
}
function note(ac, midi, t, d, type, v) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = 440 * 2 ** ((midi - 69) / 12);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + d);
  o.connect(g); g.connect(gain); if (echo) g.connect(echo);
  o.start(t); o.stop(t + d + .05);
}
// Call after a setting change, or on the first click (browsers hold sound until then).
export function refresh() { const t = theme; theme = null; play(t); }
export function kick() { if (el && el.paused && on()) el.play().catch(() => {}); }
