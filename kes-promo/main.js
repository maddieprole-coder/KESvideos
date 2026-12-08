// Key Enviro Solutions: "The Beating Heart". Swiss Motion Graphics, 1920×1080, 24 fps.
// The picture is a pure function of time: render(t).
import { E, E8, E16, BEAT, seg, lerp, clamp, track } from './ease.js';
import { SCRIPT } from './script.js';

const W = 1920, H = 1080, DUR = 50;
const Q = new URLSearchParams(location.search);
const NOSUB = Q.get('nosub') === '1';
const cv = document.getElementById('c'), ctx = cv.getContext('2d');

const C = { page: '#ECEDE9', paper: '#FFFFFF', ink: '#111111', g1: '#DADBD6', g2: '#BFC1BC', g3: '#7E807B', dirty: '#6E706B', sig: '#37B34A' };
const FONT = 'Archivo';
const colX = i => 96 + i * 146;

// ---------- type ----------
function font(size, weight) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.letterSpacing = size >= 90 ? `${(-0.02 * size).toFixed(2)}px` : '0px';
}
function tw(str, size, weight) { font(size, weight); return ctx.measureText(str).width; }

// ---------- camera ----------
// keys: [t_arrive, [cx, cy, s], dur]; every move uses the one precise ease.
const B = { x: 1000, y: 330, pw: 68, ph: 74, cw: 60, chh: 66, bays: 12, floors: 8 };
let camT = null;
const CAMKEYS = () => [
  [0, [1404, 626, 1.15]],
  [10.0, [1404, 626, 1.22], 6.0],      // slow push while the building is cleaned
  [10.5, [960, 540, 1.0], 0.5],        // pull back to the spread
  [23.0, [2880, 540, 1.0], 0.5],       // hard pan one page: the numbers
  [27.0, [2880, 560, 1.04], 4.0],      // push into the numeral
  [30.0, [4800, 540, 1.0], 0.5],     // hard pan one page: the turn
  [42.25, L.camF, 0.75],               // pan to the wall, framed on our building exactly as in scene A
  [43.5, [6720, 470, 0.45], 1.25],      // pull out to a wall of buildings
];
let CAM = { cx: 960, cy: 540, s: 1 };
const toS = (x, y) => [(x - CAM.cx) * CAM.s + W / 2, (y - CAM.cy) * CAM.s + H / 2];
function applyCam() { ctx.setTransform(CAM.s, 0, 0, CAM.s, W / 2 - CAM.cx * CAM.s, H / 2 - CAM.cy * CAM.s); }
function screen() { ctx.setTransform(1, 0, 0, 1, 0, 0); }

// ---------- readcheck registry ----------
let TX = [];
function reg(id, text, x0, y0, x1, y1, world = true, pass = false) {
  let a = [x0, y0], b = [x1, y1];
  if (world) { a = toS(x0, y0); b = toS(x1, y1); }
  TX.push({ id, text, x0: a[0], y0: a[1], x1: b[0], y1: b[1], ...(pass ? { pass: true } : {}) });
}

// ---------- clip-reveal text ----------
// rises from below its baseline, lands at tIn; leaves upward from tOut.
function reveal(t, id, str, x, y, size, weight, color, tIn, tOut = 1e9, o = {}) {
  const d = o.d || E8;
  if (t < tIn - d || t > tOut + d) return 0;
  font(size, weight);
  const w = ctx.measureText(str).width;
  const pin = E(seg(t, tIn - d, tIn)), pout = E(seg(t, tOut, tOut + d));
  const dy = (1 - pin) * size * 1.15 - pout * size * 1.15;
  ctx.save();
  ctx.beginPath(); ctx.rect(x - 12, y - size * 0.98, w + 24, size * 1.28); ctx.clip();
  ctx.fillStyle = color; ctx.fillText(str, x, y + dy);
  ctx.restore();
  if (pin >= 1 && pout <= 0 && id) reg(id, str, x, y - size * 0.75, x + w, y + size * 0.2, o.world !== false, o.pass);
  return w;
}

