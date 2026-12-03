// The Marlin Bay circuit: a closed loop of asphalt defined by control points,
// smoothed with Catmull-Rom splines into a dense centerline. Every distance,
// checkpoint and racing-line query in the game goes through this module.
import { TUNING } from './tuning.js';

export const CONTROL_POINTS = [
  [420, 1420], [920, 1540], [1520, 1510], [2060, 1380],
  [2310, 1100], [2260, 800], [1960, 620], [1900, 350],
  [1600, 220], [1150, 300], [900, 560], [600, 500],
  [350, 700], [300, 1060],
];

const SAMPLES_PER_SEGMENT = 18;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
    (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
    (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
    (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
    (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, y];
}

function buildCenterline() {
  const pts = [];
  const n = CONTROL_POINTS.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      pts.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  return pts;
}

export function buildTrack() {
  const points = buildCenterline();
  const cumulative = [0];
  for (let i = 1; i <= points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i % points.length];
    cumulative.push(cumulative[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const totalLength = cumulative[points.length];
  const checkpoints = [];
  for (let c = 0; c < TUNING.checkpointCount; c += 1) {
    const idx = Math.floor((c * points.length) / TUNING.checkpointCount);
    checkpoints.push(points[idx]);
  }
  // Two boost pads: one on the long bottom straight, one on the top straight.
  const boostPads = [
    { s: totalLength * 0.10, length: 170 },
    { s: totalLength * 0.58, length: 150 },
  ];
  return { points, cumulative, totalLength, checkpoints, boostPads };
}

// Arc-length position on the centerline, with tangent and normal vectors.
export function trackPointAt(track, s) {
  const total = track.totalLength;
  let wrapped = s % total;
  if (wrapped < 0) wrapped += total;
  const { points, cumulative } = track;
  let lo = 0;
  let hi = cumulative.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (cumulative[mid] <= wrapped) lo = mid; else hi = mid;
  }
  const i0 = lo % points.length;
  const i1 = (lo + 1) % points.length;
  const segLen = cumulative[lo + 1] - cumulative[lo] || 1;
  const t = (wrapped - cumulative[lo]) / segLen;
  const x = points[i0][0] + (points[i1][0] - points[i0][0]) * t;
  const y = points[i0][1] + (points[i1][1] - points[i0][1]) * t;
  const tx = points[i1][0] - points[i0][0];
  const ty = points[i1][1] - points[i0][1];
  const len = Math.hypot(tx, ty) || 1;
  return { x, y, tx: tx / len, ty: ty / len, nx: -ty / len, ny: tx / len };
}

export function nearestOnTrack(track, x, y) {
  let best = 0;
  let bestD = Infinity;
  const { points } = track;
  for (let i = 0; i < points.length; i += 1) {
    const dx = points[i][0] - x;
    const dy = points[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  // Refine with the neighbouring segment for a smoother distance.
  const n = points.length;
  const prev = points[(best - 1 + n) % n];
  const curr = points[best];
  const next = points[(best + 1) % n];
  const dPrev = Math.hypot(x - prev[0], y - prev[1]);
  const dNext = Math.hypot(x - next[0], y - next[1]);
  const anchor = dPrev < dNext ? prev : next;
  const vx = curr[0] - anchor[0];
  const vy = curr[1] - anchor[1];
  const segLen2 = vx * vx + vy * vy || 1;
  let t = ((x - anchor[0]) * vx + (y - anchor[1]) * vy) / segLen2;
  t = Math.max(0, Math.min(1, t));
  const px = anchor[0] + vx * t;
  const py = anchor[1] + vy * t;
  return { dist: Math.hypot(x - px, y - py), x: px, y: py, index: best };
}

// Pose of a grid slot: s metres behind the start line, offset across the road.
export function gridPose(track, slot) {
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  const s = track.totalLength - 40 - row * 55;
  const pose = trackPointAt(track, s);
  const lateral = side * (TUNING.trackHalfWidth * 0.45);
  return {
    x: pose.x + pose.nx * lateral,
    y: pose.y + pose.ny * lateral,
    angle: Math.atan2(pose.ty, pose.tx),
  };
}
