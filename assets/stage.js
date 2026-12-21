// Draws the archer on the sticky canvas and lets the scroll position move the shot and the camera.
import { pose, T } from './archer.js';

const canvas = document.querySelector('.stage canvas');
const g = canvas.getContext('2d');
const css = getComputedStyle(document.documentElement);
const tone = (name) => css.getPropertyValue(`--${name}`).trim();
const C = { stage: tone('stage'), body: tone('stage-raised'), bodyFar: tone('stage-card'), cream: tone('cream'), sage: tone('sage'), sand: tone('sand'), bow: tone('sand-deep'), forest: tone('forest') };
const still = matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(max-width:859px) and (orientation:portrait),(max-width:559px)'); // same query as home.css

const TARGET_X = 26, AIM_Y = 1.18;

// One entry per [data-key] element, in page order. az: 0 = facing the archer's chest, -90 = looking down the range.
const KEYS = {
  hero:    { t: 5,    az: 28,  el: 3,  dist: 5.7, look: [0.46, 0.72, 0], fly: 0 },
  setup:   { t: 1.3,  az: 0,   el: 2,  dist: 7.6, look: [0.3, -0.1, 0], fly: 0 },
  draw:    { t: 2.5,  az: -12, el: 5,  dist: 5.4, look: [0.4, 0.75, 0], fly: 0 },
  hold:    { t: 5.2,  az: 14,  el: 4,  dist: 3.7, look: [0.28, 1.12, 0], fly: 0 },
  release: { t: 6.52, az: -48, el: 9,  dist: 5.2, look: [0.5, 1.0, 0], fly: 0.05 },
  follow:  { t: 7.3,  az: -64, el: 7,  dist: 6.6, look: [1.2, 0.8, 0], fly: 0.42 },
  flight:  { t: 7.4,  az: -70, el: 3,  dist: 5.5, look: [17, 1.1, 0], fly: 0.86 },
  impact:  { t: 7.4,  az: -76, el: 2,  dist: 6,   look: [TARGET_X, AIM_Y, 0], fly: 1 },
  through: { t: 7.4,  az: -90, el: 0,  dist: 0.12, look: [TARGET_X, AIM_Y, 0], fly: 1 },
};

const marks = [...document.querySelectorAll('[data-key]')];
const phases = [...document.querySelectorAll('.phases a')];
const strip = document.querySelector('.phases'), fill = strip.querySelector('.fill');
let W = 0, H = 0, wide = true, centres = [], at = 0, visible = true, queued = false, last = 0, introFrom = 0;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (k) => k * k * (3 - 2 * k);
const mix = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => mix(v, b[i], k)) : a + (b - a) * k);

function measure() {
  const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
  W = r.width; H = r.height; wide = !narrow.matches;
  canvas.width = W * dpr; canvas.height = H * dpr;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  centres = marks.map((m) => { const b = m.getBoundingClientRect(); return b.top + scrollY + b.height / 2; });
  request();
}

/** Position in the list of keys, as a number such as 2.4. */
function wanted() {
  const y = scrollY + innerHeight / 2;
  if (y <= centres[0]) return 0;
  for (let i = 1; i < centres.length; i++) if (y < centres[i]) return i - 1 + (y - centres[i - 1]) / (centres[i] - centres[i - 1]);
  return centres.length - 1;
}

function stateAt(u) {
  const i = Math.min(Math.floor(u), marks.length - 1), n = Math.min(i + 1, marks.length - 1);
  const a = KEYS[marks[i].dataset.key], b = KEYS[marks[n].dataset.key];
  // rest around each step so its picture stands still while its text is read
  const k = i < 5 ? smooth(clamp((u - i - 0.18) / 0.64)) : u - i;
  const s = {};
  for (const p in a) s[p] = mix(a[p], b[p], k);
  if (!wide && i === 0) { s.look = mix([0.4, 0.86, 0], s.look, k); s.dist *= mix(0.86, 1, k); } // on a phone the text covers the legs, so frame the upper body
  s.dist = Math.exp(mix(Math.log(a.dist), Math.log(b.dist), k)); // even zoom speed
  return s;
}

function camera({ az, el, dist, look }) {
  const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e);
  const focus = clamp((dist - 1) / 4); // the target ends in the middle of the screen, the archer beside the text
  const cx = W * (wide ? mix(0.5, 0.68, focus * side) : 0.5), cy = H * (wide ? 0.5 : mix(0.5, 0.33, focus * side));
  const f = wide ? Math.min(H * 1.25, W * 0.8) : Math.min(H * 0.7, W * 1.35);
  return ([x, y, z]) => {
    x -= look[0]; y -= look[1]; z -= look[2];
    const x1 = x * ca - z * sa, z1 = x * sa + z * ca, y1 = y * ce - z1 * se, d = dist - (y * se + z1 * ce);
    return { x: cx + (x1 * f) / d, y: cy - (y1 * f) / d, d, s: f / d };
  };
}
let side = 1;

