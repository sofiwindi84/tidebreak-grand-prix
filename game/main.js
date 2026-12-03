// Tidebreak Grand Prix: the race itself. A fixed-timestep loop drives the
// countdown, the racing and the finish; the camera follows the player and
// the standings come from every car's progress around the circuit.
import { TUNING, DRIVERS } from './tuning.js';
import { buildTrack, gridPose, nearestOnTrack } from './track.js';
import { makeCar, stepCar } from './car.js';
import { makeRival, stepRival } from './rivals.js';
import { makeParticles, stepParticles, emitSkid, emitSmoke, emitSparks, emitStreaks } from './particles.js';
import { makeInput, readControl, consumeKey } from './input.js';
import { makeAudio, ensureAudio, setEngineSound, beep, fanfare, toggleMute } from './audio.js';
import { makeRenderer, decorateWorld, drawFrame } from './render.js';
import { applyShot } from './staging.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const track = buildTrack();
const renderer = makeRenderer(track);
decorateWorld(renderer, track, (x, y) => nearestOnTrack(track, x, y).dist);

const input = makeInput(canvas);
const audio = makeAudio();
const particles = makeParticles();

function buildCars() {
  const cars = [];
  DRIVERS.forEach((driver, i) => {
    const pose = gridPose(track, i);
    const car = i === 0 ? makeCar(driver, pose.x, pose.y, pose.angle) : makeRival(driver, pose);
    cars.push(car);
  });
  return cars;
}

const world = {
  track,
  worldCanvas: renderer.world,
  cars: buildCars(),
  particles,
  phase: 'countdown',
  countdownLeft: TUNING.countdownSeconds,
  raceTime: 0,
  standings: [],
  camera: { x: 0, y: 0 },
  rank: 4,
  lastBeep: 4,
};
world.player = world.cars[0];

world.computeStandings = function computeStandings() {
  const done = world.cars.filter((c) => c.finished).sort((a, b) => a.finishTime - b.finishTime);
  const racing = world.cars.filter((c) => !c.finished).sort((a, b) => b.progress - a.progress);
  const ordered = [...done, ...racing];
  return ordered.map((car) => ({
    car,
    timeText: car.finished ? formatStandingsTime(car.finishTime) : `+${(world.raceTime - (car.lapStart || 0)).toFixed(1)}s behind`,
  }));
};

function formatStandingsTime(t) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function rankCars() {
  // Same order as computeStandings: finished cars by finish time first, then
  // the rest by progress. Ranking by progress alone disagreed with the
  // results table once a car had finished (a finished rival's progress kept
  // growing as it rolled on, so the headline could say P2 above a table
  // that had the player P1).
  const done = [...world.cars].filter((c) => c.finished).sort((a, b) => a.finishTime - b.finishTime);
  const racing = [...world.cars].filter((c) => !c.finished).sort((a, b) => b.progress - a.progress);
  const ordered = [...done, ...racing];
  world.rank = ordered.indexOf(world.player) + 1;
}

function collideCars() {
  const cars = world.cars;
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 26;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const avgX = (a.velX + b.velX) / 2;
        const avgY = (a.velY + b.velY) / 2;
        a.velX = avgX * 0.9;
        a.velY = avgY * 0.9;
        b.velX = avgX * 0.9;
        b.velY = avgY * 0.9;
      }
    }
  }
}

const DT = 1 / 60;

function stepWorld() {
  if (world.phase === 'countdown') {
    world.countdownLeft -= DT;
    const n = Math.ceil(world.countdownLeft);
    if (n < world.lastBeep && n > 0) {
      world.lastBeep = n;
      beep(audio, 440, 0.12);
    }
    if (world.countdownLeft <= 0) {
      world.phase = 'racing';
      world.raceTime = 0;
      for (const car of world.cars) car.lapStart = 0;
      beep(audio, 880, 0.3);
    }
    return;
  }

  if (world.phase === 'racing') world.raceTime += DT;
  const ctrl = world.phase === 'racing' ? readControl(input) : { steer: 0, throttle: 0, brake: 0, drift: false, boost: false };
  const player = world.player;
  const prevDrift = player.drifting;
  stepCar(player, ctrl, DT, track, world.raceTime);
  player.steerLean = ctrl.steer;
  for (const car of world.cars) {
    if (car === player) continue;
    if (world.phase === 'racing') stepRival(car, DT, track, world.raceTime, player.progress);
    else stepCar(car, { steer: 0, throttle: 0.25, brake: 0, drift: false, boost: false }, DT, track, world.raceTime);
  }
  collideCars();
  rankCars();

  if (player.drifting) {
    emitSkid(particles, player);
    if (Math.random() < 0.5) emitSmoke(particles, player);
  }
  if (player.scraping) emitSparks(particles, player);
  if (player.speed > 320) emitStreaks(particles, player);
  if (prevDrift !== player.drifting && player.drifting) beep(audio, 180, 0.05);
  stepParticles(particles, DT);

  if (player.finished && world.phase === 'racing') {
    world.phase = 'finished';
    world.standings = world.computeStandings();
    fanfare(audio);
  }
  setEngineSound(audio, Math.min(1, player.speed / TUNING.maxSpeed), player.drifting, world.phase === 'racing');

  world.camera.x = player.x;
  world.camera.y = player.y;
}

function render() {
  drawFrame(ctx, {
    track,
    cars: world.cars,
    player: world.player,
    particles,
    phase: world.phase,
    countdownLeft: Math.max(0, world.countdownLeft),
    raceTime: world.raceTime,
    standings: world.standings,
    camera: world.camera,
    rank: world.rank,
    worldCanvas: renderer.world,
  });
}

let acc = 0;
let last = 0;
function frame(t) {
  requestAnimationFrame(frame);
  if (!last) last = t;
  acc += Math.min(0.1, (t - last) / 1000);
  last = t;
  while (acc >= DT) {
    stepWorld();
    acc -= DT;
  }
  if (consumeKey(input, 'KeyR')) resetRace();
  if (consumeKey(input, 'KeyM')) toggleMute(audio);
  render();
}

function resetRace() {
  world.cars = buildCars();
  world.player = world.cars[0];
  world.particles.skids.length = 0;
  world.particles.puffs.length = 0;
  world.particles.sparks.length = 0;
  world.particles.streaks.length = 0;
  world.phase = 'countdown';
  world.countdownLeft = TUNING.countdownSeconds;
  world.raceTime = 0;
  world.standings = [];
  world.lastBeep = 4;
  world.camera.x = world.player.x;
  world.camera.y = world.player.y;
}

canvas.addEventListener('pointerdown', () => ensureAudio(audio));
window.addEventListener('keydown', () => ensureAudio(audio), { once: true });

const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) applyShot(shot, world);
world.camera.x = world.player.x;
world.camera.y = world.player.y;
requestAnimationFrame(frame);
