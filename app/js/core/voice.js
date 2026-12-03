// Offline speech recognition with Vosk (vendor/vosk.js, model in models/).
// The recognizer is limited to number words, which makes it far more reliable with a child's voice.
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export const MODEL_URL = 'models/vosk-model-small-en-us.tar.gz';

export function wordsFor(max) {
  const w = ONES.slice(0, Math.min(max, 19) + 1);
  for (let t = 2; t * 10 <= max && t < 10; t++) w.push(TENS[t]);
  return w;
}
export function parseNumbers(text) {
  const out = []; let cur = null;
  for (const tok of text.toLowerCase().split(/\s+/)) {
    const o = ONES.indexOf(tok), t = TENS.indexOf(tok);
    if (t >= 2) { if (cur != null) out.push(cur); cur = t * 10; }
    else if (o >= 0) {
      if (cur != null && cur >= 20 && cur % 10 === 0 && o > 0 && o < 10) { out.push(cur + o); cur = null; }
      else { if (cur != null) out.push(cur); cur = o; }
    } else if (cur != null) { out.push(cur); cur = null; }
  }
  if (cur != null) out.push(cur);
  return out;
}

let model = null, loading = null, rec = null, ac = null, stream = null, node = null, src = null;
let muted = false, onNum = null, onStat = null, words = [], maxN = 20, emitted = 0;

async function getModel() {
  if (model) return model;
  loading ||= (async () => {
    const r = await fetch(MODEL_URL, { method: 'HEAD' }).catch(() => null);
    if (!r || !r.ok) throw new Error('nomodel');
    if (!window.Vosk) await new Promise((ok, bad) => { const sc = document.createElement('script'); sc.src = 'vendor/vosk.js'; sc.onload = ok; sc.onerror = () => bad(new Error('nomodel')); document.head.append(sc); });
    model = await window.Vosk.createModel(new URL(MODEL_URL, location.href).href);
    return model;
  })();
  try { return await loading; } catch (e) { loading = null; throw e; }
}

function handle(text, final) {
  const toks = text.trim().split(/\s+/).filter(t => t && t !== '[unk]');
  let nums = parseNumbers(toks.join(' '));
  if (!final && nums.length) {
    // Don't act on "six" while the child may still be saying "sixteen".
    const lastTok = toks[toks.length - 1];
    const extendable = words.some(w => w !== lastTok && w.startsWith(lastTok)) || (TENS.includes(lastTok) && maxN > TENS.indexOf(lastTok) * 10);
    if (extendable) nums = nums.slice(0, -1);
  }
  const fresh = nums.slice(emitted);
  emitted += fresh.length;
  if (final) emitted = 0;
  fresh.forEach(n => onNum && onNum(n));
}

export async function start(max, onNumber, onStatus) {
  stop();
  onNum = onNumber; onStat = onStatus; maxN = max; emitted = 0;
  onStat('loading');
  try {
    const m = await getModel();
    if (onNum !== onNumber) return; // stopped while loading
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 }, video: false });
    if (onNum !== onNumber) { stream.getTracks().forEach(t => t.stop()); stream = null; return; }
    ac = new AudioContext();
    words = wordsFor(max);
    rec = new m.KaldiRecognizer(ac.sampleRate, JSON.stringify([...words, '[unk]']));
    let lastPartial = '', seen = 0;
    rec.on('result', msg => { lastPartial = ''; seen = 0; handle(msg.result.text || '', true); });
    rec.on('partialresult', msg => {
      const p = msg.result.partial || '';
      if (!p) return;
      if (p === lastPartial) seen++; else { lastPartial = p; seen = 1; }
      if (seen === 2) handle(p, false);
    });
    src = ac.createMediaStreamSource(stream);
    node = ac.createScriptProcessor(4096, 1, 1);
    node.onaudioprocess = e => { if (muted) return; try { rec.acceptWaveform(e.inputBuffer); } catch (_) { /* ignore */ } };
    src.connect(node); node.connect(ac.destination);
    onStat('listening');
  } catch (e) {
    console.warn('voice', e);
    if (onNum === onNumber) onStat(e.message === 'nomodel' ? 'nomodel' : e.name === 'NotAllowedError' ? 'denied' : 'error');
  }
}
export function stop() {
  try { node && node.disconnect(); src && src.disconnect(); } catch (e) { /* ignore */ }
  if (stream) stream.getTracks().forEach(t => t.stop());
  try { ac && ac.close(); } catch (e) { /* ignore */ }
  try { rec && rec.remove(); } catch (e) { /* ignore */ }
  node = src = stream = ac = rec = null;
  const s = onStat; onNum = null; onStat = null;
  if (s) s('off');
}
// While the app itself is talking, stop listening so it doesn't hear its own "seven".
let unmuteTimer = null;
export function setMuted(b) {
  clearTimeout(unmuteTimer);
  if (b) muted = true; else unmuteTimer = setTimeout(() => { muted = false; }, 350);
}