// ---------- knife cut ----------
// a thin line crosses the element, then it collapses to its midline.
function knife(t, tc, box, draw) {
  if (t >= tc + 0.4) return;
  const mid = box.y + box.h / 2;
  const col = E(seg(t, tc + 0.15, tc + 0.4));
  ctx.save();
  ctx.translate(0, mid); ctx.scale(1, Math.max(0.0001, 1 - col)); ctx.translate(0, -mid);
  draw();
  ctx.restore();
  if (t >= tc) {
    const lp = seg(t, tc, tc + 0.15);
    ctx.fillStyle = C.ink;
    ctx.fillRect(box.x - 24, mid - 2, (box.w + 48) * lp, 4);
  }
}

// ---------- the building (scene A/B) ----------
const cellC = (i, f) => [B.x + i * B.pw + B.cw / 2, B.y + f * B.ph + B.chh / 2];
// serpentine route: bottom floor left→right, next right→left … top floor.
const ROUTE = [];
for (let k = 0; k < B.floors; k++) {
  const f = B.floors - 1 - k;
  const a = cellC(0, f), b = cellC(B.bays - 1, f);
  if (k % 2 === 0) ROUTE.push(a, b); else ROUTE.push(b, a);
}
const RLEN = [0];
for (let i = 1; i < ROUTE.length; i++) RLEN.push(RLEN[i - 1] + Math.hypot(ROUTE[i][0] - ROUTE[i - 1][0], ROUTE[i][1] - ROUTE[i - 1][1]));
const RTOT = RLEN[RLEN.length - 1];
const SERP0 = 4.0, SERP1 = 10.0;
function routeAt(u) {           // u: distance along the route
  for (let i = 1; i < ROUTE.length; i++) if (u <= RLEN[i]) {
    const k = (u - RLEN[i - 1]) / (RLEN[i] - RLEN[i - 1] || 1);
    return [lerp(ROUTE[i - 1][0], ROUTE[i][0], k), lerp(ROUTE[i - 1][1], ROUTE[i][1], k)];
  }
  return ROUTE[ROUTE.length - 1].slice();
}
// when the dot reaches each cell's centre: that cell snaps clean, put on a whole frame.
const CLEAN = [];
for (let f = 0; f < B.floors; f++) {
  CLEAN.push([]);
  const k = B.floors - 1 - f, fl = RLEN[2 * k], dir = k % 2 === 0 ? 1 : -1;
  for (let i = 0; i < B.bays; i++) {
    const off = (dir > 0 ? i : B.bays - 1 - i) * B.pw;
    const tt = SERP0 + (SERP1 - SERP0) * (fl + off) / RTOT;
    CLEAN[f].push({ t: Math.round(tt * 24) / 24, dir });
  }
}
const FLOOR_IN = f => 2.0 + (B.floors - 1 - f) * 0.25;     // floors wipe in bottom-up, one per eighth

function building(t, ox, oy, bays, floors, opts = {}) {
  const fw = bays * B.pw + 8, fh = floors * B.ph + 8;
  const x0 = ox - 8, y0 = oy - 8;
  for (let f = 0; f < floors; f++) {
    let wp = 1;
    if (opts.build) wp = E(seg(t, FLOOR_IN(f) - E16, FLOOR_IN(f)));
    if (wp <= 0) continue;
    const ry = y0 + f * B.ph, rh = f === floors - 1 ? B.ph + 8 : B.ph;
    ctx.save(); ctx.beginPath(); ctx.rect(x0 - 1, ry - 1, (fw + 2) * wp, rh + 2); ctx.clip();
    ctx.fillStyle = C.ink; ctx.fillRect(x0, ry, fw, rh + 1);           // overdraw 1 px at seams
    for (let i = 0; i < bays; i++) {
      const cx = ox + i * B.pw, cy = oy + f * B.ph;
      if (opts.dirty) {
        ctx.fillStyle = C.dirty; ctx.fillRect(cx, cy, B.cw, B.chh);
        const cl = CLEAN[f][i], p = E(seg(t, cl.t, cl.t + E16));
        if (p > 0) {
          ctx.fillStyle = C.paper;
          if (cl.dir > 0) ctx.fillRect(cx, cy, B.cw * p, B.chh); else ctx.fillRect(cx + B.cw * (1 - p), cy, B.cw * p, B.chh);
        }
      } else { ctx.fillStyle = C.paper; ctx.fillRect(cx, cy, B.cw, B.chh); }
    }
    ctx.restore();
  }
  return { x: x0, y: y0, w: fw, h: fh };
}

