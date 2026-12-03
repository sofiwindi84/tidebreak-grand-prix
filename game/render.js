// Everything the eye sees: a pre-rendered world (grass, sand, asphalt,
// curbs, decorations) blitted under the cars, then the cars themselves,
// particles, the HUD, the countdown lights and the results panel.
import { TUNING, PALETTE } from './tuning.js';
import { trackPointAt } from './track.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function strokePath(ctx, points, close) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  if (close) ctx.closePath();
}

function drawTree(ctx, x, y, scale, rng) {
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(x - 3 * scale, y - 2 * scale, 6 * scale, 12 * scale);
  const greens = ['#2e6b34', '#3a8040', '#2a5f2e'];
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = greens[i % greens.length];
    ctx.beginPath();
    ctx.arc(x + (rng() - 0.5) * 14 * scale, y - 14 * scale + (rng() - 0.5) * 8 * scale, 11 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawUmbrella(ctx, x, y, color) {
  ctx.strokeStyle = '#8a6b45';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 26);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - 26);
  ctx.arc(x, y - 26, 20, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.moveTo(x, y - 26);
  ctx.arc(x, y - 26, 20, Math.PI * 1.25, Math.PI * 1.6);
  ctx.fill();
}

export function makeRenderer(track) {
  const world = document.createElement('canvas');
  world.width = TUNING.worldWidth;
  world.height = TUNING.worldHeight;
  const ctx = world.getContext('2d');
  const rng = mulberry32(20261203);

  // Grass checkerboard.
  const cell = 130;
  for (let y = 0; y < TUNING.worldHeight; y += cell) {
    for (let x = 0; x < TUNING.worldWidth; x += cell) {
      ctx.fillStyle = ((x / cell + y / cell) % 2 === 0) ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(x, y, cell, cell);
    }
  }
  // A lagoon in the infield.
  ctx.fillStyle = PALETTE.sand;
  ctx.beginPath();
  ctx.ellipse(1300, 880, 240, 150, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.water;
  ctx.beginPath();
  ctx.ellipse(1300, 880, 205, 122, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(1240, 840, 60, 26, 0.3, 0, Math.PI * 2);
  ctx.fill();

  // Sand apron, then alternating curbs, then asphalt.
  const pts = track.points;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  strokePath(ctx, pts, true);
  ctx.strokeStyle = PALETTE.sand;
  ctx.lineWidth = TUNING.trackHalfWidth * 2 + 34;
  ctx.stroke();
  ctx.setLineDash([30, 30]);
  strokePath(ctx, pts, true);
  ctx.strokeStyle = PALETTE.curbRed;
  ctx.lineWidth = TUNING.trackHalfWidth * 2 + 12;
  ctx.stroke();
  ctx.setLineDash([30, 30]);
  ctx.lineDashOffset = 30;
  strokePath(ctx, pts, true);
  ctx.strokeStyle = PALETTE.curbWhite;
  ctx.lineWidth = TUNING.trackHalfWidth * 2 + 12;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
  strokePath(ctx, pts, true);
  ctx.strokeStyle = PALETTE.road;
  ctx.lineWidth = TUNING.trackHalfWidth * 2;
  ctx.stroke();
  // Faint centre dashes.
  ctx.setLineDash([34, 44]);
  strokePath(ctx, pts, true);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.setLineDash([]);

  // Start/finish checker band across the road at s = 0.
  const start = trackPointAt(track, 0);
  const bandW = 26;
  const cols = 2;
  const rows = 8;
  for (let c = 0; c < cols; c += 1) {
    for (let r = 0; r < rows; r += 1) {
      const along = (c - (cols - 1) / 2) * (bandW / cols);
      const across = (r - (rows - 1) / 2) * ((TUNING.trackHalfWidth * 2) / rows);
      const px = start.x + start.tx * along + start.nx * across;
      const py = start.y + start.ty * along + start.ny * across;
      ctx.fillStyle = (c + r) % 2 === 0 ? '#f4f4f4' : '#151515';
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(Math.atan2(start.ty, start.tx));
      ctx.fillRect(-bandW / cols / 2, -(TUNING.trackHalfWidth * 2) / rows / 2, bandW / cols, (TUNING.trackHalfWidth * 2) / rows);
      ctx.restore();
    }
  }

  // Boost pads: gold chevrons painted on the asphalt.
  ctx.fillStyle = 'rgba(255, 210, 63, 0.85)';
  for (const pad of track.boostPads) {
    const pose = trackPointAt(track, pad.s);
    for (let k = -1; k <= 1; k += 1) {
      const px = pose.x + pose.tx * k * 26;
      const py = pose.y + pose.ty * k * 26;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(Math.atan2(pose.ty, pose.tx));
      ctx.beginPath();
      ctx.moveTo(-12, -22);
      ctx.lineTo(10, 0);
      ctx.lineTo(-12, 22);
      ctx.lineTo(-2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Decorations that keep clear of the asphalt.
  return { world, rng };
}

export function decorateWorld(renderer, track, distToTrack) {
  const ctx = renderer.world.getContext('2d');
  const rng = renderer.rng;
  let placed = 0;
  let guard = 0;
  while (placed < 70 && guard < 600) {
    guard += 1;
    const x = 60 + rng() * (TUNING.worldWidth - 120);
    const y = 60 + rng() * (TUNING.worldHeight - 120);
    if (distToTrack(x, y) < TUNING.trackHalfWidth + 70) continue;
    if (Math.hypot(x - 1300, y - 880) < 280) continue;
    const roll = rng();
    if (roll < 0.62) drawTree(ctx, x, y, 0.9 + rng() * 0.7, rng);
    else if (roll < 0.8) {
      ctx.fillStyle = '#8d8f96';
      ctx.beginPath();
      ctx.arc(x, y, 8 + rng() * 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a9abb2';
      ctx.beginPath();
      ctx.arc(x - 3, y - 3, 4 + rng() * 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      drawUmbrella(ctx, x, y, ['#e8452c', '#ffd23f', '#19b8d8'][Math.floor(rng() * 3)]);
    }
    placed += 1;
  }
  // Grandstand beside the start straight.
  const stand = trackPointAt(track, track.totalLength * 0.97);
  ctx.save();
  ctx.translate(stand.x + stand.nx * -120, stand.y + stand.ny * -120);
  ctx.rotate(Math.atan2(stand.ty, stand.tx));
  ctx.fillStyle = '#5b6472';
  ctx.fillRect(-90, -34, 180, 68);
  ctx.fillStyle = '#39404d';
  for (let r = 0; r < 3; r += 1) ctx.fillRect(-84, -28 + r * 22, 168, 14);
  ctx.fillStyle = '#ffd23f';
  for (let i = 0; i < 12; i += 1) ctx.fillRect(-80 + i * 15, -26 + (i % 3) * 22, 6, 10);
  ctx.fillStyle = '#e8e8e8';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MARLIN BAY', 0, 48);
  ctx.restore();
}

function drawCarShape(ctx, car, isPlayer) {
  const len = TUNING.carLength;
  const wid = TUNING.carWidth;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(2, 3, len * 0.55, wid * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels; the front pair turns with the steering lean.
  ctx.fillStyle = '#141414';
  const steerLean = (car.steerLean || 0) * 0.4;
  for (const [wx, wy, front] of [[len * 0.3, -wid * 0.52, true], [len * 0.3, wid * 0.52, true], [-len * 0.3, -wid * 0.52, false], [-len * 0.3, wid * 0.52, false]]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (front) ctx.rotate(steerLean);
    ctx.fillRect(-6, -3.5, 12, 7);
    ctx.restore();
  }
  // Body.
  ctx.fillStyle = car.driver.color;
  ctx.beginPath();
  const r = 7;
  ctx.moveTo(-len / 2 + r, -wid / 2);
  ctx.lineTo(len * 0.28, -wid / 2);
  ctx.quadraticCurveTo(len / 2, -wid * 0.32, len / 2, 0);
  ctx.quadraticCurveTo(len / 2, wid * 0.32, len * 0.28, wid / 2);
  ctx.lineTo(-len / 2 + r, wid / 2);
  ctx.quadraticCurveTo(-len / 2, wid / 2, -len / 2, wid / 2 - r);
  ctx.lineTo(-len / 2, -wid / 2 + r);
  ctx.quadraticCurveTo(-len / 2, -wid / 2, -len / 2 + r, -wid / 2);
  ctx.closePath();
  ctx.fill();
  // Racing stripe.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-len * 0.42, -3, len * 0.8, 6);
  // Cockpit and nose.
  ctx.fillStyle = '#101826';
  ctx.beginPath();
  ctx.ellipse(-2, 0, 7, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a3';
  ctx.fillRect(len / 2 - 4, -wid / 2 + 3, 3, 4);
  ctx.fillRect(len / 2 - 4, wid / 2 - 7, 3, 4);
  // Rear wing.
  ctx.fillStyle = car.driver.dark;
  ctx.fillRect(-len / 2 - 2, -wid / 2 - 1, 5, wid + 2);
  ctx.restore();
  // Name tag.
  ctx.fillStyle = 'rgba(8,12,26,0.75)';
  const label = car.driver.name;
  ctx.font = 'bold 11px system-ui, sans-serif';
  const w = ctx.measureText(label).width + 12;
  ctx.beginPath();
  ctx.roundRect(car.x - w / 2, car.y - 34, w, 17, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, car.x, car.y - 25);
  if (isPlayer) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(car.x, car.y, 26, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function formatTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function drawFrame(ctx, state) {
  const { track, cars, player, particles, phase, countdownLeft, raceTime, standings, camera } = state;
  const W = 1280;
  const H = 720;
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  // Camera follows the player, with a shake while scraping the wall.
  let shakeX = 0;
  let shakeY = 0;
  if (player.spin > 0) {
    shakeX = (Math.random() - 0.5) * 7 * player.spin;
    shakeY = (Math.random() - 0.5) * 7 * player.spin;
  }
  const camX = Math.max(W / 2, Math.min(TUNING.worldWidth - W / 2, camera.x + shakeX));
  const camY = Math.max(H / 2, Math.min(TUNING.worldHeight - H / 2, camera.y + shakeY));
  ctx.translate(W / 2 - camX, H / 2 - camY);

  ctx.drawImage(state.worldCanvas, 0, 0);

  // Skid marks under the cars.
  ctx.strokeStyle = 'rgba(20,20,20,0.5)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const skid of particles.skids) {
    ctx.beginPath();
    ctx.moveTo(skid.x - Math.cos(skid.angle) * 5, skid.y - Math.sin(skid.angle) * 5);
    ctx.lineTo(skid.x + Math.cos(skid.angle) * 5, skid.y + Math.sin(skid.angle) * 5);
    ctx.stroke();
  }
  // Smoke puffs.
  for (const puff of particles.puffs) {
    ctx.fillStyle = `rgba(230,230,230,${0.45 * (puff.life / puff.maxLife)})`;
    ctx.beginPath();
    ctx.arc(puff.x, puff.y, puff.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Sparks.
  ctx.fillStyle = '#ffd23f';
  for (const s of particles.sparks) {
    ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
  }
  // Cars, furthest first is unnecessary at this scale: draw rivals, then player.
  for (const car of cars) {
    if (car !== player) drawCarShape(ctx, car, false);
  }
  drawCarShape(ctx, player, true);
  ctx.restore();

  // Speed streaks at the screen edges when flat out.
  if (player.speed > 320 && phase === 'racing') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    for (const st of particles.streaks) {
      const sx = st.x - camX + W / 2;
      const sy = st.y - camY + H / 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx, sy + st.len);
      ctx.stroke();
    }
  }

  drawHud(ctx, state);
  if (phase === 'countdown') drawCountdown(ctx, countdownLeft);
  if (phase === 'finished') drawResults(ctx, state);
}

function drawHud(ctx, state) {
  const { player, raceTime, rank } = state;
  const kmh = Math.round(player.speed * 0.55);
  ctx.textBaseline = 'alphabetic';
  // Top-left race panel.
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.beginPath();
  ctx.roundRect(18, 16, 250, 108, 12);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.textAlign = 'left';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, TUNING.lapsToWin)}/${TUNING.lapsToWin}`, 34, 54);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.fillText(`P${rank} / 4`, 34, 84);
  ctx.fillStyle = '#cdd8ea';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`TIME ${formatTime(raceTime)}`, 34, 108);
  ctx.fillText(`BEST ${formatTime(player.bestLapTime)}`, 150, 108);
  // Speed readout, bottom right.
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.beginPath();
  ctx.roundRect(1050, 600, 212, 102, 12);
  ctx.fill();
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(`${kmh}`, 1212, 652);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#cdd8ea';
  ctx.fillText('km/h', 1246, 652);
  // Boost meter.
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(1066, 668, 180, 10);
  ctx.fillStyle = player.boostMeter > 0.25 ? PALETTE.hudAccent : '#8a94a8';
  ctx.fillRect(1066, 668, 180 * player.boostMeter, 10);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#cdd8ea';
  ctx.fillText('BOOST [B]', 1066, 694);
  // Context callouts.
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px system-ui, sans-serif';
  if (player.drifting) {
    ctx.fillStyle = '#ffd23f';
    ctx.fillText('DRIFT!', 640, 668);
  } else if (player.boosting > 0) {
    ctx.fillStyle = '#7ee2ff';
    ctx.fillText('BOOST PAD!', 640, 668);
  }
  drawMinimap(ctx, state);
}

function drawMinimap(ctx, state) {
  const { track, cars, player } = state;
  const boxX = 1050;
  const boxY = 16;
  const boxW = 212;
  const boxH = 148;
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 12);
  ctx.fill();
  const scale = Math.min((boxW - 24) / TUNING.worldWidth, (boxH - 24) / TUNING.worldHeight);
  const ox = boxX + (boxW - TUNING.worldWidth * scale) / 2;
  const oy = boxY + (boxH - TUNING.worldHeight * scale) / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  track.points.forEach(([x, y], i) => {
    const px = ox + x * scale;
    const py = oy + y * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of cars) {
    ctx.fillStyle = car.driver.color;
    ctx.beginPath();
    ctx.arc(ox + car.x * scale, oy + car.y * scale, car === player ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (car === player) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#cdd8ea';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MARLIN BAY', boxX + 12, boxY + boxH - 8);
}

function drawCountdown(ctx, countdownLeft) {
  const n = Math.ceil(countdownLeft);
  ctx.fillStyle = 'rgba(8,12,26,0.35)';
  ctx.fillRect(0, 0, 1280, 720);
  // Start lights.
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = i < n ? '#e8452c' : '#3a3f4a';
    ctx.beginPath();
    ctx.arc(580 + i * 60, 200, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0b1020';
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 150px system-ui, sans-serif';
  ctx.fillText(String(n), 640, 470);
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('TIDEBREAK GRAND PRIX', 640, 540);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#cdd8ea';
  ctx.fillText('3 laps · first to the chequered flag wins', 640, 576);
}

function drawResults(ctx, state) {
  const { standings, player, raceTime } = state;
  ctx.fillStyle = 'rgba(8,12,26,0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#101828';
  ctx.beginPath();
  ctx.roundRect(390, 130, 500, 430, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('CHEQUERED FLAG', 640, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  const rank = state.rank;
  ctx.fillText(rank === 1 ? 'YOU WIN!' : `YOU FINISH P${rank}`, 640, 230);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#cdd8ea';
  ctx.fillText(`Total time ${formatTime(player.finishTime || raceTime)} · Best lap ${formatTime(player.bestLapTime)}`, 640, 262);
  ctx.textAlign = 'left';
  let y = 312;
  standings.forEach((entry, i) => {
    ctx.fillStyle = entry.car.driver.color;
    ctx.beginPath();
    ctx.arc(450, y - 6, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`P${i + 1}  ${entry.car.driver.name}`, 470, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#cdd8ea';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(entry.timeText, 810, y);
    ctx.textAlign = 'left';
    y += 38;
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Press R to race again', 640, 522);
}
