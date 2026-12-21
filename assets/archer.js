// A right-handed recurve archer as 3D joints over one shot. Unit: 1 = shoulder-to-hip length.
// x points at the target, y up, z toward the viewer (the archer's chest). Time in seconds.
export const T = { setup: 0.9, draw: 1.7, anchor: 3.2, release: 6.4, end: 8 };

const UPPER = 0.56, FORE = 0.52;
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const len = (a) => Math.hypot(...a);
const norm = (a) => a.map((v) => v / (len(a) || 1));
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const ease = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
const span = (t, a, b) => ease((t - a) / (b - a));

/** Two-bone arm: returns [elbow, hand]; the hand is pulled in when it is out of reach. */
function arm(shoulder, hand, pole) {
  let d = sub(hand, shoulder), l = len(d);
  const n = norm(d);
  if (l > (UPPER + FORE) * 0.998) { l = (UPPER + FORE) * 0.998; hand = add(shoulder, n, l); }
  const a = (UPPER ** 2 - FORE ** 2 + l * l) / (2 * l);
  const h = Math.sqrt(Math.max(0, UPPER ** 2 - a * a));
  const p = norm(add(pole, n, -dot(pole, n)));
  return [add(add(shoulder, n, a), p, h), hand];
}

const REST_BOW = [0.62, 0.12, 0.2], REST_DRAW = [-0.5, 0.08, 0.12];
const BOW = [1.44, 1.1, 0.04], NOCK = [1.02, 1.14, 0.08], ANCHOR = [0.1, 1.2, 0.17];

export function pose(t, clock = t) {
  const up = span(t, 0.1, T.setup), drawn = span(t, T.draw, T.anchor), gone = t >= T.release;
  const after = Math.max(0, t - T.release), lower = span(t, T.end - 0.4, T.end + 0.4);
  // small, slow sway while aiming; a real hold is never perfectly still
  const sway = up * (1 - lower), s = [0.004 * Math.sin(clock * 2.3) * sway, 0.007 * Math.sin(clock * 1.7 + 1) * sway, 0.004 * Math.sin(clock * 1.3) * sway];

  let bow = mix(REST_BOW, BOW, up);
  if (gone) bow = add(bow, [0.05 * ease(after / 0.15), -0.05 * ease(after / 0.5), 0]);
  bow = add(mix(bow, REST_BOW, lower), s);
  let hand = mix(mix(REST_DRAW, NOCK, up), ANCHOR, drawn);
  hand[1] += 0.09 * Math.sin(Math.PI * drawn);
  if (gone) hand = add(hand, mix([0, 0, 0], [-0.42, -0.03, -0.12], 1 - Math.exp(-after * 9)));
  hand = add(mix(hand, REST_DRAW, lower), s, 0.6);

  const lean = -0.02 * drawn;
  const j = {
    lShoulder: add([0.36 + lean, 1.0, 0.02 * drawn], s, 0.3), rShoulder: add([-0.36 + 0.07 * drawn + lean, 1 - 0.02 * drawn, -0.04 * drawn], s, 0.3),
    lHip: [0.2, 0, 0], rHip: [-0.2, 0, 0],
    lKnee: [0.29, -0.92, 0.03], rKnee: [-0.29, -0.92, 0.03],
    lAnkle: [0.37, -1.8, 0], rAnkle: [-0.37, -1.8, 0],
    lToe: [0.42, -1.9, 0.34], rToe: [-0.42, -1.9, 0.34],
    head: [0.03 + lean, 1.5, 0.05], nose: mix([0.03, 1.5, 0.29], [0.26 + lean, 1.49, 0.12], up * (1 - lower)),
  };
  [j.lElbow, j.lWrist] = arm(j.lShoulder, bow, [0, -1, -0.5]);
  [j.rElbow, j.rWrist] = arm(j.rShoulder, hand, [-0.6, -1, -0.5]);
  // At full draw the shoulder blade carries the elbow back in line with the arrow, which two rigid bones cannot reach.
  const back = gone ? 1 - lower : drawn;
  j.rElbow = mix(j.rElbow, add([-0.54, 1.25, -0.2], gone ? mix([0, 0, 0], [-0.12, -0.12, -0.06], 1 - Math.exp(-after * 7)) : [0, 0, 0]), back);
  return { j, up: up * (1 - lower), drawn: gone ? 0 : drawn, gone, after };
}
