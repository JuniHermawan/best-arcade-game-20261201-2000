// Embercore's boot and frame loop: wire input, audio and the renderer to the world,
// run the simulation at a fixed 60 steps a second, and stage a screenshot scene
// when the page is opened with ?shot=start|play|surge|end.
import { BEST_KEY, FIELD, STEP } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_CORE_HIT, EVENT_KILL, EVENT_OVER, EVENT_PICKUP, EVENT_POWER, EVENT_SHIP_HIT, EVENT_SHOOT, EVENT_WAVE, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './world.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? 1) || 1;
const shot = params.get('shot');

const input = createInput(canvas);
const audio = createAudio();
const world = createWorld(seed);
const state = world.state;
// A read-only handle for play-testing and debugging (the driver reads the score).
window.__embercore = world;

// The best score survives between visits in this browser only.
try {
  state.best = Number(window.localStorage.getItem(BEST_KEY) ?? 0) || 0;
} catch {
  state.best = 0;
}

function saveBest() {
  try {
    window.localStorage.setItem(BEST_KEY, String(state.best));
  } catch {
    // A browser that refuses storage still plays the game.
  }
}

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - FIELD.width * scale) / 2, (canvas.height - FIELD.height * scale) / 2);
}

function playEvents(events) {
  if ((events & EVENT_SHOOT) !== 0) audio.shoot();
  if ((events & EVENT_KILL) !== 0) audio.hit();
  if ((events & EVENT_PICKUP) !== 0) audio.pickup();
  if ((events & EVENT_POWER) !== 0) audio.power();
  if ((events & EVENT_SHIP_HIT) !== 0) audio.boom();
  if ((events & EVENT_CORE_HIT) !== 0) audio.boom();
  if ((events & EVENT_WAVE) !== 0) audio.wave();
  if ((events & EVENT_OVER) !== 0) { audio.over(); saveBest(); }
}

function announce() {
  const lines = {
    [SCREEN_TITLE]: 'Embercore. Press Enter to launch.',
    [SCREEN_PLAY]: `Score ${state.score}. Wave ${state.wave}. Hull ${state.lives}. Core ${state.core}.`,
    [SCREEN_PAUSED]: 'Paused.',
    [SCREEN_OVER]: `Game over. Final score ${state.score}.`,
  };
  status.textContent = lines[state.screen] ?? '';
}

if (shot !== null) {
  // A screenshot scene: stage it synchronously, draw one frame, and stop.
  // The frame is the simulation's own state, so the capture is exact.
  fitCanvas();
  stageShot(shot, world);
  render(ctx, state);
  announce();
  window.__shotReady = true;
} else {
  fitCanvas();
  window.addEventListener('resize', fitCanvas);
  let last = performance.now();
  let acc = 0;
  let announcedScreen = null;

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    // Menu keys, checked once a frame.
    if (input.consumePressed('Enter')) {
      audio.unlock();
      if (state.screen === SCREEN_TITLE) world.start();
    }
    if (input.consumePressed('KeyR') && state.screen === SCREEN_OVER) world.start();
    if (input.consumePressed('KeyP')) {
      if (state.screen === SCREEN_PLAY) world.pause();
      else if (state.screen === SCREEN_PAUSED) world.resume();
    }
    if (input.consumePressed('KeyM')) audio.toggleMute();
    if (input.consumePressed('Space') && state.screen === SCREEN_TITLE) {
      audio.unlock();
      world.start();
    }
    if (input.held('Escape') && state.screen === SCREEN_PLAY) world.pause();
    if (state.screen === SCREEN_PLAY) {
      while (acc >= STEP) {
        const events = world.step(STEP, input.intent(state.ship));
        playEvents(events);
        acc -= STEP;
      }
    } else {
      acc = 0;
      if (state.screen === SCREEN_TITLE || state.screen === SCREEN_OVER) world.step(STEP, null);
    }
    if (state.screen !== announcedScreen) { announce(); announcedScreen = state.screen; }
    render(ctx, state);
    input.endFrame();
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);
}
