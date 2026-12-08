// Key Enviro Solutions: "Before Nine". Isometric People Scene, 1920×1080, 30 fps.
// World in metres: x runs down-right, y down-left, z up. The office is x∈[0,16], y∈[0,12]; the pavement is x∈[16.3,24].
import { iso, tri, C, TOPS, LEGS, W, H, onPlane, fillPoly, facet, phraseLayout, floorType, phraseBox, drawPerson, drawSeated, subtitle, mix, hex, clamp, lerp, seg, ss, eio, eo, hash, TAU } from './kit.js';
import { SCRIPT } from './script.js';

export const DUR = 31.5;
const KES = { blue: '#2F86B0', legs: '#2C3440' };
const ROOF = '#BCAE98', WALL = '#F3EADB', FLOOR = '#F2E5CE', PAVE = '#E6DDCC', ROAD = '#CFC5B3', WOOD = '#D8C29C', CHAIR = '#A7C2B2';

// ---------- timing ----------
const LID = { open0: 1.0, open1: 2.3, glide1: 3.3, close0: 26.4, close1: 27.3, shut: 28.2 };
const wallH = t => t < 2.3 ? lerp(3.2, 0.5, eio(seg(t, 1.4, 2.3))) : lerp(0.5, 3.2, eio(seg(t, 26.9, 27.9)));

// ---------- camera: translate and zoom only ----------
// keys: [time, target, k (px per metre), z]; a target is a point or a function of time (follow a worker)
const FOL = (i, dx = 0, dy = 0) => t => { const q = TEAM[i].r(t); return [q.x + dx, q.y + dy]; };
const MID = t => { let x = 0, y = 0; for (const m of TEAM) { const q = m.r(t); x += q.x / 4; y += q.y / 4; } return [x, y]; };
const TYPE = [11.0, 5.4];
const CAMS = [
  [0, [8.6, 6.4], 58, 0], [2.2, [9.2, 7.0], 62, 0],
  [3.0, FOL(1, 0, 0.2), 150, 0.9], [5.6, MID, 140, 0.9],
  [7.1, TYPE, 86, 0], [9.9, TYPE, 88, 0],
  [10.6, FOL(0, 0, 0), 170, 0.8], [11.5, FOL(0, 0, 0), 172, 0.8],
  [12.0, [11.4, 11.0], 165, 0.9], [12.9, [11.0, 11.1], 168, 0.9],
  [13.7, FOL(2, 0, 0), 160, 0.9], [15.9, [14.4, 1.9], 165, 0.9],
  [16.6, TYPE, 84, 0], [20.0, TYPE, 86, 0],
  [20.6, FOL(0, 0, 0), 165, 0.9], [21.2, FOL(0, 0, 0), 168, 0.9],
  [21.8, FOL(3, 0, 0), 165, 0.9], [23.2, FOL(3, 0, 0), 168, 0.9],
  [23.8, TYPE, 86, 0], [26.7, TYPE, 88, 0],
  [27.5, [14.0, 6.6], 54, 0], [28.6, [15.0, 6.6], 56, 0], [30.4, [17.4, 6.8], 62, 0],
];
export function camAt(t) {
  let i = 0; while (i < CAMS.length - 1 && t >= CAMS[i + 1][0]) i++;
  const a = CAMS[i], b = CAMS[Math.min(i + 1, CAMS.length - 1)];
  const k = b === a ? 1 : eio(seg(t, a[0], b[0]));
  const pa = typeof a[1] === 'function' ? a[1](t) : a[1], pb = typeof b[1] === 'function' ? b[1](t) : b[1];
  return { x: lerp(pa[0], pb[0], k), y: lerp(pa[1], pb[1], k), z: lerp(a[3], b[3], k), k: lerp(a[2], b[2], k) };
}