const NEAR = 0.25;
function line(pts, width, color, alpha = 1) {
  g.globalAlpha = alpha; g.strokeStyle = color; g.beginPath();
  let on = false;
  for (const p of pts) { if (p.d < NEAR) { on = false; continue; } if (on) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); on = true; }
  g.lineWidth = width; g.stroke(); g.globalAlpha = 1;
}
function dot(p, r, color) { if (p.d < NEAR) return; g.fillStyle = color; g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.fill(); }

/** Tapered limb: two circles and the quad between them. */
function limb(a, b, ra, rb, color) {
  if (a.d < NEAR || b.d < NEAR) return;
  const A = ra * a.s, B = rb * b.s, n = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2, nx = Math.cos(n), ny = Math.sin(n);
  g.fillStyle = color; g.beginPath();
  g.moveTo(a.x + nx * A, a.y + ny * A); g.lineTo(b.x + nx * B, b.y + ny * B);
  g.lineTo(b.x - nx * B, b.y - ny * B); g.lineTo(a.x - nx * A, a.y - ny * A); g.fill();
  dot(a, A, color); dot(b, B, color);
}

function ring(P, centre, r, plane, n = 72) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const c = Math.cos((i / n) * 6.2832) * r, s = Math.sin((i / n) * 6.2832) * r;
    return P(plane === 'floor' ? [centre[0] + c, centre[1], centre[2] + s] : [centre[0], centre[1] + s, centre[2] + c]);
  });
}

const BOW_SHAPE = [[0, 0], [0.05, 0.3], [0, 0.55], [-0.12, 0.95], [-0.3, 1.28], [-0.24, 1.5]];
const BOW_CURVE = BOW_SHAPE.slice(1).flatMap((b, i) => {
  const a = BOW_SHAPE[i], p = BOW_SHAPE[i - 1] ?? [a[0], -b[1]], n = BOW_SHAPE[i + 2] ?? b;
  return Array.from({ length: 6 }, (_, k) => k / 6).map((u) => a.map((v, d) => 0.5 * (2 * v + (b[d] - p[d]) * u + (2 * p[d] - 5 * v + 4 * b[d] - n[d]) * u * u + (3 * v - p[d] - 3 * b[d] + n[d]) * u ** 3)));
}).concat([BOW_SHAPE.at(-1)]);
function bowPoints(grip, drawn, dir) {
  const up = dir > 0 ? 1 : -1;
  return BOW_CURVE.map(([f, y]) => { const k = (y / 1.5) ** 2 * drawn; return [grip[0] + f - 0.3 * k, grip[1] + up * (y - 0.16 * k), grip[2]]; });
}

