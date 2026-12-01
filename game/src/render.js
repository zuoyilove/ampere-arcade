// Every pixel the player sees: the field, the ship, the orbs and mines, the
// HUD (score across the top, lives in the top-left corner, the wave number
// top-right), and the title, pause and game-over screens. All drawing is
// plain canvas 2D, no images, so the game loads with zero network requests.
import { COLOURS, FIELD, MINE, ORB, PLAYER, POLARITY } from './config.js';
import { makeRandom, range } from './random.js';
import { SCREEN_OVER, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const TAU = Math.PI * 2;

function polarityColour(polarity) {
  return polarity === POLARITY.POSITIVE ? COLOURS.positive : COLOURS.negative;
}

function polaritySign(polarity) {
  return polarity === POLARITY.POSITIVE ? '+' : '−';
}

/** A soft glow: a radial gradient circle, drawn before the crisp shape. */
function glow(ctx, x, y, radius, colour, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, colour);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function chargeGlyph(ctx, x, y, polarity, size, colour) {
  ctx.fillStyle = colour;
  ctx.font = `bold ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(polaritySign(polarity), x, y + 1);
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    // Fixed stars, seeded once: the same sky every run, no per-frame random.
    const rng = makeRandom(99);
    this.stars = [];
    for (let i = 0; i < 80; i += 1) {
      this.stars.push({
        x: range(rng, 0, FIELD.width),
        y: range(rng, 0, FIELD.height),
        r: range(rng, 0.6, 1.8),
        a: range(rng, 0.15, 0.55),
      });
    }
  }

  render(world) {
    const ctx = this.ctx;
    ctx.save();
    if (world.shake > 0) {
      ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
    }
    this.drawField(ctx, world);
    for (const orb of world.orbs) this.drawOrb(ctx, orb);
    for (const mine of world.mines) this.drawMine(ctx, mine);
    if (world.screen !== SCREEN_TITLE) this.drawShip(ctx, world);
    this.drawFloaters(ctx, world);
    this.drawHud(ctx, world);
    if (world.bannerAge < 2.2 && world.screen === SCREEN_PLAY) this.drawBanner(ctx, world);
    if (world.screen === SCREEN_TITLE) this.drawTitle(ctx, world);
    if (world.screen === SCREEN_PAUSE) this.drawPause(ctx);
    if (world.screen === SCREEN_OVER) this.drawGameOver(ctx, world);
    ctx.restore();
  }

  // ---- the field -----------------------------------------------------------

  drawField(ctx, world) {
    ctx.fillStyle = COLOURS.background;
    ctx.fillRect(-20, -20, FIELD.width + 40, FIELD.height + 40);
    // Faint grid, so motion reads at a glance.
    ctx.strokeStyle = COLOURS.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 60; x < FIELD.width; x += 60) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, FIELD.height);
    }
    for (let y = 60; y < FIELD.height; y += 60) {
      ctx.moveTo(0, y);
      ctx.lineTo(FIELD.width, y);
    }
    ctx.stroke();
    for (const star of this.stars) {
      ctx.globalAlpha = star.a;
      ctx.fillStyle = '#c6cdea';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // A slow pulsing ring at the centre, the arena's heart.
    const pulse = 0.08 + 0.04 * Math.sin(world.time * 1.4);
    ctx.strokeStyle = `rgba(25, 227, 214, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(FIELD.width / 2, FIELD.height / 2, 150, 0, TAU);
    ctx.stroke();
  }

  // ---- entities ------------------------------------------------------------

  drawOrb(ctx, orb) {
    const colour = polarityColour(orb.polarity);
    const fade = orb.age > ORB.lifetimeSeconds - 2
      ? Math.max(0.25, 1 - (orb.age - (ORB.lifetimeSeconds - 2)) / 2)
      : 1;
    ctx.globalAlpha = fade;
    glow(ctx, orb.x, orb.y, ORB.radius * 3.2, colour, 0.5);
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, ORB.radius, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#0b1026';
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, ORB.radius - 4, 0, TAU);
    ctx.fill();
    chargeGlyph(ctx, orb.x, orb.y, orb.polarity, 13, colour);
    ctx.globalAlpha = 1;
  }

  drawMine(ctx, mine) {
    const spikes = 8;
    const fade = mine.age > MINE.lifetimeSeconds - 2
      ? Math.max(0.25, 1 - (mine.age - (MINE.lifetimeSeconds - 2)) / 2)
      : 1;
    ctx.globalAlpha = fade;
    glow(ctx, mine.x, mine.y, MINE.radius * 3.4, COLOURS.mine, 0.55);
    // Spiked shell.
    ctx.fillStyle = COLOURS.mine;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i += 1) {
      const angle = (i / (spikes * 2)) * TAU - Math.PI / 2;
      const r = i % 2 === 0 ? MINE.radius + 6 : MINE.radius - 2;
      const x = mine.x + Math.cos(angle) * r;
      const y = mine.y + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2b0210';
    ctx.beginPath();
    ctx.arc(mine.x, mine.y, MINE.radius - 5, 0, TAU);
    ctx.fill();
    chargeGlyph(ctx, mine.x, mine.y, mine.polarity, 12, '#ff8b96');
    ctx.globalAlpha = 1;
  }

  drawShip(ctx, world) {
    const p = world.player;
    const colour = polarityColour(p.polarity);
    const blink = p.invulnerable > 0 && Math.floor(world.time * 12) % 2 === 0;
    if (blink) return; // flashing grace after a hit
    const angle = Math.hypot(p.vx, p.vy) > 20
      ? Math.atan2(p.vy, p.vx)
      : -Math.PI / 2;
    glow(ctx, p.x, p.y, 44, colour, 0.55);
    // Polarity ring: the ship's charge, readable from across the screen.
    ctx.strokeStyle = colour;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 7, 0, TAU);
    ctx.stroke();
    // The dart itself, pointing where it flies.
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);
    ctx.fillStyle = '#f4f7ff';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(2, 0, 5, 0, TAU);
    ctx.fill();
    ctx.restore();
    // The charge sign floats above the ship — unless it would cover the score.
    if (p.y > 100) chargeGlyph(ctx, p.x, p.y - 30, p.polarity, 15, colour);
  }

  // ---- HUD and text ----------------------------------------------------------

  drawFloaters(ctx, world) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of world.floaters) {
      const alpha = f.age > 0.7 ? 1 - (f.age - 0.7) / 0.4 : 1;
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = 'bold 16px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y - f.age * 26);
    }
    ctx.globalAlpha = 1;
  }

  drawHud(ctx, world) {
    const pad = 16;
    // Score across the top, centre.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = 'bold 30px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#f4f7ff';
    ctx.fillText(String(world.score).padStart(6, '0'), FIELD.width / 2, 10);
    ctx.font = '11px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#8b93b8';
    ctx.fillText('SCORE', FIELD.width / 2, 42);
    // Combo meter under the score.
    if (world.multiplier > 1) {
      ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = polarityColour(world.player.polarity);
      ctx.fillText(`COMBO x${world.multiplier}`, FIELD.width / 2, 58);
    }
    // Lives in the top-left corner, as little ships.
    ctx.textAlign = 'left';
    ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#8b93b8';
    ctx.fillText('LIVES', pad, 14);
    for (let i = 0; i < PLAYER.startLives; i += 1) {
      const x = pad + 8 + i * 26;
      const y = 46;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = i < world.lives ? '#f4f7ff' : 'rgba(244,247,255,0.18)';
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-6, -6);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Wave number top-right.
    ctx.textAlign = 'right';
    ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#f4f7ff';
    ctx.fillText(`WAVE ${world.wave}`, FIELD.width - pad, 12);
    ctx.font = '11px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#8b93b8';
    ctx.fillText(`BEST ${world.best}`, FIELD.width - pad, 40);
    // Polarity, bottom-left: the rule in one line.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = polarityColour(world.player.polarity);
    ctx.fillText(
      `POLARITY ${polaritySign(world.player.polarity)}  —  SPACE / CLICK to flip`,
      pad, FIELD.height - 12,
    );
    ctx.textAlign = 'right';
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#5d6486';
    ctx.fillText('P pause · M mute', FIELD.width - pad, FIELD.height - 12);
    ctx.textBaseline = 'alphabetic';
  }

  drawBanner(ctx, world) {
    const alpha = world.bannerAge > 1.6 ? 1 - (world.bannerAge - 1.6) / 0.6 : 1;
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 44px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#f4f7ff';
    ctx.fillText(world.banner, FIELD.width / 2, FIELD.height / 2 - 70);
    ctx.globalAlpha = 1;
  }

  // ---- screens ---------------------------------------------------------------

  dim(ctx, alpha) {
    ctx.fillStyle = `rgba(5, 8, 20, ${alpha})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  drawTitle(ctx, world) {
    this.dim(ctx, 0.55);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // The two charges, facing off above the title.
    glow(ctx, FIELD.width / 2 - 130, 128, 60, COLOURS.positive, 0.7);
    glow(ctx, FIELD.width / 2 + 130, 128, 60, COLOURS.negative, 0.7);
    chargeGlyph(ctx, FIELD.width / 2 - 130, 128, POLARITY.POSITIVE, 44, COLOURS.positive);
    chargeGlyph(ctx, FIELD.width / 2 + 130, 128, POLARITY.NEGATIVE, 44, COLOURS.negative);
    ctx.font = 'bold 84px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#f4f7ff';
    ctx.fillText('AMPERE', FIELD.width / 2, 215);
    ctx.font = '20px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#c6cdea';
    ctx.fillText('a polarity arcade — same charge pulls, opposite charge pushes', FIELD.width / 2, 268);
    ctx.font = '17px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#8b93b8';
    const lines = [
      'WASD / arrows or mouse — fly the ship',
      'SPACE or click — flip polarity: match an orb to pull it in, match a mine to push it away',
      'Opposite orbs pay double if you chase them down · a mine of the opposite charge hunts you',
      '3 lives · waves get faster · flawless waves pay a bonus',
    ];
    lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 318 + i * 26));
    const blink = Math.floor(world.time * 2) % 2 === 0;
    if (blink) {
      ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = COLOURS.positive;
      ctx.fillText('CLICK or press ENTER to start', FIELD.width / 2, 452);
    }
    if (world.best > 0) {
      ctx.font = '15px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#8b93b8';
      ctx.fillText(`BEST ${world.best}`, FIELD.width / 2, 490);
    }
  }

  drawPause(ctx) {
    this.dim(ctx, 0.6);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 48px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#f4f7ff';
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 10);
    ctx.font = '18px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#8b93b8';
    ctx.fillText('press P to resume', FIELD.width / 2, FIELD.height / 2 + 34);
  }

  drawGameOver(ctx, world) {
    this.dim(ctx, 0.72);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 64px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ff4d5e';
    ctx.fillText('GAME OVER', FIELD.width / 2, 150);
    ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#8b93b8';
    ctx.fillText('FINAL SCORE', FIELD.width / 2, 215);
    ctx.font = 'bold 72px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#f4f7ff';
    ctx.fillText(String(world.score), FIELD.width / 2, 272);
    ctx.font = '18px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#c6cdea';
    const lines = [
      `reached WAVE ${world.wave}  ·  ${world.collected} orbs collected  ·  ${world.brave} brave catches`,
      `${world.nearMisses} near misses  ·  best ${world.best}`,
    ];
    lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 348 + i * 28));
    const blink = Math.floor(world.time * 2) % 2 === 0;
    if (blink) {
      ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = COLOURS.positive;
      ctx.fillText('press R or click to play again', FIELD.width / 2, 438);
    }
  }
}
