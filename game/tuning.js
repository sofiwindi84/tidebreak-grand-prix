// All tunable numbers for Tidebreak Grand Prix live here, and nowhere else.
export const TUNING = {
  worldWidth: 2600,
  worldHeight: 1800,
  trackHalfWidth: 46,
  carLength: 34,
  carWidth: 17,
  lapsToWin: 3,
  maxSpeed: 430,
  accel: 300,
  brake: 420,
  reverseMax: 120,
  turnRate: 2.9,
  gripNormal: 0.80,
  gripDrift: 0.965,
  driftDrag: 0.995,
  offTrackDrag: 0.94,
  wallSlow: 0.55,
  boostPadSpeed: 520,
  boostSeconds: 0.9,
  countdownSeconds: 3,
  checkpointCount: 8,
  checkpointRadius: 130,
  aiCount: 3,
  cameraSlack: 0,
};

export const PALETTE = {
  grassA: '#3f7a44',
  grassB: '#35703c',
  sand: '#d9b77c',
  road: '#3c3f47',
  roadEdge: '#e8e8e8',
  curbRed: '#d84a4a',
  curbWhite: '#f2f2f2',
  startLine: '#111111',
  water: '#2e7fa8',
  hudPanel: 'rgba(8, 12, 26, 0.72)',
  hudText: '#ffffff',
  hudAccent: '#ffd23f',
};

export const DRIVERS = [
  { name: 'YOU', color: '#19b8d8', dark: '#0e7d95', topSpeed: 1.0, cornering: 1.0, offset: 0 },
  { name: 'BLAZE', color: '#e8452c', dark: '#a82a17', topSpeed: 1.06, cornering: 0.9, offset: 14 },
  { name: 'MOSS', color: '#58b368', dark: '#357a44', topSpeed: 0.97, cornering: 1.08, offset: -14 },
  { name: 'IVY', color: '#9b6bd3', dark: '#6a3fa0', topSpeed: 1.01, cornering: 1.0, offset: 8 },
];

export const TRACK_NAME = 'Tidebreak Grand Prix';
export const CIRCUIT_NAME = 'Marlin Bay Circuit';