// ---------- layout, measured once fonts are in ----------
const L = {};
const LABELS = [   // floor 0 = top; each lands on the word that names it
  ['Offices', 15.25], ['Retail', 16.39], ['Industrial', 16.73], ['Estates', 17.81],
  ['Recycling & waste', 18.95], ['Hygiene', 19.61], ['Pest control', 20.37], ['Windows', 20.5],
];
// the wall of buildings (scene F): ours is the middle one
const WALL = [[3, 6], [5, 10], [4, 5], [6, 9], [12, 8], [5, 11], [3, 6], [6, 7], [4, 5]];
const WALL_Y = 900;

function layout() {
  // B: title on the left page
  L.tK = { x: 96, y: 178, size: 118, w: 'Key Enviro' };
  L.tS = { x: 96, y: 298, size: 118, w: 'Solutions' };
  L.dotB = { x: 96 + tw('Solutions', 118, 800) + 12 + 13, y: 298 - 13, r: 13 };
  // C: giant numeral
  const n = 620, nx = 1920 + 96 - 18;     // optically flush left
  L.n30 = { x: nx, y: 880, size: n };
  L.dotC = { x: nx + tw('30', n, 800) + 20 + 46, y: 880 - 46, r: 46 };
  // D: the turn
  L.d1a = "Responsibility isn't a ";
  L.d1aw = tw(L.d1a, 122, 800);
  L.d1w = tw('cost', 122, 800);
  L.dotD1 = { x: 3840 + 96 + L.d1aw + L.d1w + 8 + 15, y: 500 - 15, r: 15 };
  L.dotD2 = { x: 3840 + 96 + tw("It's an advantage", 122, 800) + 8 + 15, y: 680 - 15, r: 15 };
  // E
  L.e2w = tw('just a cleaner', 140, 800);
  L.dotE1 = { x: 3840 + 96 + L.e2w + 10 + 17, y: 690 - 17, r: 17 };
  L.dotE2 = { x: 3840 + 96 + tw('of the business', 140, 800) + 10 + 17, y: 760 - 17, r: 17 };
  // F: the wall
  let tot = 0; for (const [b] of WALL) tot += b * B.pw + 8; tot += (WALL.length - 1) * 40;
  let x = 6720 - tot / 2; L.wall = [];
  for (const [b, f] of WALL) {
    const w = b * B.pw + 8, h = f * B.ph + 8;
    L.wall.push({ ox: x + 8, oy: WALL_Y - h + 8, b, f, x, w, h });
    x += w + 40;
  }
  const ours = L.wall[4];
  L.roof = { x: ours.x + ours.w - 30, y: ours.oy - 8 - 30, r: 30 };
  // frame our building in the wall exactly as scene A framed it
  L.camF = [ours.ox + (1404 - B.x), ours.oy + (626 - B.y), 1.15];
  // end card
  L.endT = { x: 96, y: 520, size: 150 };
  L.dotEnd = { x: 96 + tw('Key Enviro Solutions', 150, 800) + 12 + 17, y: 520 - 17, r: 17 };
}