function draw(s, clock) {
  const P = camera(s), { j, drawn, gone, after } = pose(s.t, clock);
  g.globalAlpha = 1; g.fillStyle = C.stage; g.fillRect(0, 0, W, H);
  g.lineCap = g.lineJoin = 'round';

  // range floor
  for (const r of [0.9, 1.9, 3.1, 4.5]) line(ring(P, [0, -1.92, 0], r, 'floor'), 1.2, C.sage, 0.2);
  for (const z of [-2.2, 2.2]) line(Array.from({ length: 27 }, (_, x) => P([x, -1.92, z])), 1.2, C.sage, 0.16);

  target(P, s);

  const grip = [j.lWrist[0] + 0.12, j.lWrist[1] + 0.04, j.lWrist[2]], hand = [j.rWrist[0] + 0.1, j.rWrist[1] + 0.03, j.rWrist[2]];
  const q = Object.fromEntries(Object.entries(j).map(([k, v]) => [k, P(v)]));

  // body, far parts first
  const parts = [
    ['rHip', 'rKnee', 0.155, 0.1], ['rKnee', 'rAnkle', 0.1, 0.06], ['rAnkle', 'rToe', 0.075, 0.055],
    ['lHip', 'lKnee', 0.155, 0.1], ['lKnee', 'lAnkle', 0.1, 0.06], ['lAnkle', 'lToe', 0.075, 0.055],
    ['rShoulder', 'rElbow', 0.1, 0.075], ['rElbow', 'rWrist', 0.075, 0.05], ['lShoulder', 'lElbow', 0.1, 0.075], ['lElbow', 'lWrist', 0.075, 0.05],
  ].map(([a, b, ra, rb]) => ({ d: (q[a].d + q[b].d) / 2, f: (c) => limb(q[a], q[b], ra, rb, c) }));
  const trunkD = (q.lShoulder.d + q.rShoulder.d + q.lHip.d + q.rHip.d) / 4;
  const waist = [0.17, -0.17].map((x) => P([x, 0.36, 0]));
  parts.push({ d: trunkD, f: (c) => {
    const t = [q.lShoulder, waist[0], q.lHip, q.rHip, waist[1], q.rShoulder];
    if (t.some((p) => p.d < NEAR)) return;
    g.fillStyle = g.strokeStyle = c; g.lineWidth = 0.2 * q.lShoulder.s; g.beginPath();
    g.moveTo(t[0].x, t[0].y); g.quadraticCurveTo(t[1].x, t[1].y, t[2].x, t[2].y);
    g.lineTo(t[3].x, t[3].y); g.quadraticCurveTo(t[4].x, t[4].y, t[5].x, t[5].y);
    g.closePath(); g.stroke(); g.fill();
  } });
  const crown = P([j.head[0], 1.56, j.head[2] - 0.02]), chin = P(mix(j.head, j.nose, 0.5).map((v, i) => (i === 1 ? 1.33 : v)));
  const neck = P([(j.lShoulder[0] + j.rShoulder[0]) / 2, 1.02, 0]);
  parts.push({ d: q.head.d, f: (c) => { limb(neck, q.head, 0.115, 0.1, c); dot(crown, 0.2 * crown.s, c); limb(crown, chin, 0.19, 0.1, c); limb(q.head, q.nose, 0.12, 0.03, c); } });
  parts.sort((a, b) => b.d - a.d).forEach((p) => p.f(p.d > trunkD + 0.02 ? C.bodyFar : C.body));

  // bow, string, stabiliser
  const upper = bowPoints(grip, drawn, 1), lower = bowPoints(grip, drawn, -1);
  const size = P(grip).s;
  const tips = [P(upper.at(-1)), P(lower.at(-1))];
  const rest = [grip[0] - 0.24, grip[1], grip[2]], shake = gone && after < 0.4 ? Math.sin(after * 90) * 0.05 * (1 - after / 0.4) : 0;
  const held = !gone && s.t > 0.8;
  line([tips[0], P(held ? hand : [rest[0] + shake, rest[1], rest[2]]), tips[1]], Math.max(1, 0.012 * size), C.cream, 0.9);
  line([P(grip), P([grip[0] + 0.95, grip[1] - 0.05, grip[2]])], Math.max(1.5, 0.028 * size), C.bow);
  for (const half of [upper, lower]) curve(half.map(P), 0.075, 0.03);

  // what the app sees: joints and bones. Bow arm sand, drawing arm sage, as in the app
  const bone = Math.max(2, 0.034 * q.lHip.s), chain = (names, color) => { const pts = names.map((n) => q[n]); line(pts, bone, color); pts.forEach((p) => dot(p, bone * 1.35, C.cream)); };
  chain(['lHip', 'lKnee', 'lAnkle'], C.cream); chain(['rHip', 'rKnee', 'rAnkle'], C.cream);
  chain(['lShoulder', 'lHip', 'rHip', 'rShoulder', 'lShoulder'], C.cream);
  chain(['lShoulder', 'lElbow', 'lWrist'], C.sand); chain(['rShoulder', 'rElbow', 'rWrist'], C.sage);

  guides(P, s, j, hand, grip);
  dot(P(hand), 0.045 * size, C.cream); dot(P(grip), 0.05 * size, C.cream);
  arrow(P, s, held ? hand : rest, grip);
}

function curve(p, thick, thin) {
  if (p.some((a) => a.d < NEAR)) return;
  for (let i = 0; i < p.length - 1; i++) line([p[i], p[i + 1]], Math.max(1.5, mix(thick, thin, i / (p.length - 2)) * p[i].s), C.bow);
}

/** Thin construction lines for the part of the body each step talks about. */
function guides(P, s, j, hand, grip) {
  const near = (k) => clamp(1 - Math.abs(s.t - KEYS[k].t) / 0.5) * clamp(1 - s.fly * 3);
  const dashed = (pts, alpha) => { if (alpha <= 0) return; g.setLineDash([2, 7]); line(pts.map(P), 2, C.sage, alpha); g.setLineDash([]); };
  dashed([[j.lAnkle[0], -2.02, 0], [j.rAnkle[0], -2.02, 0]], near('setup'));
  dashed([[0, -1.92, 0], [0, 1.95, 0]], near('setup'));
  if (s.t > T.setup) dashed(Array.from({ length: 14 }, (_, i) => { const w = pose(mix(T.draw, Math.max(T.draw, s.t), i / 13), 0).j.rWrist; return [w[0] + 0.1, w[1] + 0.03, w[2]]; }), near('draw'));
  dashed([[j.rElbow[0] - 0.7, hand[1], hand[2] - 0.45], hand, [grip[0] + 0.9, grip[1], grip[2]]], s.az > 0 ? near('hold') : 0);
}