// ---------- people: keyframed routes, sampled with interpolation ----------
function route(keys) {
  const d = [0]; for (let i = 1; i < keys.length; i++) d.push(d[i - 1] + Math.hypot(keys[i][1] - keys[i - 1][1], keys[i][2] - keys[i - 1][2]));
  return t => {
    if (t <= keys[0][0]) return { x: keys[0][1], y: keys[0][2], dist: 0, moving: false };
    for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) {
      const k = (t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]);
      const x = lerp(keys[i - 1][1], keys[i][1], k), y = lerp(keys[i - 1][2], keys[i][2], k);
      const seglen = d[i] - d[i - 1];
      return { x, y, dist: d[i - 1] + seglen * k, moving: seglen > 0.01 };
    }
    const L = keys[keys.length - 1]; return { x: L[1], y: L[2], dist: d[d.length - 1], moving: false };
  };
}
const ENTER0 = 2.0, ENTER1 = 8.6, WORK = 10.0;
// they come up the pavement in single file, turn in at the door and stop in a line, 0.9 m apart
const ent = (i, rest) => { const a = 5.5 + i * 0.9, b = 5.1 - i * 0.9, v = 10.6 / (ENTER1 - ENTER0);
  return route([[ENTER0, 17.6, 16.0 + i * 0.9], [ENTER0 + a / v, 17.6, 10.5], [ENTER1, 12.5 + i * 0.9, 10.5], [WORK, 12.5 + i * 0.9, 10.5], ...rest]); };
// A mops a lane; B takes the bags to the recycling bins; C cleans the washroom; D wipes the desks.
const A_KEYS = [[14.2, 12.5, 4.2], [18.53, 6.0, 4.2], [20.33, 6.0, 1.5]];
const TEAM = [
  { p: { h: 1.76, top: KES.blue, legs: KES.legs }, r: ent(0, A_KEYS), mop: [WORK, 20.33], done: 20.4 },
  { p: { h: 1.72, top: KES.blue, legs: KES.legs, hairLong: true }, r: ent(1, [[10.8, 12.6, 10.9], [11.2, 12.6, 10.9], [12.1, 11.2, 10.9], [13.0, 11.2, 10.9], [13.6, 11.0, 10.15]]), bag: [11.2, 12.15], done: 12.75 },
  { p: { h: 1.8, top: KES.blue, legs: KES.legs }, r: ent(2, [[14.45, 14.3, 1.6]]), mop: [14.45, 15.7], done: 15.75 },
  { p: { h: 1.7, top: KES.blue, legs: KES.legs, hairLong: true }, r: ent(3, [[11.7, 15.2, 8.45], [22.9, 1.8, 8.45]]), wipe: true, done: 22.95 },
];
// the day staff arrive and sit at the front row
const SEAT_Y = 10.1;
const STAFF = [
  { p: { h: 1.74, top: TOPS[0], legs: LEGS[0] }, r: route([[18.0, 17.5, 16.5], [20.4, 17.5, 10.9], [25.6, 5.3, 10.9], [26.1, 5.3, SEAT_Y]]), sit: 26.1, from: 18.0 },
  { p: { h: 1.68, top: TOPS[2], legs: LEGS[2], hairLong: true }, r: route([[18.4, 18.4, 16.9], [20.9, 18.4, 10.9], [25.6, 7.9, 10.9], [26.1, 7.9, SEAT_Y]]), sit: 26.1, from: 18.4 },
];

// ---------- the mess: litter along A's lane, dust on desks, a washroom floor ----------
const A_PATH = [[12.5, 10.5], [12.5, 4.2], [6.0, 4.2], [6.0, 1.5]];
const A_T = [WORK, 14.2, 18.53, 20.33];
const SCRAPS = [];
for (let i = 0; i < 26; i++) {
  const s = hash(i * 3.1 + 1) * 0.999, legs = [6.3, 6.5, 2.7], tot = 15.5;
  let u = s * tot, j = 0; while (j < 2 && u > legs[j]) { u -= legs[j]; j++; }
  const a = A_PATH[j], b = A_PATH[j + 1], f = u / legs[j];
  const off = (hash(i * 7.7 + 2) - 0.5) * 1.3;
  const horiz = a[1] === b[1];
  const x = lerp(a[0], b[0], f) + (horiz ? 0 : off), y = lerp(a[1], b[1], f) + (horiz ? off : 0);
  const tc = lerp(A_T[j], A_T[j + 1], f);
  SCRAPS.push({ x, y, rot: hash(i * 5.3) * TAU, w: 0.22 + hash(i * 1.9) * 0.18, tc, c: hash(i) > 0.5 ? '#CDBB9C' : '#BBA98D' });
}
const DESKS = []; for (const y0 of [6.5, 9.0]) for (const x0 of [2.0, 4.6, 7.2]) DESKS.push({ x0, y0 });
const deskClean = d => { const c = d.x0 + 0.7; return 11.7 + (15.2 - c) / 1.2; };   // D passes the desk's centre
const BINS = [[8.85, '#E2AE3A'], [9.65, '#6E9886'], [10.45, '#8E8A80']];

