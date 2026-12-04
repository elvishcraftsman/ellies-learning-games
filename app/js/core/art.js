// Shared artwork: animal sprites, icons, card art and the digit colours.
const T = (x, y, n, d = 1) => { let s = `M${x} ${y}`; for (let i = 0; i < n; i++) s += `l2.5 ${4 * d}l2.5 ${-4 * d}`; return `<path d="${s}Z" fill="#fff"/>`; };
const E = (x, y, r = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="#1b1b1b"/><circle cx="${x + r * .3}" cy="${y}" r="${r * .5}" fill="#1b1b1b"/>`;
const U = (x, y, c) => `<g class="up" style="transform-origin:${x}px ${y}px">${c}</g>`;
const L = (x, y, c) => `<g class="lo" style="transform-origin:${x}px ${y}px">${c}</g>`;
const leg = (xs, y, h, w, c) => xs.map(x => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${c}"/>`).join('');

export const KC = ['#ff5d5d', '#ff9f1c', '#e6b800', '#1fb35a', '#2ec4b6', '#3a86ff', '#8f5bff', '#ff4fa3', '#c2410c', '#0f9bd7'];

export const AN = {
  croc: { n: 'Crocodile', b: `<path d="M20 50Q4 46 0 60Q12 61 22 58Z" fill="#2f7a2c"/>${leg([28, 66], 60, 12, 9, '#2f7a2c')}<ellipse cx="52" cy="52" rx="36" ry="13" fill="#3f9a3a"/><ellipse cx="52" cy="57" rx="30" ry="6" fill="#a8d36b"/><g fill="#2f7a2c"><circle cx="30" cy="41" r="3"/><circle cx="42" cy="39" r="3"/><circle cx="54" cy="39" r="3"/><circle cx="66" cy="40" r="3"/></g>` + L(82, 55, `<path d="M80 55L116 55L112 63L80 63Z" fill="#2f7a2c"/>${T(86, 55, 6, -1)}`) + U(82, 52, `<path d="M76 40Q100 39 118 46L118 52L80 53Z" fill="#3f9a3a"/>${T(86, 52, 6)}<circle cx="84" cy="38" r="7" fill="#3f9a3a"/>${E(85, 37, 4)}<circle cx="114" cy="45" r="1.3" fill="#1b1b1b"/>`) },
  shark: { n: 'Shark', b: `<path d="M16 46L2 28L10 46L2 64Z" fill="#5b7891"/><path d="M48 32L60 10L70 33Z" fill="#5b7891"/><path d="M10 46Q40 24 90 32Q110 36 118 46L88 52Q50 64 10 50Z" fill="#7a9ab3"/><ellipse cx="60" cy="54" rx="34" ry="6" fill="#e8f0f5"/><path d="M58 56L50 70L72 58Z" fill="#5b7891"/><path d="M78 40v10M83 40v10" stroke="#5b7891" stroke-width="2"/>` + L(90, 51, `<path d="M88 51L116 49L108 59L90 59Z" fill="#e8f0f5"/>${T(93, 51, 4, -1)}`) + U(90, 49, `${T(92, 48, 5)}${E(100, 40, 3.5)}`) },
  lion: { n: 'Lion', b: `<path d="M18 46Q4 44 8 28" stroke="#d99a2e" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="8" cy="27" r="5" fill="#a4521f"/>${leg([26, 38, 62, 74], 54, 18, 8, '#d99a2e')}<ellipse cx="50" cy="48" rx="34" ry="16" fill="#e8b04a"/><circle cx="88" cy="38" r="21" fill="#a4521f"/><circle cx="88" cy="38" r="22" fill="none" stroke="#8a4317" stroke-width="6" stroke-dasharray="5 4"/><circle cx="80" cy="22" r="5" fill="#e8b04a"/><circle cx="98" cy="22" r="5" fill="#e8b04a"/><circle cx="92" cy="40" r="14" fill="#f2c260"/>` + L(96, 49, `<path d="M93 48L107 48L104 56L96 56Z" fill="#7a1f1f"/>`) + U(96, 47, `${E(89, 34, 3.5)}${E(99, 34, 3.5)}<ellipse cx="100" cy="44" rx="8" ry="5" fill="#fbe3a8"/>${T(95, 48, 3)}<path d="M97 39h7l-3.5 4Z" fill="#5a2a10"/>`) },
  wolf: { n: 'Wolf', b: `<path d="M20 42Q2 34 0 52Q10 48 20 50Z" fill="#6f747e"/>${leg([26, 38, 58, 70], 54, 18, 8, '#6f747e')}<ellipse cx="46" cy="46" rx="30" ry="14" fill="#8a909b"/><ellipse cx="46" cy="52" rx="22" ry="6" fill="#d7dae0"/><path d="M68 44L74 26L92 30L96 46Z" fill="#8a909b"/><path d="M76 30L80 14L88 29Z" fill="#6f747e"/>` + L(94, 48, `<path d="M94 48L114 47L108 55L94 55Z" fill="#5b2525"/>`) + U(94, 46, `<path d="M82 28L96 32L118 40L116 46L94 47L80 40Z" fill="#8a909b"/>${T(98, 46, 3)}<circle cx="117" cy="41" r="2.5" fill="#1b1b1b"/>${E(92, 35, 3.5)}`) },
  trex: { n: 'T. rex', b: `<path d="M30 46Q12 52 0 68Q18 60 34 56Z" fill="#4e9a4e"/><path d="M40 52h14v18h6v4H40Z" fill="#3f8640"/><ellipse cx="50" cy="42" rx="24" ry="18" transform="rotate(-20 50 42)" fill="#5aaa5a"/><ellipse cx="56" cy="48" rx="12" ry="10" fill="#f1c75b"/><path d="M70 46l8 4-2 3" stroke="#3f8640" stroke-width="3" fill="none"/><path d="M58 30L72 22L76 38L62 42Z" fill="#5aaa5a"/>` + L(70, 34, `<path d="M68 34L112 34L106 43L72 43Z" fill="#3f8640"/>${T(78, 34, 6, -1)}`) + U(70, 32, `<path d="M64 14Q90 6 116 18L116 30L68 32Z" fill="#5aaa5a"/>${T(76, 30, 8)}${E(84, 18, 4)}<circle cx="112" cy="20" r="1.5" fill="#1b1b1b"/>`) },
  snake: { n: 'Snake', b: `<path d="M2 64Q18 46 34 62T66 62T96 50" stroke="#e0b02e" stroke-width="14" stroke-linecap="round" fill="none"/><path d="M2 64Q18 46 34 62T66 62T96 50" stroke="#3b7d3a" stroke-width="14" stroke-dasharray="5 9" fill="none"/>` + L(102, 50, `<ellipse cx="108" cy="52" rx="9" ry="4" fill="#c99a20"/><path d="M114 52h9l3-3M123 52l3 3" stroke="#d62828" stroke-width="1.8" fill="none" stroke-linecap="round"/>`) + U(100, 48, `<ellipse cx="106" cy="46" rx="13" ry="9" fill="#e0b02e"/>${E(108, 42, 3.5)}`) },
  bear: { n: 'Bear', b: `${leg([24, 38, 60, 74], 56, 16, 11, '#6a3f22')}<ellipse cx="48" cy="46" rx="34" ry="20" fill="#7d4e2c"/><circle cx="82" cy="20" r="6" fill="#6a3f22"/><circle cx="98" cy="20" r="6" fill="#6a3f22"/><circle cx="90" cy="34" r="16" fill="#7d4e2c"/>` + L(96, 46, `<path d="M96 45L112 45L108 53L98 53Z" fill="#5b2525"/>`) + U(96, 43, `${E(90, 29, 3.5)}<ellipse cx="104" cy="38" rx="10" ry="7" fill="#c99a6d"/>${T(98, 44, 3)}<circle cx="112" cy="35" r="3" fill="#2a1a10"/>`) },
};
export const sprite = k => `<svg viewBox="0 0 120 80" aria-hidden="true"><ellipse cx="60" cy="75" rx="44" ry="4" fill="#0003"/><g class="bod">${(AN[k] || AN.croc).b}</g></svg>`;