const SHAFT = 1.38, ARC = 0.9, START = [0.3, 1.23, 0.15];
// Where the nock stops so that the tip is exactly on the middle of the target: one shaft back along the arrow's last direction.
const END = (() => {
  let end = [TARGET_X - SHAFT, AIM_Y, 0];
  for (let i = 0; i < 5; i++) {
    const m = (end[1] - START[1] - Math.PI * ARC) / (end[0] - START[0]), n = Math.hypot(1, m);
    end = [TARGET_X - SHAFT / n, AIM_Y - (SHAFT * m) / n, 0];
  }
  return end;
})();
function arrow(P, s, nock, grip) {
  const f = s.fly, dir = [1, (grip[1] - nock[1]) * 0.4, 0];
  let tail = nock;
  if (f > 0) {
    // the flight: a shallow arc to the centre of the target; the trail is the curve from the logo
    const path = (k) => { const p = mix(START, END, k); p[1] += Math.sin(Math.PI * k) * ARC; return p; };
    tail = path(f);
    dir[1] = (END[1] - START[1] + Math.cos(Math.PI * f) * Math.PI * ARC) / (END[0] - START[0]); // slope of the path
    const from = Math.max(0, f - 0.4), pts = Array.from({ length: 28 }, (_, i) => P(path(mix(from, f, i / 27))));
    pts.slice(1).forEach((p, i) => line([pts[i], p], clamp(0.05 * p.s, 0.8, 9) * ((i + 1) / 27), C.sand, 0.9));
  }
  const n = Math.hypot(...dir), at3 = (k) => tail.map((v, i) => v + (dir[i] / n) * k);
  const a = P(at3(0)), b = P(at3(SHAFT));
  if (s.dist < 1) return;
  if (f > 0.9) line([a, b], Math.max(4, 0.05 * a.s), C.stage); // dark edge, so the cream shaft shows on the cream middle
  line([a, b], Math.max(1.5, 0.022 * a.s), C.cream);
  for (const v of [0.07, -0.07]) line([P(at3(0.3)), P(add2(at3(0.06), v)), P(at3(0.1))], Math.max(1, 0.02 * a.s), C.cream);
}
const add2 = (p, v) => [p[0], p[1] + v, p[2]];

function target(P, s) {
  const c = [TARGET_X, AIM_Y, 0];
  const disc = (r, color) => { const pts = ring(P, c, r, 'face', 180); if (pts[0].d < 0.02) return; g.fillStyle = color; g.beginPath(); pts.forEach((p) => g.lineTo(p.x, p.y)); g.fill(); };
  if (s.az > -20) return; // out of the picture until the camera turns down the range
  disc(1.9, C.forest); disc(1.5, C.stage); disc(1.12, C.sage); disc(0.78, C.stage); disc(0.44, C.sand); disc(0.13, C.cream);
}

function frame(now) {
  queued = false;
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
  const goal = wanted();
  let s;
  if (still.matches) {
    at = Math.min(5, Math.round(goal)); s = stateAt(at); s = { ...s, ...KEYS[marks[at].dataset.key] };
  } else {
    at += (goal - at) * (1 - Math.exp(-dt * 9));
    if (Math.abs(goal - at) < 0.0005) at = goal;
    s = stateAt(at);
    if (introFrom && at < 0.5) { // the one entrance: the archer raises the bow and draws
      const k = clamp((now - introFrom) / 2200); s.t = Math.min(s.t, mix(0.5, KEYS.hero.t, 1 - (1 - k) ** 2));
      if (k === 1) introFrom = 0;
    }
  }
  side = clamp(6.6 - at);
  draw(s, still.matches ? 0 : now / 1000);
  progress();
  if (visible && !still.matches) request();
}
function request() { if (!queued) { queued = true; requestAnimationFrame(frame); } }

let current = -1;
function progress() {
  const i = clamp(Math.round(at) - 1, -1, 4);
  strip.classList.toggle('on', at > 0.45 && at < 5.7);
  fill.style.transform = `scaleX(${clamp((at - 0.5) / 5)})`;
  if (i === current) return;
  current = i;
  phases.forEach((a, n) => (n === i ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current')));
}

new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) request(); }).observe(canvas);
new ResizeObserver(measure).observe(canvas);
addEventListener('load', measure);
document.fonts?.ready.then(measure);
still.addEventListener('change', measure);
addEventListener('scroll', request, { passive: true });
measure();
at = wanted();
if (!still.matches && at < 0.3) introFrom = performance.now();