// ---------- the exception: the green dot ----------
// moves only linearly, never snaps; it is the one thing in KES green.
function dotWorld(t) {
  const P0 = { x: cellC(0, 7)[0], y: cellC(0, 7)[1], r: 22 };
  const segs = [
    [10.0, 11.75, null, L.dotB],
    [22.5, 23.75, L.dotB, L.dotC],
    [29.5, 30.9, L.dotC, L.dotD1],
    [32.2, 33.0, L.dotD1, L.dotD2],
    [34.75, 36.6, L.dotD2, L.dotE1],
    [38.0, 38.6, L.dotE1, L.dotE2],
    [41.5, 43.0, L.dotE2, L.roof],
  ];
  if (t < SERP0) return { ...P0, r: 22 * E(seg(t, 0.5 - E16, 0.5)) };
  if (t < SERP1) { const [x, y] = routeAt(RTOT * (t - SERP0) / (SERP1 - SERP0)); return { x, y, r: 22 }; }
  const endR = { x: ROUTE[ROUTE.length - 1][0], y: ROUTE[ROUTE.length - 1][1], r: 22 };
  let cur = endR;
  for (const [a, b, from, to] of segs) {
    const f = from || endR;
    if (t < a) return f;
    if (t < b) { const k = (t - a) / (b - a); return { x: lerp(f.x, to.x, k), y: lerp(f.y, to.y, k), r: lerp(f.r, to.r, k) }; }
    cur = to;
  }
  return cur;
}
const HEART = [38.75, 39.0, 39.75, 40.0, 40.75, 41.0];
function drawDot(t) {
  if (t < 0.5 - E16) return;
  const d = dotWorld(t);
  let [x, y] = toS(d.x, d.y), r = d.r * CAM.s;
  if (t > 45.0) {               // onto the end card, in screen space
    const k = seg(t, 45.0, 45.75), e = L.dotEnd;
    x = lerp(x, e.x, k); y = lerp(y, e.y, k); r = lerp(r, e.r, k);
  }
  let pulse = 0;
  for (const h of HEART) if (t >= h) pulse += Math.exp(-(t - h) / 0.09) * (t - h < 0.6 ? 1 : 0);
  r *= 1 + 0.38 * Math.min(1, pulse);
  screen();
  ctx.fillStyle = C.sig; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

// ---------- page furniture ----------
function guides(t, ox) {
  ctx.fillStyle = C.g1;
  const grow = ox === 0 ? seg(t, 0.5, 2.0) : 1;
  if (grow <= 0) return;
  const oy = ox === 0 ? cellC(0, 7)[1] : 540, ext = 1400 * grow;
  for (let i = 0; i <= 12; i++) {
    for (const x of [ox + colX(i) - (i ? 24 : 0), ox + colX(i)]) {
      if (i === 0 && x !== ox + colX(0)) continue;
      ctx.fillRect(x - 0.5, oy - ext, 1, ext * 2);
    }
  }
}
function captionRow(t, id, str, x, y, w, tIn, o = {}) {
  if (t < tIn - E8) return;
  const lp = seg(t, tIn - E8, tIn);
  ctx.fillStyle = o.rule || C.ink; ctx.fillRect(x, y - 30, w * lp, 1.5);
  reveal(t, id, str, x, y, o.size || 19, 500, o.color || C.ink, tIn + E16, 1e9, { pass: o.pass !== false, world: o.world });
}

// ---------- scenes ----------
function sceneA_B(t) {
  // grid guides and the building
  guides(t, 0);
  building(t, B.x, B.y, B.bays, B.floors, { build: true, dirty: true });
  // B: the name, the services
  reveal(t, 'tK', 'Key Enviro', L.tK.x, L.tK.y, 118, 800, C.ink, 10.5);
  reveal(t, 'tS', 'Solutions', L.tS.x, L.tS.y, 118, 800, C.ink, 11.25);
  reveal(t, 'tCap', "London's commercial cleaning experts", B.x - 8, 290, 24, 600, C.ink, 12.5);
  LABELS.forEach(([s, tl], f) => {
    const y = B.y + f * B.ph + B.chh / 2 + 9;
    const w = reveal(t, 'lab' + f, s, 96, y, 30, 650, C.ink, tl);
    if (t >= tl) {     // leader line drawn along its length
      const x0 = 96 + tw(s, 30, 650) + 18, x1 = B.x - 22;
      ctx.fillStyle = C.g3; ctx.fillRect(x0, y - 10, (x1 - x0) * seg(t, tl, tl + E8), 1.5);
    }
  });
}
function sceneC(t) {
  const ox = 1920;
  guides(t, ox);
  // giant numeral climbs in eased steps, one module at a time
  if (t >= 22.75) {
    const n = L.n30, p = t < 23.0 ? 0 : 1;
    const climb = [0, 0.33, 0.66, 1].reduce((a, v, i) => a + (i ? E(seg(t, 22.75 + (i - 1) * E16, 22.75 + i * E16)) / 3 : 0), 0);
    font(n.size, 800);
    ctx.save(); ctx.beginPath(); ctx.rect(n.x - 30, n.y - n.size * 0.78, 1000, n.size * 0.82); ctx.clip();
    ctx.fillStyle = C.ink; ctx.fillText('30', n.x, n.y + (1 - climb) * n.size * 0.8); ctx.restore();
    if (climb >= 1) reg('n30', '30', n.x, n.y - n.size * 0.72, n.x + tw('30', n.size, 800), n.y);
  }
  const rx = ox + colX(6), rw = colX(11) + 122 - colX(6);
  reveal(t, 'yrs', 'years of expertise', rx, 236, 52, 800, C.ink, 23.5);
  reveal(t, 'yrs2', 'in facilities management · founded 2012', rx, 276, 22, 500, C.g3, 23.75, 1e9, { pass: true });
  const iso = [['ISO 14001', 'Environmental'], ['ISO 9001', 'Quality'], ['ISO 45001', 'Health & safety']];
  iso.forEach(([a, b], i) => {
    const tIn = 25.25 + i * 0.25, y = 330 + i * 96;
    const p = E(seg(t, tIn - E8, tIn));
    if (p <= 0) return;
    ctx.fillStyle = C.ink; ctx.fillRect(rx, y, rw * p, 84);
    if (p >= 1) {
      font(40, 800); ctx.fillStyle = C.paper; ctx.fillText(a, rx + 24, y + 56);
      font(19, 500); ctx.fillStyle = C.g2; ctx.fillText(b, rx + rw - 24 - ctx.measureText(b).width, y + 50);
      reg('iso' + i, a, rx + 24, y + 20, rx + 24 + tw(a, 40, 800), y + 60);
    }
  });
  reveal(t, 'aw', 'Award-winning', rx, 690, 72, 800, C.ink, 27.125);
  captionRow(t, 'awc', 'Golden Service Awards  ·  Green Apple Environment Award  ·  Green World Award', rx, 770, rw, 27.375);
  // technical note in the corner
  reveal(t, 'note', '30 years · 3 ISO standards · 1 partner', ox + 96, 1016 - 60, 19, 500, C.g3, 24.0, 1e9, { pass: true });
}
function sceneD_E(t) {
  const ox = 3840, x = ox + 96;
  guides(t, ox);
  // D: the company's own claim
  reveal(t, 'dLead', 'Because', x, 330, 44, 600, C.g3, 30.0, 34.5, { pass: true });
  if (t < 34.75 + E8) {
    reveal(t, null, L.d1a, x, 500, 122, 800, C.ink, 30.125, 34.625);
    // "cost" is a separate piece so the knife can take it alone
    knife(t, 33.25, { x: x + L.d1aw, y: 500 - 92, w: L.d1w, h: 92 }, () => {
      reveal(t, null, 'cost', x + L.d1aw, 500, 122, 800, C.ink, 30.125, 34.625);
    });
    if (t >= 30.125 && t < 33.25) reg('d1', "Responsibility isn't a cost", x, 410, x + L.d1aw + L.d1w, 520);
    else if (t >= 33.25 && t < 34.625) reg('d1b', "Responsibility isn't a", x, 410, x + L.d1aw, 520, true, true);
    reveal(t, 'd2', "It's an advantage", x, 680, 122, 800, C.ink, 32.2, 34.75);
  }
  // E: the people
  if (t >= 34.5) {
    knife(t, 37.725, { x, y: 470 - 104, w: tw('No one is', 140, 800), h: 104 }, () => {
      reveal(t, 'e1', 'No one is', x, 470, 140, 800, C.ink, 35.0);
    });
    knife(t, 37.6, { x, y: 690 - 104, w: L.e2w, h: 104 }, () => {
      reveal(t, 'e2', 'just a cleaner', x, 690, 140, 800, C.ink, 35.25);
    });
    reveal(t, 'eLead', 'Our people are', x, 420, 44, 600, C.g3, 38.0, 1e9, { pass: false });
    reveal(t, 'e3', 'the beating heart', x, 590, 140, 800, C.ink, 38.125);
    reveal(t, 'e4', 'of the business', x, 760, 140, 800, C.ink, 38.375);
  }
}
function sceneF(t) {
  if (t < 41.0) return;
  for (const b of L.wall) building(t, b.ox, b.oy, b.b, b.f, {});
  const a = L.wall[0], z = L.wall[L.wall.length - 1];
  ctx.fillStyle = C.ink; ctx.fillRect(a.x - 60, WALL_Y, (z.x + z.w - a.x + 120) * seg(t, 42.75, 43.5), 3);
}
let LOGO = null;
function endCard(t) {
  if (t < 45.0 - 0.5) return;
  screen();
  const p = E(seg(t, 45.0 - 0.5, 45.0));
  ctx.fillStyle = C.paper; ctx.fillRect(0, 0, W * p, H);
  if (p < 1) return;
  // the grid shows through, faint
  ctx.fillStyle = '#EFEFEC';
  for (let i = 0; i <= 12; i++) ctx.fillRect(colX(i) - (i ? 24 : 0) - 0.5, 0, 1, H);
  reveal(t, 'endT', 'Key Enviro Solutions', L.endT.x, L.endT.y, 150, 800, C.ink, 45.25, 1e9, { world: false });
  reveal(t, 'endS', 'Commercial cleaning & facilities management', 96, 600, 34, 500, C.g3, 45.5, 1e9, { world: false });
  const rl = seg(t, 45.5, 46.25);
  ctx.fillStyle = C.ink; ctx.fillRect(96, 790, (1824 - 96) * rl, 1.5);
  reveal(t, 'eWeb0', 'Web', 96, 830, 18, 500, C.g3, 45.75, 1e9, { world: false, pass: true });
  reveal(t, 'eTel0', 'Call', colX(5), 830, 18, 500, C.g3, 46, 1e9, { world: false, pass: true });
  reveal(t, 'eQ0', 'Get in touch', colX(9), 830, 18, 500, C.g3, 46.25, 1e9, { world: false, pass: true });
  reveal(t, 'eWeb', 'keyenvirosolutions.co.uk', 96, 880, 38, 700, C.ink, 45.875, 1e9, { world: false });
  reveal(t, 'eTel', '01622 817 999', colX(5), 880, 38, 700, C.ink, 46.125, 1e9, { world: false });
  reveal(t, 'eQ', 'Request a quote', colX(9), 880, 38, 700, C.ink, 46.375, 1e9, { world: false });
  // the client's logo, small, bottom right of the top band
  if (LOGO && t >= 46.75 - E8) {
    const lw = 250, lh = lw * LOGO.height / LOGO.width, lx = 1824 - lw, ly = 96;
    const k = E(seg(t, 46.75 - E8, 46.75));
    ctx.save(); ctx.beginPath(); ctx.rect(lx, ly, lw * k, lh); ctx.clip();
    ctx.drawImage(LOGO, lx, ly, lw, lh); ctx.restore();
  }
}

// ---------- subtitles: part of the layout, column 1 ----------
const SUBS = SCRIPT.map((l, i) => {
  const next = SCRIPT[i + 1] ? SCRIPT[i + 1].t : DUR;
  const t1 = Math.min(next - 0.05, l.t + Math.max(1.8, l.dur + 0.6));
  if (t1 - l.t < Math.max(1.8, l.dur + 0.6) - 0.06) throw new Error('subtitle hold too short: ' + l.id);
  return { t0: l.t, t1, words: l.words, text: l.words.map(w => w[0]).join(' ') };
});
function subs(t) {
  if (NOSUB) return;
  screen();
  for (const s of SUBS) {
    if (t < s.t0 - E16 || t > s.t1 + E16) continue;
    const size = 34, y = 1012;
    font(size, 700);
    let x = 96;
    const out = E(seg(t, s.t1, s.t1 + E16));
    ctx.save(); ctx.beginPath(); ctx.rect(80, y - size, 1760, size * 1.35); ctx.clip();
    for (const [w, wt] of s.words) {
      const ta = Math.round((s.t0 + wt) * 24) / 24;
      const p = E(seg(t, ta - E16, ta));
      if (p > 0) {
        ctx.fillStyle = C.ink;
        ctx.fillText(w, x, y + (1 - p) * size * 1.2 - out * size * 1.3);
      }
      x += ctx.measureText(w + ' ').width;
    }
    ctx.restore();
  }
}
function counter(t) {
  screen();
  const bar = Math.min(25, Math.floor(t / (4 * BEAT)) + 1);
  font(16, 500); ctx.fillStyle = C.g3;
  const s = `bar ${String(bar).padStart(2, '0')} / 25  ·  120 bpm`;
  ctx.fillText(s, colX(10), 62);
  reg('bar', s, colX(10), 48, colX(10) + ctx.measureText(s).width, 66, false, true);
  if (t > 1.0 && t < 10.5) {
    let n = 0; for (const fl of CLEAN) for (const c of fl) if (t >= c.t) n++;
    const r = `12 bays × 8 floors  ·  clean ${String(n).padStart(2, '0')} / 96`;
    ctx.fillText(r, 96, 62);
    reg('ro', r, 96, 48, 96 + ctx.measureText(r).width, 66, false, true);
  }
}

// ---------- frame ----------
function render(t) {
  t = clamp(t, 0, DUR - 1e-4);
  TX = [];
  const [cx, cy, s] = camT(t); CAM = { cx, cy, s };
  screen(); ctx.fillStyle = C.page; ctx.fillRect(0, 0, W, H);
  applyCam();
  if (t < 24.5) sceneA_B(t);
  if (t > 22.0 && t < 31.0) sceneC(t);
  if (t > 29.0 && t < 43.0) sceneD_E(t);
  sceneF(t);
  counter(t);
  endCard(t);
  drawDot(t);
  subs(t);
}

// ---------- sound events (for the mixer) ----------
function events() {
  const ev = [];
  const e = (t, type, o = {}) => ev.push({ t: +t.toFixed(4), type, ...o });
  e(0.5, 'dot'); e(0.5, 'pen', { d: 1.5 });
  for (let f = 0; f < B.floors; f++) e(FLOOR_IN(f), 'slap', { i: f });
  for (const fl of CLEAN) for (const c of fl) e(c.t, 'tick');
  e(10.0, 'slide');
  [10.5, 11.25, 12.5].forEach(x => e(x, 'clack'));
  LABELS.forEach(([, x]) => e(x, 'clack', { v: 0.7 }));
  e(22.5, 'slide'); e(23.0, 'thunk'); e(23.5, 'clack');
  [25.25, 25.5, 25.75, 27.125].forEach(x => e(x, 'stamp'));
  e(29.5, 'slide'); e(30.125, 'clack'); e(32.2, 'clack');
  e(33.25, 'knife'); e(34.625, 'paper'); e(35.0, 'clack'); e(35.25, 'clack');
  e(37.6, 'knife'); e(37.725, 'knife'); e(38.125, 'clack'); e(38.375, 'clack');
  HEART.forEach((x, i) => e(x, 'heart', { v: i % 2 ? 0.7 : 1 }));
  e(41.5, 'slide'); e(42.5, 'whoosh', { d: 1.5 }); e(42.75, 'pen', { d: 0.75 });
  e(44.5, 'paper'); e(45.25, 'clack'); e(45.5, 'pen', { d: 0.75 }); e(45.75, 'dot');
  [45.875, 46.125, 46.375].forEach(x => e(x, 'clack', { v: 0.6 }));
  e(46.75, 'stamp', { v: 0.5 });
  return ev.sort((a, b) => a.t - b.t);
}

// ---------- boot ----------
(async () => {
  await Promise.all([300, 500, 600, 650, 700, 800].map(w => document.fonts.load(`${w} 100px ${FONT}`)));
  LOGO = await new Promise(r => { const im = new Image(); im.onload = () => r(im); im.onerror = () => r(null); im.src = 'logo.png'; });
  layout();
  // set the wall framing key now that it is measured
  camT = track(CAMKEYS());
  window.DUR = DUR;
  window.EV = events();
  window.SUBS = SUBS.map(s => ({ t0: s.t0, t1: s.t1, text: s.text }));
  window.TEXTS = tt => { render(tt); return TX.slice(); };
  window.render = render;
  window.READY = true;
  render(Number(Q.get('t') || 0));
})();