const I = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
export const ICON = {
  back: I('<path d="M15 5l-7 7 7 7"/>'),
  download: I('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
  pause: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="1.5" fill="currentColor"/><rect x="14" y="4" width="5" height="16" rx="1.5" fill="currentColor"/></svg>`,
  gear: I('<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2.4" fill="var(--card)"/><circle cx="16" cy="12" r="2.4" fill="var(--card)"/><circle cx="7" cy="18" r="2.4" fill="var(--card)"/>'),
  mic: I('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  speaker: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  lock: I('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  plus: I('<path d="M12 5v14M5 12h14"/>'),
  edit: I('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
  people: I('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.5a5 5 0 0 1 6 5"/>'),
};

export const ROCKET_ART = `<svg viewBox="0 0 160 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="160" height="110" fill="#14123a"/><g fill="#fff"><circle cx="20" cy="18" r="1.4"/><circle cx="60" cy="10" r="1"/><circle cx="140" cy="24" r="1.4"/><circle cx="118" cy="8" r="1"/><circle cx="90" cy="30" r="1"/><circle cx="34" cy="50" r="1"/></g><circle cx="128" cy="96" r="30" fill="#3a86ff" stroke="#14122b" stroke-width="3"/><circle cx="118" cy="88" r="5" fill="#2f6fd6"/><circle cx="36" cy="104" r="26" fill="#ff7a59" stroke="#14122b" stroke-width="3"/><path d="M36 80 Q60 20 112 40" stroke="#ffd23f" stroke-width="3" stroke-dasharray="4 6" fill="none"/><g transform="translate(92 34) rotate(60)"><path d="M-7 18Q0 32 7 18Z" fill="#ff8a00"/><path d="M-6 4L-13 18L-6 16ZM6 4L13 18L6 16Z" fill="#ef3b3b" stroke="#14122b" stroke-width="2"/><path d="M0 -18Q9 -8 7 4L6 17H-6L-7 4Q-9 -8 0 -18Z" fill="#f4f6fb" stroke="#14122b" stroke-width="2"/><circle cy="-2" r="3.4" fill="#7fd3ff" stroke="#14122b" stroke-width="1.6"/></g></svg>`;
export const LANTERN_ART = `<svg viewBox="0 0 160 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="160" height="110" fill="#1c1a2b"/><radialGradient id="lg"><stop offset="0" stop-color="#ffd86b" stop-opacity=".75"/><stop offset="1" stop-color="#ffd86b" stop-opacity="0"/></radialGradient><path d="M0 70H60V20H100V70H160V110H0Z" fill="#3a3550"/><path d="M60 70V20H100V70" fill="none" stroke="#585074" stroke-width="3"/><circle cx="80" cy="76" r="44" fill="url(#lg)"/><rect x="74" y="64" width="12" height="16" rx="3" fill="#ffcf4a" stroke="#14122b" stroke-width="2"/><path d="M77 64v-4h6v4" stroke="#14122b" stroke-width="2" fill="none"/><g font-family="Fredoka" font-size="16" fill="#fff" text-anchor="middle"><text x="30" y="96">4</text><text x="80" y="42">7</text><text x="130" y="96">2</text></g></svg>`;

// Ellie the elephant: three triangles. Face/trunk is an isosceles triangle with a top side of
// length a and two sides of 2a. Each ear is a 45-45-90 triangle with legs of a, its long side
// lying against the upper part of the face, right angle pointing out, raised by `lift` x a (0 = ears flush with the top of the face).
export function ellieTris(a = 1, lift = .12) {
  const h = Math.sqrt(4 * a * a - a * a / 4), T = [-a / 2, 0], R = [a / 2, 0], B = [0, h];
  const u = [(a / 2) / (2 * a), h / (2 * a)], hyp = a * Math.SQRT2;
  const P = [T[0] + u[0] * hyp, T[1] + u[1] * hyp], M = [(T[0] + P[0]) / 2, (T[1] + P[1]) / 2], n = [-u[1], u[0]];
  const ear = [T, P, [M[0] + n[0] * hyp / 2, M[1] + n[1] * hyp / 2]].map(([x, y]) => [x, y - lift * a]);
  return { face: [T, R, B], left: ear, right: ear.map(([x, y]) => [-x, y]) };
}
const ET = ellieTris(1), EP = [...ET.face, ...ET.left, ...ET.right];
export const ELLIE_BOX = (() => { const xs = EP.map(p => p[0]), ys = EP.map(p => p[1]); return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; })();
export const ELLIE_COL = { face: '#8a9cc6', ear: '#b9c7e6', line: '#1f2a37' };
const pts = p => p.map(([x, y]) => `${x.toFixed(4)},${y.toFixed(4)}`).join(' ');
export function ellieSVG(extra = '') {
  const pad = .12, b = ELLIE_BOX;
  return `<svg ${extra} viewBox="${b.x - pad} ${b.y - pad} ${b.w + 2 * pad} ${b.h + 2 * pad}" aria-hidden="true"><g stroke="${ELLIE_COL.line}" stroke-width=".07" stroke-linejoin="round"><polygon points="${pts(ET.left)}" fill="${ELLIE_COL.ear}"/><polygon points="${pts(ET.right)}" fill="${ELLIE_COL.ear}"/><polygon points="${pts(ET.face)}" fill="${ELLIE_COL.face}"/></g></svg>`;
}
export function drawEllie(g, cx, cy, size) {
  const k = size / ELLIE_BOX.h;
  g.save();
  g.translate(cx - (ELLIE_BOX.x + ELLIE_BOX.w / 2) * k, cy - (ELLIE_BOX.y + ELLIE_BOX.h / 2) * k); g.scale(k, k);
  g.lineJoin = 'round'; g.lineWidth = .08; g.strokeStyle = ELLIE_COL.line;
  for (const [poly, c] of [[ET.left, ELLIE_COL.ear], [ET.right, ELLIE_COL.ear], [ET.face, ELLIE_COL.face]]) {
    g.beginPath(); poly.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = c; g.fill(); g.stroke();
  }
  g.restore();
}
export const MAZE_ART = () => `<svg viewBox="0 0 160 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="160" height="110" fill="#1c1a2b"/><radialGradient id="lg"><stop offset="0" stop-color="#ffd86b" stop-opacity=".7"/><stop offset="1" stop-color="#ffd86b" stop-opacity="0"/></radialGradient><path d="M0 64H58V14H102V64H160V110H0Z" fill="#3b3552"/><path d="M0 64H58V14H102V64H160" fill="none" stroke="#6b5f94" stroke-width="5"/><circle cx="80" cy="74" r="46" fill="url(#lg)"/><g font-family="Fredoka" font-size="15" text-anchor="middle"><rect x="18" y="80" width="20" height="18" rx="4" fill="#f4d29a" stroke="#1f2a37" stroke-width="2"/><text x="28" y="94" fill="#1f2a37">4</text><rect x="70" y="20" width="20" height="18" rx="4" fill="#f4d29a" stroke="#1f2a37" stroke-width="2"/><text x="80" y="34" fill="#1f2a37">7</text><rect x="122" y="80" width="20" height="18" rx="4" fill="#f4d29a" stroke="#1f2a37" stroke-width="2"/><text x="132" y="94" fill="#1f2a37">2</text></g>${ellieSVG('x="64" y="58" width="32" height="34"')}<circle cx="92" cy="88" r="4" fill="#ffd23f" stroke="#1f2a37" stroke-width="1.5"/></svg>`;
