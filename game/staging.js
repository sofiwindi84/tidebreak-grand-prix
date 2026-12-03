// Staged scenes for screenshots (?shot=cover|start|drift|finish). Each one
// places the cars on the circuit in a real race situation, then lets the
// normal simulation run, so every screenshot is a genuine render of the game.
import { TUNING } from './tuning.js';
import { trackPointAt } from './track.js';
import { emitSkid, emitSmoke } from './particles.js';

function placeOnTrack(track, car, sFraction, lateral, speed) {
  const s = sFraction * track.totalLength;
  const pose = trackPointAt(track, s);
  car.x = pose.x + pose.nx * lateral;
  car.y = pose.y + pose.ny * lateral;
  car.angle = Math.atan2(pose.ty, pose.tx);
  const sp = speed || 0;
  car.velX = Math.cos(car.angle) * sp;
  car.velY = Math.sin(car.angle) * sp;
  car.speed = sp;
  car.nextCheckpoint = Math.floor(sFraction * TUNING.checkpointCount) + 1;
}

export function applyShot(shot, world) {
  const { track, cars, player, particles } = world;
  const rivals = cars.filter((c) => c !== player);
  if (shot === 'start') {
    // Grid, countdown held at "1": engines on the lights.
    world.phase = 'countdown';
    world.countdownLeft = 1.0;
    return;
  }
  if (shot === 'cover') {
    // Lap 2, nose to tail through the middle sector, player sliding wide.
    player.lap = 2;
    player.lapStart = 61.2;
    placeOnTrack(track, player, 0.46, 18, 385);
    player.angle += 0.22;
    player.drifting = true;
    placeOnTrack(track, rivals[0], 0.472, -12, 390);
    rivals[0].lap = 2;
    placeOnTrack(track, rivals[1], 0.443, -20, 372);
    rivals[1].lap = 2;
    placeOnTrack(track, rivals[2], 0.43, 24, 366);
    rivals[2].lap = 2;
    world.phase = 'racing';
    world.raceTime = 74.6;
    for (let i = 0; i < 14; i += 1) {
      emitSkid(particles, player);
      player.x -= Math.cos(player.angle) * 9;
      player.y -= Math.sin(player.angle) * 9;
    }
    emitSmoke(particles, player);
    return;
  }
  if (shot === 'drift') {
    // Hairpin at the top of the circuit: full opposite lock, smoke and marks.
    player.lap = 2;
    player.lapStart = 118.4;
    placeOnTrack(track, player, 0.635, 26, 240);
    player.angle += 0.55;
    player.drifting = true;
    placeOnTrack(track, rivals[0], 0.66, -10, 255);
    rivals[0].lap = 2;
    placeOnTrack(track, rivals[1], 0.61, -24, 232);
    rivals[1].lap = 2;
    placeOnTrack(track, rivals[2], 0.60, 20, 226);
    rivals[2].lap = 2;
    world.phase = 'racing';
    world.raceTime = 131.9;
    for (let i = 0; i < 22; i += 1) {
      emitSkid(particles, player);
      player.x -= Math.cos(player.angle) * 7;
      player.y -= Math.sin(player.angle) * 7;
      emitSmoke(particles, player);
    }
    return;
  }
  if (shot === 'finish') {
    // The chequered flag: player first across the line on the final lap.
    player.lap = TUNING.lapsToWin;
    player.lapStart = 196.3;
    placeOnTrack(track, player, 0.995, 0, 350);
    player.finished = true;
    player.finishTime = 214.8;
    player.bestLapTime = 68.4;
    player.lastLapTime = 69.1;
    placeOnTrack(track, rivals[0], 0.982, -14, 340);
    rivals[0].lap = TUNING.lapsToWin;
    rivals[0].finished = true;
    rivals[0].finishTime = 216.9;
    placeOnTrack(track, rivals[1], 0.968, 16, 330);
    rivals[1].lap = TUNING.lapsToWin;
    placeOnTrack(track, rivals[2], 0.951, -18, 322);
    rivals[2].lap = TUNING.lapsToWin;
    world.phase = 'finished';
    world.raceTime = 214.8;
    world.standings = world.computeStandings();
    return;
  }
}
