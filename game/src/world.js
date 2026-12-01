// The simulation: one ship, two charges, and the rule the whole game hangs
// on — same charge pulls you together, opposite charge pushes you apart.
// Orbs pay when caught (double when they are the opposite charge and you
// chase one down anyway); mines kill on touch, but only the ones charged
// opposite to your ship are drawn toward you — the ones that share your
// charge are pushed away, so flipping polarity is both your shield and
// your scoring risk.
import { COLOURS, COMBO, FIELD, MINE, ORB, PLAYER, POLARITY, WAVE } from './config.js';
import { makeRandom, range, sign } from './random.js';

export const EVENT_OVER = 1;

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';

/** The whole mutable state of one game, built from a seed. */
export class World {
  constructor(seed) {
    this.rng = makeRandom(seed);
    this.reset();
  }

  reset() {
    this.screen = SCREEN_TITLE;
    this.time = 0;
    this.score = 0;
    this.best = World.loadBest();
    this.lives = PLAYER.startLives;
    this.wave = 1;
    this.waveTime = 0;
    this.waveHits = 0;
    this.combo = 0; // orbs in a row since the last hit
    this.multiplier = 1;
    this.collected = 0;
    this.brave = 0;
    this.nearMisses = 0;
    this.shake = 0;
    this.player = {
      x: FIELD.width / 2,
      y: FIELD.height / 2 + 60,
      vx: 0,
      vy: 0,
      radius: PLAYER.radius,
      polarity: POLARITY.POSITIVE,
      invulnerable: 0,
    };
    this.orbs = [];
    this.mines = [];
    this.floaters = []; // {x, y, text, color, age}
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.spawnInterval = 0.6;
    this.trickleTimer = 3;
    this.banner = ''; // big centre text, set on wave changes
    this.bannerAge = 99;
    this.startWave();
  }

  static loadBest() {
    try {
      return Number(window.localStorage.getItem('ampere-best') ?? 0) || 0;
    } catch {
      return 0;
    }
  }

  static saveBest(score) {
    try {
      window.localStorage.setItem('ampere-best', String(score));
    } catch {
      // Best score is a nicety, never a crash.
    }
  }

  // ---- waves -------------------------------------------------------------

