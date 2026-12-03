// Short-lived effects: skid marks that stay on the asphalt, tyre smoke,
// wall-scrape sparks and speed streaks. Skid marks are capped so the
// frame never pays for the whole race.
import { TUNING } from './tuning.js';

export function makeParticles() {
  return { skids: [], puffs: [], sparks: [], streaks: [] };
}

export function emitSkid(p, car) {
  const backX = car.x - Math.cos(car.angle) * (TUNING.carLength * 0.4);
  const backY = car.y - Math.sin(car.angle) * (TUNING.carLength * 0.4);
  const sideX = -Math.sin(car.angle);
  const sideY = Math.cos(car.angle);
  for (const side of [-1, 1]) {
    p.skids.push({
      x: backX + sideX * side * (TUNING.carWidth * 0.38),
      y: backY + sideY * side * (TUNING.carWidth * 0.38),
      angle: car.angle,
      life: 1,
    });
  }
  if (p.skids.length > 420) p.skids.splice(0, p.skids.length - 420);
}

export function emitSmoke(p, car) {
  if (p.puffs.length > 90) return;
  p.puffs.push({
    x: car.x - Math.cos(car.angle) * 16 + (Math.random() - 0.5) * 8,
    y: car.y - Math.sin(car.angle) * 16 + (Math.random() - 0.5) * 8,
    r: 5 + Math.random() * 5,
    life: 0.55,
    maxLife: 0.55,
  });
}

export function emitSparks(p, car) {
  for (let i = 0; i < 3; i += 1) {
    p.sparks.push({
      x: car.x, y: car.y,
      vx: (Math.random() - 0.5) * 260,
      vy: (Math.random() - 0.5) * 260,
      life: 0.3,
    });
  }
}

export function emitStreaks(p, car) {
  if (p.streaks.length > 40 || car.speed < 300) return;
  p.streaks.push({
    x: car.x + (Math.random() - 0.5) * 500,
    y: car.y + (Math.random() - 0.5) * 320,
    len: 30 + Math.random() * 50,
    life: 0.18,
  });
}

export function stepParticles(p, dt) {
  for (const puff of p.puffs) {
    puff.life -= dt;
    puff.r += dt * 22;
  }
  p.puffs = p.puffs.filter((q) => q.life > 0);
  for (const s of p.sparks) {
    s.life -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
  }
  p.sparks = p.sparks.filter((s) => s.life > 0);
  for (const s of p.streaks) s.life -= dt;
  p.streaks = p.streaks.filter((s) => s.life > 0);
}
