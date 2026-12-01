// AMPERE's entry point: the loop, the screens, and the screenshot scenes.
// Live play runs on requestAnimationFrame with a fixed 1/60 s simulation
// step; a ?shot= URL stages one deterministic scene, draws it once and
// stops, so a screenshot is the same frame every time.
import { FIELD, STEP } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { World, SCREEN_OVER, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE } from './world.js';
import { Renderer } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = FIELD.width;
canvas.height = FIELD.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? 1) || 1;

const world = new World(seed);
const renderer = new Renderer(canvas);
const input = new Input(canvas);
const sounds = new SoundBank();
const status = document.getElementById('status');

function announce() {
  if (!status) return;
  status.textContent = `Score ${world.score}, ${world.lives} lives, wave ${world.wave}.`;
}

// ---- screenshot mode: stage, draw once, stop --------------------------------
if (shotName) {
  const staged = stageShot(shotName, world);
  world.screen = staged.screen;
  renderer.render(world);
} else {
  // ---- live play ------------------------------------------------------------
  let last = performance.now();
  let accumulator = 0;

  function startGame() {
    sounds.unlock();
    world.reset();
    world.screen = SCREEN_PLAY;
    announce();
  }

  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    input.tick(world.time);

    // Screen transitions, from any screen.
    if (world.screen === SCREEN_TITLE) {
      if (input.flipRequested() || input.keyPressed('Enter')) startGame();
    } else if (world.screen === SCREEN_OVER) {
      if (input.flipRequested() || input.keyPressed('r') || input.keyPressed('R') || input.keyPressed('Enter')) {
        startGame();
      }
    } else if (world.screen === SCREEN_PLAY) {
      if (input.keyPressed('p') || input.keyPressed('P') || input.keyPressed('Escape')) {
        world.screen = SCREEN_PAUSE;
      }
    } else if (world.screen === SCREEN_PAUSE) {
      if (input.keyPressed('p') || input.keyPressed('P') || input.keyPressed('Escape')) {
        world.screen = SCREEN_PLAY;
      }
    }
    if (input.keyPressed('m') || input.keyPressed('M')) sounds.toggleMute();

    if (world.screen === SCREEN_PLAY) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        world.step(STEP, input, sounds);
        accumulator -= STEP;
        if (world.screen !== SCREEN_PLAY) {
          accumulator = 0;
          break;
        }
      }
      announce();
    }
    // The title screen still needs time for its blinking prompt.
    if (world.screen === SCREEN_TITLE || world.screen === SCREEN_OVER) world.time += elapsed;

    renderer.render(world);
    requestAnimationFrame(frame);
  }

  // Any first gesture unlocks sound; the game itself starts on click/Enter.
  window.addEventListener('pointerdown', () => sounds.unlock(), { once: true });
  window.addEventListener('keydown', () => sounds.unlock(), { once: true });
  requestAnimationFrame(frame);
}
