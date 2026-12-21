// The app screens on the home page: the first replays its shot, the others move once when they come into view.
// No new pictures: the replay draws about 15 lines over the screenshot, 30 times a second, only while it is on screen.
import { pose } from './archer.js';

const still = matchMedia('(prefers-reduced-motion: reduce)');

if (!still.matches) {
  const once = new IntersectionObserver((all) => all.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.remove('wait'); once.unobserve(e.target);
  }), { threshold: 0.45 });
  document.querySelectorAll('[data-live]').forEach((el) => { el.classList.add('wait'); once.observe(el); });
}

// Positions below are pixels of app-shot.webp (640 wide); times are seconds on its timeline.
const canvas = document.getElementById('replay'), button = document.getElementById('play'), g = canvas.getContext('2d');
const TOP = 209, HEIGHT = 841, ANCHOR = 2.9, END = 7.1;
const PHASES = [[0.5, 'Set-up'], [2.1, 'Raise'], [ANCHOR, 'Draw'], [6.1, 'Anchor and hold'], [6.3, 'Release'], [END, 'Follow-through']];
const MODEL = [[0, 0], [0.5, 0.1], [2.1, 1.7], [ANCHOR, 3.2], [6.1, 6.4], [6.4, 6.9], [END, 8.4]]; // screenshot time to archer.js time
const PANEL = '#1D2F22', CARD = '#FFFCF4', CREAM = '#F0EFE6', INK = '#292D25', GREY = '#5A5E55';
let now = 0, last = 0, seen = false, playing = !still.matches, frame = 0;

const model = (t) => {
  const i = Math.max(1, MODEL.findIndex(([a]) => a >= t)), [a, x] = MODEL[i - 1], [b, y] = MODEL[i];
  return x + ((t - a) / (b - a)) * (y - x);
};
const sec = (t) => (Math.abs(t) < 0.05 ? 0 : t).toFixed(1);

function draw() {
  const k = canvas.width / 640, { j, gone } = pose(model(now), now), phase = PHASES.find(([to]) => now <= to)[1];
  const at = (n) => [261 + j[n][0] * 116, 437 - j[n][1] * 116];
  const line = (names, color) => { g.strokeStyle = color; g.beginPath(); names.forEach((n) => g.lineTo(...at(n))); g.stroke(); };
  const text = (s, x, y, size, weight, color) => { g.font = `${weight} ${size}px Roboto, system-ui, sans-serif`; g.fillStyle = color; g.fillText(s, x, y); };
  g.setTransform(k, 0, 0, k, 0, -TOP * k);
  g.clearRect(0, TOP, 640, HEIGHT);

  g.fillStyle = PANEL; g.fillRect(0, TOP + 1, 640, 504);
  text(`${phase} · ${sec(now - ANCHOR)} s`, 31, 246, 18.5, 700, '#fff');
  g.lineWidth = 5; g.lineCap = g.lineJoin = 'round';
  line(['lShoulder', 'lHip', 'lKnee', 'lAnkle', 'lToe'], CREAM); line(['rShoulder', 'rHip', 'rKnee', 'rAnkle', 'rToe'], CREAM);
  line(['lShoulder', 'rShoulder'], CREAM); line(['lHip', 'rHip'], CREAM);
  line(['rShoulder', 'rElbow', 'rWrist'], '#DD4B39'); line(['lShoulder', 'lElbow', 'lWrist'], '#4F8FF0');
  if (!gone && now > 0.5) { g.lineWidth = 2; g.setLineDash([8, 7]); line(['rWrist', 'lWrist'], '#F2B900'); g.setLineDash([]); }
  g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.fillStyle = PANEL;
  const joint = ([x, y]) => { g.beginPath(); g.arc(x, y, 5.6, 0, 7); g.fill(); g.stroke(); };
  for (const side of 'lr') {
    for (const n of ['Shoulder', 'Elbow', 'Hip', 'Knee', 'Ankle', 'Wrist']) joint(at(side + n));
    const [x, y] = at(side + 'Wrist'); joint([x + 9, y]);
  }
  const [x, y] = at('nose'); joint([x - 8, y + 9]); joint([x - 2, y + 9]); joint([x, y]);

  if (playing) { // the play sign becomes a pause sign
    g.fillStyle = '#A9C48B'; g.beginPath(); g.arc(67, 761, 32, 0, 7); g.fill();
    g.fillStyle = PANEL; g.fillRect(58, 751, 6, 20); g.fillRect(70, 751, 6, 20);
  }
  // time line: cover the still playhead and its two texts, then write the current ones
  g.fillStyle = CARD; g.fillRect(45, 856, 520, 34); g.fillRect(258, 888, 24, 19.5); g.fillRect(264, 965, 9, 22); g.fillRect(45, 1013, 400, 30);
  text(`${sec(now - ANCHOR)} s from the anchor · ${sec(now + 0.3)} / 7.9 s`, 51, 882, 20.5, 700, INK);
  text(`Playhead ${sec(now)} s · ${phase}`, 51, 1033, 17.5, 400, GREY);
  const head = 51 + now * 75.4;
  g.fillStyle = INK; g.fillRect(head - 1.5, 900, 3, 86); g.beginPath(); g.arc(head, 900, 8, 0, 7); g.fill();
}

function tick(t) {
  frame = 0;
  if (!playing || !seen) return;
  if (t - last > 30) { now += Math.min(t - last, 100) / 1000; if (now > END) now = 0; last = t; draw(); }
  frame = requestAnimationFrame(tick);
}
const run = () => { if (!frame) frame = requestAnimationFrame(tick); };
const label = () => button.setAttribute('aria-label', playing ? 'Pause the shot' : 'Play the shot');

button.addEventListener('click', () => { playing = !playing; label(); draw(); run(); });
new ResizeObserver(() => {
  canvas.width = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)); canvas.height = Math.round((canvas.width * HEIGHT) / 640);
  if (playing || now) draw(); // with reduced motion the screenshot stays until play is pressed
}).observe(canvas);
new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }, { threshold: 0.35 }).observe(canvas);
label(); button.hidden = false;