// ---------- floor type ----------
const PH = {
  name: { x: 10.2, y: 8.0, t0: 7.1, t1: 10.3, step: .1, scale: 0.8, lines: [[['K', 'La'], ['ey Enviro', 'L']], [['Solutions', 'L']]] },
  nums: { x: 10.2, y: 8.0, t0: 16.4, t1: 20.6, step: .1, scale: 0.8, lines: [[['30', 'na'], [' years', 'L']], [['ISO 14001 · 9001 · 45001', 'l']]] },
  heart: { x: 10.2, y: 8.0, t0: 23.3, t1: 26.9, step: .1, scale: 0.8, lines: [[['beating ', 'L'], ['heart', 'La']], [['of the business', 'l']]] },
  end: { x: 18.6, y: 12.4, t0: 26.3, t1: 99, scale: 0.85, lines: [[['Key Enviro Solutions', 'L']], [['01622 817 999', 'na']], [['keyenvirosolutions.co.uk', 'l']]] },
};
const LAY = {};
export function initLayout() { for (const k of Object.keys(PH)) LAY[k] = phraseLayout(PH[k]); }

// ---------- subtitles ----------
const SUBS = SCRIPT.map((l, i) => {
  const next = SCRIPT[i + 1] ? SCRIPT[i + 1].t : DUR;
  const need = Math.max(1.8, l.dur + 0.6), t1 = Math.min(next - 0.05, l.t + need);
  if (t1 - l.t < need - 0.06) throw new Error('subtitle hold too short: ' + l.id);
  return { t0: l.t, t1, text: l.text };
});
export const CUES = SUBS;

// ---------- drawing helpers ----------
const floorQuad = (g, x0, x1, y0, y1, col, z = 0, a = 1) => fillPoly(g, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(p => iso.P(p[0], p[1], z)), col, a);
function pathLine(g, pts, col, w, a = 1) {
  g.save(); g.globalAlpha *= a; g.strokeStyle = col; g.lineWidth = w * iso.cam.k; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); pts.forEach((p, i) => { const s = iso.P(p[0], p[1], 0.01); i ? g.lineTo(s[0], s[1]) : g.moveTo(s[0], s[1]); }); g.stroke(); g.restore();
}
function ahead(pts, x, y, len) {    // the part of a polyline from the nearest point to `len` metres further on
  let best = 0, bd = 1e9, bp = null;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1;
    const f = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / L2), px = a[0] + dx * f, py = a[1] + dy * f, d = Math.hypot(px - x, py - y);
    if (d < bd) { bd = d; best = i; bp = [px, py]; }
  }
  const out = [bp]; let rem = len, cur = bp;
  for (let i = best; i < pts.length && rem > 0; i++) {
    const s = Math.hypot(pts[i][0] - cur[0], pts[i][1] - cur[1]);
    if (s >= rem) { const f = rem / s; out.push([lerp(cur[0], pts[i][0], f), lerp(cur[1], pts[i][1], f)]); rem = 0; }
    else { out.push(pts[i]); rem -= s; cur = pts[i]; }
  }
  return out;
}

