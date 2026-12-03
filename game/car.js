// Arcade car physics shared by the player and the rivals: a velocity vector
// split into forward and lateral parts every tick, so drifts slide and grip
// bites. The track edge is a soft wall: scrape it and you lose speed.
import { TUNING } from './tuning.js';
import { nearestOnTrack } from './track.js';

export function makeCar(driver, x, y, angle) {
  return {
    driver,
    x, y, angle,
    velX: 0, velY: 0,
    speed: 0,
    drifting: false,
    offTrack: false,
    scraping: false,
    boosting: 0,
    boostMeter: 0.5,
    lap: 1,
    nextCheckpoint: 1,
    progress: 0,
    finished: false,
    finishTime: 0,
    lapStart: 0,
    lastLapTime: 0,
    bestLapTime: 0,
    spin: 0,
  };
}

export function stepCar(car, ctrl, dt, track, raceTime) {
  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  let fSpeed = car.velX * forwardX + car.velY * forwardY;
  let lSpeed = -car.velX * forwardY + car.velY * forwardX;

  const onBoostPad = track.boostPads.some((pad) => {
    const pose = nearestOnTrack(track, car.x, car.y);
    const s = (pose.index / track.points.length) * track.totalLength;
    const ds = Math.abs(s - pad.s);
    return ds < pad.length / 2 && pose.dist < TUNING.trackHalfWidth;
  });

  if (ctrl.throttle > 0) {
    fSpeed += TUNING.accel * ctrl.throttle * dt * (car.boosting > 0 ? 1.35 : 1);
  }
  if (ctrl.brake > 0) {
    fSpeed -= (fSpeed > 5 ? TUNING.brake : TUNING.accel * 0.55) * ctrl.brake * dt;
  }
  if (onBoostPad && fSpeed > 40) {
    fSpeed = Math.min(fSpeed + 260 * dt, TUNING.boostPadSpeed);
    car.boosting = TUNING.boostSeconds;
    car.boostMeter = Math.min(1, car.boostMeter + dt * 0.8);
  }
  if (car.boosting > 0) {
    car.boosting -= dt;
    if (ctrl.boost && car.boostMeter > 0.25) {
      fSpeed = Math.min(fSpeed + 200 * dt, TUNING.boostPadSpeed);
      car.boostMeter = Math.max(0, car.boostMeter - dt * 0.5);
    }
  } else {
    car.boostMeter = Math.min(1, car.boostMeter + dt * 0.06);
  }

  const topSpeed = TUNING.maxSpeed * (car.driver.topSpeed || 1) * (car.boosting > 0 ? 1.15 : 1);
  fSpeed = Math.max(-TUNING.reverseMax, Math.min(topSpeed, fSpeed));

  const speedFactor = Math.min(1, Math.abs(fSpeed) / 180);
  const steer = ctrl.steer * TUNING.turnRate * speedFactor * (car.driver.cornering || 1);
  car.drifting = Boolean(ctrl.drift && Math.abs(fSpeed) > 120);
  car.angle += steer * dt * (car.drifting ? 1.45 : 1) * (fSpeed < 0 ? -1 : 1);
  if (car.drifting) fSpeed *= TUNING.driftDrag;

  const grip = car.drifting ? TUNING.gripDrift : TUNING.gripNormal;
  lSpeed *= grip;

  const nx = Math.cos(car.angle);
  const ny = Math.sin(car.angle);
  car.velX = nx * fSpeed - ny * lSpeed;
  car.velY = ny * fSpeed + nx * lSpeed;
  car.x += car.velX * dt;
  car.y += car.velY * dt;
  car.speed = Math.hypot(car.velX, car.velY);

  const near = nearestOnTrack(track, car.x, car.y);
  car.offTrack = near.dist > TUNING.trackHalfWidth + 6;
  car.scraping = false;
  if (car.offTrack) {
    car.velX *= TUNING.offTrackDrag;
    car.velY *= TUNING.offTrackDrag;
    car.speed = Math.hypot(car.velX, car.velY);
  }
  const wallLimit = TUNING.trackHalfWidth + 26;
  if (near.dist > wallLimit) {
    const push = near.dist - wallLimit;
    const px = (car.x - near.x) / near.dist;
    const py = (car.y - near.y) / near.dist;
    car.x -= px * push;
    car.y -= py * push;
    car.velX *= TUNING.wallSlow;
    car.velY *= TUNING.wallSlow;
    car.speed = Math.hypot(car.velX, car.velY);
    car.scraping = true;
    car.spin = 0.35;
  }
  if (car.spin > 0) car.spin -= dt;

  // Checkpoint and lap bookkeeping, driven by the track's checkpoint ring.
  const cp = track.checkpoints[car.nextCheckpoint % TUNING.checkpointCount];
  if (Math.hypot(car.x - cp[0], car.y - cp[1]) < TUNING.checkpointRadius) {
    car.nextCheckpoint += 1;
    if (car.nextCheckpoint % TUNING.checkpointCount === 0 && car.nextCheckpoint > 0) {
      // Crossing the start line with every checkpoint banked: a lap is done.
      const start = track.checkpoints[0];
      if (Math.hypot(car.x - start[0], car.y - start[1]) < TUNING.checkpointRadius * 1.6) {
        const lapTime = raceTime - car.lapStart;
        car.lastLapTime = lapTime;
        if (car.bestLapTime === 0 || lapTime < car.bestLapTime) car.bestLapTime = lapTime;
        car.lap += 1;
        car.lapStart = raceTime;
        if (car.lap > TUNING.lapsToWin && !car.finished) {
          car.finished = true;
          car.finishTime = raceTime;
        }
      }
    }
  }
  const sAlong = (near.index / track.points.length) * track.totalLength;
  car.progress = (Math.min(car.lap, TUNING.lapsToWin + 1) - 1) * track.totalLength +
    ((car.nextCheckpoint % TUNING.checkpointCount) / TUNING.checkpointCount) * track.totalLength +
    (sAlong % (track.totalLength / TUNING.checkpointCount));
  return car;
}