  startWave() {
    const orbs = WAVE.orbsBase + WAVE.orbsPerWave * (this.wave - 1);
    const mines = WAVE.minesBase + WAVE.minesPerWave * (this.wave - 1);
    this.spawnQueue = [];
    for (let i = 0; i < orbs; i += 1) this.spawnQueue.push('orb');
    for (let i = 0; i < mines; i += 1) this.spawnQueue.push('mine');
    // Shuffle so orbs and mines interleave unpredictably.
    for (let i = this.spawnQueue.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.rng() * (i + 1));
      [this.spawnQueue[i], this.spawnQueue[j]] = [this.spawnQueue[j], this.spawnQueue[i]];
    }
    this.spawnInterval = (WAVE.seconds * 0.7) / Math.max(1, this.spawnQueue.length);
    this.spawnTimer = 0.4;
    this.waveTime = 0;
    this.waveHits = 0;
    this.banner = `WAVE ${this.wave}`;
    this.bannerAge = 0;
  }

  nextWave() {
    if (this.waveHits === 0) {
      const bonus = WAVE.flawlessBonusPerWave * this.wave;
      this.score += bonus;
      this.addFloater(FIELD.width / 2, 120, `FLAWLESS +${bonus}`, COLOURS.positive);
    }
    this.wave += 1;
    this.startWave();
  }

  // ---- spawning ----------------------------------------------------------

  /** An edge point just outside the field, drifting back in toward centre. */
  spawnPoint() {
    const edge = Math.floor(this.rng() * 4);
    const m = 24;
    let x = 0;
    let y = 0;
    if (edge === 0) { x = range(this.rng, 0, FIELD.width); y = -m; }
    if (edge === 1) { x = FIELD.width + m; y = range(this.rng, 0, FIELD.height); }
    if (edge === 2) { x = range(this.rng, 0, FIELD.width); y = FIELD.height + m; }
    if (edge === 3) { x = -m; y = range(this.rng, 0, FIELD.height); }
    const cx = FIELD.width / 2;
    const cy = FIELD.height / 2;
    const dx = cx - x;
    const dy = cy - y;
    const len = Math.hypot(dx, dy) || 1;
    return { x, y, dx: dx / len, dy: dy / len };
  }

  spawnOrb() {
    const p = this.spawnPoint();
    const speed = ORB.baseSpeed + ORB.speedPerWave * (this.wave - 1);
    this.orbs.push({
      x: p.x, y: p.y,
      vx: p.dx * speed + range(this.rng, -14, 14),
      vy: p.dy * speed + range(this.rng, -14, 14),
      polarity: sign(this.rng),
      age: 0,
      active: true,
    });
  }

  spawnMine() {
    const p = this.spawnPoint();
    const speed = MINE.baseSpeed + MINE.speedPerWave * (this.wave - 1);
    this.mines.push({
      x: p.x, y: p.y,
      vx: p.dx * speed,
      vy: p.dy * speed,
      polarity: sign(this.rng),
      age: 0,
      active: true,
      nearMissed: false,
    });
  }

  // ---- scoring -----------------------------------------------------------

  addFloater(x, y, text, color) {
    this.floaters.push({ x, y, text, color, age: 0 });
    if (this.floaters.length > 24) this.floaters.shift();
  }

  collectOrb(orb, sounds) {
    const brave = orb.polarity !== this.player.polarity;
    const base = brave ? ORB.bravePoints : ORB.matchPoints;
    const points = base * this.multiplier;
    this.score += points;
    this.combo += 1;
    this.collected += 1;
    if (brave) this.brave += 1;
    this.multiplier = Math.min(COMBO.maxLevel, 1 + Math.floor(this.combo / COMBO.perLevel));
    this.addFloater(
      orb.x, orb.y - 14,
      brave ? `BRAVE +${points}` : `+${points}`,
      brave ? '#ffffff' : orb.polarity === POLARITY.POSITIVE ? COLOURS.positive : COLOURS.negative,
    );
    sounds?.collect(brave);
  }

  loseLife(mine, sounds) {
    this.lives -= 1;
    this.waveHits += 1;
    this.combo = 0;
    this.multiplier = 1;
    this.shake = 14;
    this.player.invulnerable = PLAYER.invulnerableSeconds;
    this.addFloater(this.player.x, this.player.y - 26, 'HIT!', COLOURS.mine);
    sounds?.hit();
    // Clear the mines crowding the ship so the next second is survivable.
    for (const other of this.mines) {
      if (!other.active) continue;
      const d = Math.hypot(other.x - this.player.x, other.y - this.player.y);
      if (d < 160) other.active = false;
    }
    if (this.lives <= 0) {
      this.screen = SCREEN_OVER;
      if (this.score > this.best) {
        this.best = this.score;
        World.saveBest(this.score);
      }
      sounds?.gameOver();
      return EVENT_OVER;
    }
    return 0;
  }

  flipPolarity(sounds) {
    this.player.polarity = -this.player.polarity;
    sounds?.flip();
  }

  // ---- one fixed step ----------------------------------------------------

  step(dt, input, sounds) {
    if (this.screen !== SCREEN_PLAY) return 0;
    this.time += dt;
    this.waveTime += dt;
    this.bannerAge += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
    if (this.player.invulnerable > 0) this.player.invulnerable -= dt;

    // Steering: keys accelerate, the mouse pulls the ship toward the cursor.
    const steer = input.steer();
    const p = this.player;
    p.vx += steer.x * PLAYER.accel * dt;
    p.vy += steer.y * PLAYER.accel * dt;
    if (input.mouseSteering()) {
      const dx = input.mouse.x - p.x;
      const dy = input.mouse.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 6) {
        p.vx += (dx / d) * PLAYER.accel * 0.9 * dt;
        p.vy += (dy / d) * PLAYER.accel * 0.9 * dt;
      }
    }
    const damp = Math.exp(-PLAYER.friction * dt);
    p.vx *= damp;
    p.vy *= damp;
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > PLAYER.speed) {
      p.vx = (p.vx / speed) * PLAYER.speed;
      p.vy = (p.vy / speed) * PLAYER.speed;
    }
    p.x = Math.min(FIELD.width - p.radius, Math.max(p.radius, p.x + p.vx * dt));
    p.y = Math.min(FIELD.height - p.radius, Math.max(p.radius, p.y + p.vy * dt));

    if (input.flipRequested()) this.flipPolarity(sounds);

    // Spawning: the wave's queue spread over the wave, plus a slow trickle.
    this.spawnTimer -= dt;
    if (this.spawnQueue.length > 0 && this.spawnTimer <= 0) {
      const kind = this.spawnQueue.shift();
      if (kind === 'orb') this.spawnOrb();
      else this.spawnMine();
      this.spawnTimer = this.spawnInterval;
    }
    this.trickleTimer -= dt;
    if (this.trickleTimer <= 0) {
      this.spawnOrb();
      // Never let the field run dry: keep at least three orbs in play.
      if (this.orbs.length < 3) this.spawnOrb();
      this.trickleTimer = 1.8;
    }

    let events = 0;
    events |= this.stepOrbs(dt, sounds);
    events |= this.stepMines(dt, sounds);

    for (const floater of this.floaters) floater.age += dt;
    this.floaters = this.floaters.filter((f) => f.age < 1.1);

    if (this.waveTime >= WAVE.seconds) this.nextWave();
    return events;
  }

  /** Pull, push and collect each orb; returns 0 (orbs never end the game). */
  stepOrbs(dt, sounds) {
    const p = this.player;
    for (const orb of this.orbs) {
      if (!orb.active) continue;
      orb.age += dt;
      if (orb.age > ORB.lifetimeSeconds) { orb.active = false; continue; }
      const dx = p.x - orb.x;
      const dy = p.y - orb.y;
      const d = Math.hypot(dx, dy) || 1;
      if (orb.polarity === p.polarity) {
        if (d < ORB.magnetRadius) {
          orb.vx += (dx / d) * ORB.magnetPull * dt;
          orb.vy += (dy / d) * ORB.magnetPull * dt;
        }
      } else if (d < ORB.repelRadius) {
        orb.vx -= (dx / d) * ORB.repelPush * dt;
        orb.vy -= (dy / d) * ORB.repelPush * dt;
      }
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
      if (d < p.radius + ORB.radius - 2) {
        orb.active = false;
        this.collectOrb(orb, sounds);
      }
    }
    this.orbs = this.orbs.filter((o) => o.active);
    return 0;
  }

  /** Pull, push, near-miss and hit each mine; may end the game. */
  stepMines(dt, sounds) {
    const p = this.player;
    let events = 0;
    for (const mine of this.mines) {
      if (!mine.active) continue;
      mine.age += dt;
      if (mine.age > MINE.lifetimeSeconds) { mine.active = false; continue; }
      const dx = p.x - mine.x;
      const dy = p.y - mine.y;
      const d = Math.hypot(dx, dy) || 1;
      if (mine.polarity === p.polarity) {
        if (d < MINE.repelRadius) {
          mine.vx -= (dx / d) * MINE.repelPush * dt;
          mine.vy -= (dy / d) * MINE.repelPush * dt;
        }
      } else if (d < MINE.magnetRadius) {
        mine.vx += (dx / d) * MINE.magnetPull * dt;
        mine.vy += (dy / d) * MINE.magnetPull * dt;
      }
      mine.x += mine.vx * dt;
      mine.y += mine.vy * dt;
      const nd = Math.hypot(p.x - mine.x, p.y - mine.y);
      if (!mine.nearMissed && nd < MINE.nearMissRadius && nd > p.radius + MINE.radius) {
        mine.nearMissed = true;
        this.nearMisses += 1;
        this.score += MINE.nearMissPoints * this.multiplier;
        this.addFloater(mine.x, mine.y - 16, `CLOSE +${MINE.nearMissPoints * this.multiplier}`, '#ffffff');
        sounds?.nearMiss();
      }
      if (p.invulnerable <= 0 && nd < p.radius + MINE.radius - 2) {
        mine.active = false;
        events |= this.loseLife(mine, sounds);
        if (this.screen !== SCREEN_PLAY) break;
      }
    }
    this.mines = this.mines.filter((m) => m.active);
    return events;
  }
}
