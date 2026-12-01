// The screenshot scenes behind ?shot=start|play|wave|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (chase the nearest orb, flip polarity to push away a
// mine that is closing in), so the frame is what a short game really looks
// like and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 16;
const WAVE_SECONDS = 48;
const END_LIMIT_SECONDS = 600;

/** The autopilot's input: it recomputes its steering and flip each step. */
class ShotInput {
  constructor() {
    this.dir = { x: 0, y: 0 };
    this.flip = false;
    this.mouse = { x: 0, y: 0, activeUntil: 0, clicked: false };
  }

  steer() {
    return this.dir;
  }

  flipRequested() {
    const flip = this.flip;
    this.flip = false;
    return flip;
  }

  mouseSteering() {
    return false;
  }
}

/** Steer the ship toward `target` and away from any mine hunting it. */
function steerToward(world, input, target, fleeFrom) {
  const p = world.player;
  let x = target.x - p.x;
  let y = target.y - p.y;
  if (fleeFrom) {
    x += (p.x - fleeFrom.x) * 2.2;
    y += (p.y - fleeFrom.y) * 2.2;
  }
  const len = Math.hypot(x, y) || 1;
  input.dir = { x: x / len, y: y / len };
}

/**
 * One autopilot step: flip polarity when a mine of the opposite charge is
 * closing in (matching it pushes the mine away), otherwise match the
 * nearest orb; chase that orb, fleeing a hunting mine. `reckless` never
 * flips and chases blindly, so it dies the way a hurried player does.
 */
function autopilot(world, input, reckless) {
  const p = world.player;
  let huntingMine = null;
  let huntingDistance = Infinity;
  for (const mine of world.mines) {
    if (!mine.active) continue;
    const d = Math.hypot(mine.x - p.x, mine.y - p.y);
    if (mine.polarity !== p.polarity && d < huntingDistance) {
      huntingDistance = d;
      huntingMine = mine;
    }
  }
  let nearestOrb = null;
  let orbDistance = Infinity;
  for (const orb of world.orbs) {
    if (!orb.active) continue;
    const d = Math.hypot(orb.x - p.x, orb.y - p.y);
    if (d < orbDistance) {
      orbDistance = d;
      nearestOrb = orb;
    }
  }
  if (!reckless && huntingMine && huntingDistance < 170) {
    input.flip = true; // match the mine: its charge now pushes it away
  } else if (!reckless && nearestOrb && nearestOrb.polarity !== p.polarity && (!huntingMine || huntingDistance > 220)) {
    input.flip = true; // match the orb: it is pulled in for an easy catch
  }
  const flee = huntingMine && huntingDistance < 110 ? huntingMine : null;
  if (nearestOrb) steerToward(world, input, nearestOrb, flee);
  else steerToward(world, input, { x: FIELD.width / 2, y: FIELD.height / 2 }, flee);
}

/**
 * Set `world` to the named scene (start, play, wave or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const input = new ShotInput();
  const silent = { collect() {}, flip() {}, nearMiss() {}, hit() {}, waveClear() {}, gameOver() {} };
  if (name !== 'play' && name !== 'wave' && name !== 'end') {
    world.screen = SCREEN_PLAY;
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      autopilot(world, input, false);
      world.step(STEP, input, silent);
    }
    world.screen = SCREEN_TITLE;
    world.shake = 0;
    world.time = Math.floor(world.time) + 0.25; // blinking prompt reads on
    return { screen: SCREEN_TITLE, best: 0 };
  }
  world.screen = SCREEN_PLAY;
  const seconds = name === 'wave' ? WAVE_SECONDS : name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const reckless = name === 'end';
  for (let i = 0; i < seconds / STEP; i += 1) {
    autopilot(world, input, reckless);
    if (world.step(STEP, input, silent) & EVENT_OVER) break;
  }
  world.shake = 0; // a frozen frame must not jitter between runs
  // Park the clock where the blinking prompt reads on (title / game over).
  world.time = Math.floor(world.time) + 0.25;
  const over = world.screen === SCREEN_OVER;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.score };
}
