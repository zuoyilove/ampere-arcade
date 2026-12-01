// AMPERE — a polarity arcade. Every tunable number lives here so the
// balance of one wave can be read in one place.
export const FIELD = { width: 960, height: 540 };

export const PLAYER = {
  radius: 14,
  speed: 360, // px per second
  accel: 2600, // how fast the ship answers the keys
  friction: 6.5, // velocity damping per second
  startLives: 3,
  invulnerableSeconds: 2.0, // flashing grace after a hit
  mouseSteerSeconds: 2.0, // mouse steers only while it was moved recently
};

export const POLARITY = {
  POSITIVE: 1, // amber: pulls + orbs, pushes + mines away
  NEGATIVE: -1, // teal: pulls - orbs, pushes - mines away
};

// An orb's polarity is its charge: same charge as the ship is pulled in,
// the opposite charge is pushed away and pays double when caught anyway.
export const ORB = {
  radius: 10,
  baseSpeed: 46,
  speedPerWave: 7,
  matchPoints: 10,
  bravePoints: 25, // catching an orb of the opposite charge
  magnetRadius: 170, // inside this, same-charge orbs accelerate to the ship
  magnetPull: 520,
  repelRadius: 150, // inside this, opposite-charge orbs are pushed away
  repelPush: 300,
  lifetimeSeconds: 18,
};

// A mine's polarity is its charge too: same charge is pushed away from the
// ship (safe), the opposite charge is pulled toward it (deadly on touch).
export const MINE = {
  radius: 13,
  baseSpeed: 34,
  speedPerWave: 5,
  magnetRadius: 170, // opposite-charge mines are drawn in from this far
  magnetPull: 150,
  repelRadius: 130, // same-charge mines are pushed away inside this
  repelPush: 340,
  nearMissRadius: 46, // passing this close without touching pays a bonus
  nearMissPoints: 5,
  lifetimeSeconds: 22,
};

// One wave is a spawn budget over a fixed length of time; the next wave
// starts harder the moment the last one ends.
export const WAVE = {
  seconds: 26,
  orbsBase: 9,
  orbsPerWave: 3,
  minesBase: 3,
  minesPerWave: 2,
  flawlessBonusPerWave: 50, // no life lost during the whole wave
};

export const COMBO = {
  perLevel: 5, // every 5 orbs in a row raises the multiplier one step
  maxLevel: 5, // x5 is the ceiling
};

export const STEP = 1 / 60; // fixed simulation step, seconds

export const COLOURS = {
  positive: '#ffb020',
  negative: '#19e3d6',
  mine: '#ff4d5e',
  background: '#0b1026',
  grid: '#232c5e',
};