function ground(g, t) {
  floorQuad(g, -40, 60, -40, 60, '#EAE2D3');                    // concrete all round
  floorQuad(g, 24.15, 60, -40, 60, ROAD);                          // the street
  for (let y = -40; y < 60; y += 4) floorQuad(g, 28.9, 29.1, y, y + 2, '#F4EEE2');
  floorQuad(g, 16.3, 24.15, -40, 60, PAVE);                        // pavement, slab grid
  g.save(); g.strokeStyle = '#D9CFBC'; g.lineWidth = 1;
  for (let y = -40; y <= 60; y += 1.5) { const a = iso.P(16.3, y, 0), b = iso.P(24.15, y, 0); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
  for (let x = 16.3; x <= 24.2; x += 1.5) { const a = iso.P(x, -40, 0), b = iso.P(x, 60, 0); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
  g.restore();
  iso.boxNow(24.0, -40, 0, 0.18, 100, 0.14, tri('#D8CFBF'));       // kerb
  // office floor, faint carpet tiles
  floorQuad(g, 0, 16, 0, 12, FLOOR);
  g.save(); g.strokeStyle = '#E9DAC0'; g.lineWidth = 1;
  for (let y = 0; y <= 12; y += 2) { const a = iso.P(0, y, 0), b = iso.P(16, y, 0); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
  for (let x = 0; x <= 16; x += 2) { const a = iso.P(x, 0, 0), b = iso.P(x, 12, 0); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
  g.restore();
  // washroom floor: dirty, then swept clean from the door inward
  floorQuad(g, 13.0, 16, 0, 3.2, '#D8C9AE');
  const wc = eio(seg(t, 14.5, 15.7));
  if (wc > 0) {
    floorQuad(g, 13.0, 16, 3.2 - 3.2 * wc, 3.2, '#EEF0EA');
    g.save(); g.strokeStyle = '#DCE1DA'; g.lineWidth = 1;
    for (let x = 13.5; x < 16; x += 0.5) { const a = iso.P(x, 3.2 - 3.2 * wc, 0), b = iso.P(x, 3.2, 0); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
    g.restore();
  }
  // litter: each scrap goes as the mop reaches it
  for (const s of SCRAPS) {
    const k = 1 - ss(seg(t, s.tc - 0.05, s.tc + 0.15)); if (k <= 0) continue;
    const c = Math.cos(s.rot), sn = Math.sin(s.rot), hw = s.w / 2 * k, hd = s.w * 0.35 * k;
    fillPoly(g, [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([u, v]) => iso.P(s.x + u * c - v * sn, s.y + u * sn + v * c, 0.005)), s.c);
  }
}

// the rule, in KES green: a path that grows ahead of whoever is working and fades behind
function rulePaths(g, t) {
  const entryA = seg(t, 4.4, 4.9) * (1 - seg(t, ENTER1, ENTER1 + 0.6));
  if (entryA > 0) { const a = TEAM[0].r(t); pathLine(g, ahead([[17.6, 13.0], [17.6, 10.5], [12.5, 10.5]], a.x, a.y, 2.4), C.accent, 0.16, entryA * 0.9); }
  const P = [
    [A_PATH, TEAM[0], WORK, 20.33, 2.2],
    [[[13.4, 10.5], [12.6, 10.9], [11.2, 10.9]], TEAM[1], WORK, 12.1, 2.0],
    [[[14.3, 10.5], [14.3, 1.6]], TEAM[2], WORK, 14.45, 2.6],
    [[[15.2, 10.5], [15.2, 8.45], [1.8, 8.45]], TEAM[3], WORK, 22.9, 2.0],
  ];
  for (const [pts, m, t0, t1, len] of P) {
    const a = seg(t, t0 - 0.2, t0 + 0.3) * (1 - seg(t, t1 - 0.3, t1 + 0.4)); if (a <= 0) continue;
    const q = m.r(t); pathLine(g, ahead(pts, q.x, q.y, len), C.accent, 0.14, a * 0.9);
  }
}

function walls(g, t, which) {
  const hN = wallH(t), wt = tri(WALL);
  const win = (fn) => { g.save(); g.fillStyle = '#CFE0E4'; fn(); g.restore(); };
  if (which === 'far') {
    iso.boxNow(-0.3, -0.3, 0, 0.3, 12.6, 3.2, wt);
    iso.boxNow(0, -0.3, 0, 16.3, 0.3, 3.2, wt);
    for (let y = 1.0; y < 12; y += 2.2) onPlane(g, 0.001, y + 1.5, 2.6, 'yz', g2 => { g2.fillStyle = '#CFE0E4'; g2.fillRect(0, 0, 1.5, 1.5); g2.fillStyle = WALL; g2.fillRect(0.72, 0, 0.06, 1.5); });
    for (let x = 1.0; x < 16; x += 2.2) onPlane(g, x, 0.001, 2.6, 'xz', g2 => { g2.fillStyle = '#CFE0E4'; g2.fillRect(0, 0, 1.5, 1.5); g2.fillStyle = WALL; g2.fillRect(0.72, 0, 0.06, 1.5); });
    return;
  }
  // near walls: cut low while the lid is off; a door in the right-hand wall
  iso.boxNow(16.0, 0, 0, 0.3, 9.5, hN, wt);
  iso.boxNow(16.0, 11.5, 0, 0.3, 0.8, hN, wt);
  if (hN > 2.3) iso.boxNow(16.0, 9.5, 2.3, 0.3, 2.0, hN - 2.3, wt);   // the lintel over the door
  iso.boxNow(-0.3, 12.0, 0, 16.3, 0.3, hN, wt);
  const wa = clamp((hN - 2.8) / 0.4);
  if (wa > 0) {
    g.save(); g.globalAlpha = wa;
    for (let y = 1.0; y < 9; y += 2.2) onPlane(g, 16.3, y + 1.5, 2.6, 'yz', g2 => { g2.fillStyle = '#BFD3D8'; g2.fillRect(0, 0, 1.5, 1.5); });
    for (let x = 0.5; x < 15.5; x += 2.2) onPlane(g, x, 12.3, 2.6, 'xz', g2 => { g2.fillStyle = '#BFD3D8'; g2.fillRect(0, 0, 1.5, 1.5); });
    onPlane(g, 16.3, 11.4, 2.25, 'yz', g2 => { g2.fillStyle = KES.blue; g2.fillRect(0, 0, 1.8, 0.12); });
    g.restore();
  }
}

function furniture(g, t) {
  const B = (x, y, z, w, d, h, c, o = {}) => iso.box(x, y, z, w, d, h, typeof c === 'string' ? tri(c) : c, { bias: -(z + h / 2), ...o });
  // kitchen along the far wall
  B(2.0, 0, 0, 5.0, 0.65, 0.9, WOOD); B(7.1, 0, 0, 0.8, 0.7, 1.9, '#F5F1EA');
  // washroom: a low near wall with a door, a sink counter, two cubicles
  B(12.85, 0, 0, 0.15, 3.2, 2.2, WALL);
  B(12.85, 3.2, 0, 0.95, 0.15, 0.8, WALL); B(14.8, 3.2, 0, 1.2, 0.15, 0.8, WALL);
  B(15.3, 0.2, 0, 0.5, 0.9, 0.9, '#E9E4DA');
  B(13.0, 0.0, 0, 1.0, 1.2, 1.9, '#D7DFD9'); B(13.0, 1.3, 0, 1.0, 1.2, 1.9, '#D7DFD9');
  // desks, monitors, chairs; dust on the desk tops until D wipes them
  for (const d of DESKS) {
    B(d.x0, d.y0, 0, 1.4, 0.8, 0.74, WOOD);
    B(d.x0 + 0.45, d.y0 + 0.05, 0.74, 0.5, 0.06, 0.34, '#3A3E3B');
    const dirt = 1 - ss(seg(t, deskClean(d) - 0.2, deskClean(d) + 0.3));
    if (dirt > 0) iso.add(d.x0 + d.y0 + 1.1 + 0.75, () => {
      for (let k = 0; k < 3; k++) { const ux = d.x0 + 0.2 + k * 0.4 + hash(d.x0 * 3 + k) * 0.1, uy = d.y0 + 0.45 + hash(d.y0 + k) * 0.2; fillPoly(g, [[ux, uy], [ux + 0.22, uy], [ux + 0.22, uy + 0.16], [ux, uy + 0.16]].map(p => iso.P(p[0], p[1], 0.741)), '#C3AF8E', dirt); }
    });
    const cx = d.x0 + 0.7, cy = d.y0 + 1.1;
    B(cx - 0.25, cy - 0.25, 0, 0.5, 0.5, 0.45, CHAIR);
    B(cx - 0.25, cy + 0.17, 0.45, 0.5, 0.08, 0.38, CHAIR);
  }
  // recycling bins against the near-left wall; the bags by the door until B takes them
  BINS.forEach(([x, c], i) => { B(x, 11.2, 0, 0.7, 0.6, 1.0, c); const open = ss(seg(t, 12.35, 12.55)) * (1 - ss(seg(t, 12.9, 13.1))); B(x - 0.02, 11.18, 1.0 + (i === 1 ? open * 0.12 : 0), 0.74, 0.64, 0.06, hex(mix(c, '#2A2E29', 0.25))); });
  if (t < 11.2) { B(11.95, 11.25, 0, 0.45, 0.45, 0.55, '#3A3E3B'); B(12.35, 11.4, 0, 0.42, 0.42, 0.5, '#454A46'); }
  for (const [k, t0, c] of [[0, 12.15, '#3A3E3B'], [1, 12.3, '#454A46']]) {     // the toss: an arc into the open middle bin
    const u = seg(t, t0, t0 + 0.45); if (u <= 0 || u >= 1) continue;
    const x = lerp(11.0, 10.0, u), y = lerp(10.8, 11.5, u), z = lerp(0.9, 1.0, u) + Math.sin(Math.PI * u) * 1.3;
    iso.box(x - 0.17, y - 0.17, z, 0.34, 0.34, 0.4, tri(c), { bias: 2 });
  }
  // plants in the corners
  for (const [x, y] of [[0.6, 11.3], [15.4, 6.6]]) { iso.cyl(x, y, 0, 0.28, 0.45, tri('#C9B79A')); iso.sphere(x, y, 0.95, 0.5, tri(C.green), { hi: false }); }
}

function person(t, m, i, pass) {
  if (m.from && t < m.from) return;
  const q = m.r(t);
  const outside = q.x > 16.05;
  if ((pass === 'out') !== outside) return;
  const phase = q.dist / 0.72 * Math.PI;
  globalThis.__POS?.push({ i, k: m.sit && t >= m.sit ? 's' : 'w', x: q.x, y: q.y, a: 0 });
  if (m.sit && t >= m.sit) { iso.bill(q.x, q.y, 0, gg => drawSeated(gg, m.p), { bias: -0.05 }); return; }
  const hopT = m.done ? seg(t, m.done, m.done + 0.5) : 0, cheer = m.done ? Math.sin(Math.PI * seg(t, m.done - 0.1, m.done + 0.9)) : 0;
  const z = (q.moving ? 0.05 * Math.abs(Math.sin(phase)) : 0) + Math.sin(Math.PI * hopT) * 0.38;
  iso.bill(q.x, q.y, z, gg => {
    const h = m.p.h;
    drawPerson(gg, m.p, { walking: q.moving, phase, lift: cheer, caseUp: false });
    const mopping = m.mop && t >= m.mop[0] && t < m.mop[1];
    if (mopping) {      // mop: a stick from the hand and a head that swishes on the floor
      const sw = Math.sin(t * 7.0 + i) * 0.09 * h;
      gg.strokeStyle = '#8B6F4E'; gg.lineWidth = 0.025 * h; gg.beginPath(); gg.moveTo(0.16 * h, -0.55 * h); gg.lineTo(0.32 * h + sw, -0.03 * h); gg.stroke();
      gg.fillStyle = '#E8E1D2'; gg.beginPath(); gg.ellipse(0.32 * h + sw, -0.02 * h, 0.09 * h, 0.03 * h, 0, 0, TAU); gg.fill();
    }
    if (m.bag && t >= m.bag[0] && t < m.bag[1]) {
      gg.fillStyle = '#3A3E3B'; gg.beginPath(); gg.roundRect(0.13 * h, -0.5 * h, 0.15 * h, 0.2 * h, 0.04 * h); gg.fill();
      gg.fillStyle = '#454A46'; gg.beginPath(); gg.roundRect(-0.28 * h, -0.5 * h, 0.15 * h, 0.2 * h, 0.04 * h); gg.fill();
    }
    if (m.wipe && t > 11.7 && t < 22.9) { const s = Math.sin(t * 9) * 0.05 * h; gg.fillStyle = '#F4F1E8'; gg.fillRect(0.14 * h + s, -0.47 * h, 0.08 * h, 0.05 * h); }
  });
}

function lid(g, t) {
  let rot, dy = 0, dz = 0;
  if (t < LID.close0) { rot = Math.PI * eio(seg(t, LID.open0, LID.open1)); const gl = eio(seg(t, LID.open1, LID.glide1)); dy = -28 * gl; dz = 7 * gl; if (gl >= 1) return; }
  else { const gl = 1 - eio(seg(t, LID.close0, LID.close1)); dy = -28 * gl; dz = 7 * gl; rot = Math.PI * (1 - eio(seg(t, LID.close1, LID.shut))); }
  const yh = -0.3, zh = 3.5, c = Math.cos(rot), s = Math.sin(rot);
  const M = (x, y, z) => [x, yh + (y - yh) * c - (z - zh) * s + dy, zh + (y - yh) * s + (z - zh) * c + dz];
  const x0 = -0.3, x1 = 16.3, y0 = -0.3, y1 = 12.3, z0 = 3.2, z1 = 3.5;
  const V = (x, y, z) => M(x, y, z);
  const ctr = M(8, 6, 3.35);
  const faces = [
    [[[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], null],           // top (roof)
    [[[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], C.paper],        // underside: paper
    [[[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], null],
    [[[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], null],
    [[[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], null],
    [[[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], null],
  ];
  for (const [pts, col] of faces) {
    const P = pts.map(p => V(...p)), cx = P.reduce((a, p) => a + p[0], 0) / 4, cy = P.reduce((a, p) => a + p[1], 0) / 4, cz = P.reduce((a, p) => a + p[2], 0) / 4;
    facet(g, P, tri(ROOF), { out: [cx - ctr[0], cy - ctr[1], cz - ctr[2]], color: col || undefined });
  }
  // a rooftop plant room, only while the roof faces up
  if (rot < 0.3) { const P = (x, y, z) => { const q = M(x, y, z); return q; }; iso.boxNow(...P(10, 3, 3.5), 2.5, 2.0, 0.9, tri('#D2C6B2')); }
}

// ---------- fun: bursts drawn over everything ----------
function star(g, x, y, r, col, a) { g.save(); g.globalAlpha = a; g.fillStyle = col; g.beginPath();
  for (let i = 0; i < 8; i++) { const ang = i * Math.PI / 4, rr = i % 2 ? r * 0.32 : r; g.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr); } g.closePath(); g.fill(); g.restore(); }
function burst(g, t, t0, x, y, z, n, size, col, kind = 'star', dur = 0.55) {
  const u = seg(t, t0, t0 + dur); if (u <= 0 || u >= 1) return;
  const [sx, sy] = iso.P(x, y, z), k = iso.cam.k, e = eo(u);
  for (let i = 0; i < n; i++) {
    const ang = i / n * TAU + hash(t0 * 13 + i) * 0.6, d = (0.25 + 0.55 * e) * size * k * (0.8 + 0.4 * hash(i + t0));
    const px = sx + Math.cos(ang) * d, py = sy + Math.sin(ang) * d * 0.7 - e * 0.25 * size * k;
    if (kind === 'star') star(g, px, py, 0.09 * size * k * (1 - u * 0.6), col, 1 - u);
    else { g.save(); g.globalAlpha = (1 - u) * 0.8; g.fillStyle = col; g.beginPath(); g.arc(px, py, 0.07 * size * k * (0.6 + e), 0, TAU); g.fill(); g.restore(); }
  }
}
const GLINTS = [[14.0, 0.8, 0.9], [15.4, 2.6, 1.4], [13.3, 1.4, 1.0], [15.8, 0.6, 1.6], [14.6, 2.9, 0.6]];
function fun(g, t) {
  for (const s of SCRAPS) burst(g, t, s.tc, s.x, s.y, 0.05, 5, 0.8, C.accent, 'dot', 0.4);
  for (const d of DESKS) burst(g, t, deskClean(d), d.x0 + 0.7, d.y0 + 0.4, 0.8, 6, 1.0, '#D9CBB3', 'dot', 0.6);
  GLINTS.forEach(([x, y, z], i) => { const t0 = 14.9 + i * 0.22, u = seg(t, t0, t0 + 0.5); if (u > 0 && u < 1) { const [sx, sy] = iso.P(x, y, z); star(g, sx, sy, 0.22 * iso.cam.k * Math.sin(Math.PI * u), C.accent, 1); } });
  for (const m of TEAM) if (m.done) { const q = m.r(t); burst(g, t, m.done, q.x, q.y, 1.0, 9, 1.6, C.accent, 'star', 0.8); }
  burst(g, t, 12.6, 10.0, 11.5, 1.1, 7, 1.0, C.accent, 'star', 0.6);       // bags land in the bin
}

// ---------- frame ----------
export function render(g, t, Q) {
  iso.g = g; iso.cam = camAt(t);
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
  ground(g, t);
  rulePaths(g, t);
  for (const k of Object.keys(PH)) floorType(g, t, PH[k], LAY[k]);
  walls(g, t, 'far');
  furniture(g, t);
  TEAM.forEach((m, i) => person(t, m, i, 'in'));
  STAFF.forEach((m, i) => person(t, m, 10 + i, 'in'));
  iso.flush();
  walls(g, t, 'near');
  TEAM.forEach((m, i) => person(t, m, i, 'out'));
  STAFF.forEach((m, i) => person(t, m, 10 + i, 'out'));
  iso.flush();
  lid(g, t);
  fun(g, t);
  if (LOGO && t >= 28.0) {
    const a = ss(seg(t, 28.0, 28.6)), lw = 230, lh = lw * LOGO.height / LOGO.width;
    g.save(); g.globalAlpha = a; g.drawImage(LOGO, W - 72 - lw, 64, lw, lh); g.restore();
  }
  if (!Q.has('nosub')) subtitle(g, t, SUBS);
}
let LOGO = null; export const setLogo = im => { LOGO = im; };

// ---------- readcheck: the words painted on the floor ----------
export function texts(t) {
  iso.cam = camAt(t); const out = [];
  for (const k of Object.keys(PH)) {
    const P = PH[k], L = LAY[k];
    for (const li of [...new Set(L.map(c => c.li))]) {
      const cs = L.filter(c => c.li === li); if (t < cs[cs.length - 1].tc + 0.34 || t >= P.t1) continue;
      out.push({ id: `${k}.${li}`, text: cs.map(c => c.ch).join(''), ...phraseBox(P, L, li) });
    }
  }
  return out;
}

// ---------- sound cues ----------
export function events() {
  const ev = [], E = (t, type, o = {}) => ev.push({ t: +t.toFixed(3), type, ...o });
  E(LID.open0, 'lid_open'); E(1.4, 'walls'); E(LID.glide1 - 0.6, 'whoosh');
  E(6.2, 'chime'); E(ENTER0, 'walk', { d: ENTER1 - ENTER0, n: 4 });
  E(WORK, 'walk', { d: 4.4, n: 4 });
  E(WORK, 'mop', { d: 10.3 }); E(14.45, 'mop', { d: 7.0, pan: 0.3 });
  E(11.0, 'pick'); E(12.15, 'toss'); E(12.3, 'toss'); E(12.6, 'bin'); E(12.62, 'pop'); E(14.6, 'tap'); E(14.5, 'sweep', { d: 1.2 });
  for (const d of DESKS) E(deskClean(d), 'wipe');
  for (const s of SCRAPS) E(s.tc, 'scrap');
  for (const m of TEAM) E(m.done, 'hop');
  GLINTS.forEach((_, i) => E(14.9 + i * 0.22, 'glint', { i }));
  E(20.6, 'chime'); E(18.0, 'walk', { d: 7.6, n: 2 }); E(26.1, 'sit'); E(26.15, 'sit');
  E(LID.close0 - 0.2, 'whoosh'); E(LID.shut, 'lid_shut'); E(26.9, 'walls');
  for (const k of Object.keys(PH)) LAY[k].forEach((c, i) => E(c.tc, 'char', { p: k, i, big: c.size >= 1.2, acc: c.col === C.accent }));
  SCRIPT.forEach(l => E(l.t, 'vo', { id: l.id, dur: l.dur }));
  return ev.sort((a, b) => a.t - b.t);
}
