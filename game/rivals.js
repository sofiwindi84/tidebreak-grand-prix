// The three rivals: each follows the racing line with its own personality —
// a different top speed, cornering grip and lateral offset — plus a whisper
// of rubber-banding so the field stays close for a whole race.
import { TUNING } from './tuning.js';
import { makeCar, stepCar } from './car.js';
import { trackPointAt, nearestOnTrack } from './track.js';

export function makeRival(driver, pose) {
  const car = makeCar(driver, pose.x, pose.y, pose.angle);
  car.wanderPhase = Math.random() * Math.PI * 2;
  return car;
}

function curvatureAhead(track, s, lookAhead) {
  const a = trackPointAt(track, s);
  const b = trackPointAt(track, s + lookAhead);
  const c = trackPointAt(track, s + lookAhead * 2);
  const v1x = b.x - a.x;
  const v1y = b.y - a.y;
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const cross = v1x * v2y - v1y * v2x;
  const len = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y) || 1;
  return Math.abs(cross) / len;
}

export function stepRival(car, dt, track, raceTime, playerProgress) {
  const near = nearestOnTrack(track, car.x, car.y);
  const s = (near.index / track.points.length) * track.totalLength;
  car.wanderPhase += dt * 0.6;
  const wander = Math.sin(car.wanderPhase) * 8;
  const lateral = (car.driver.offset || 0) + wander;
  const lookAhead = 60 + car.speed * 0.45;
  const target = trackPointAt(track, s + lookAhead);
  const tx = target.x + target.nx * lateral - car.x;
  const ty = target.y + target.ny * lateral - car.y;
  const targetAngle = Math.atan2(ty, tx);
  let diff = targetAngle - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;

  const curve = curvatureAhead(track, s, 90);
  let targetSpeed = TUNING.maxSpeed * (car.driver.topSpeed || 1) * (1 - Math.min(0.55, curve * 14));
  // Rubber-band: a rival far behind the player finds a little extra pace.
  const gap = playerProgress - car.progress;
  if (gap > 300) targetSpeed *= 1.06;
  if (gap < -300) targetSpeed *= 0.96;
  targetSpeed = Math.min(targetSpeed, TUNING.maxSpeed * 1.05);

  const ctrl = {
    steer: Math.max(-1, Math.min(1, diff * 2.2)),
    throttle: car.speed < targetSpeed ? 1 : 0,
    brake: car.speed > targetSpeed + 30 ? 0.7 : 0,
    drift: false,
    boost: false,
  };
  return stepCar(car, ctrl, dt, track, raceTime);
}
