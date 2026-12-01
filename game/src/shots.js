// The screenshot scenes behind ?shot=start|play|surge|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot,
// so the frame is what a short game really looks like and the same seed always gives
// the same frame. No scene is posed: every pixel comes from the simulation.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER, SCREEN_OVER, SCREEN_PLAY } from './world.js';

const START_SECONDS = 5;
const SURGE_SECONDS = 7;
const END_LIMIT_SECONDS = 600;

/**
 * Steer the ship for one step. The good pilot keeps clear of the nearest threat,
 * chases the nearest ember, and always fires at the nearest enemy; the weak pilot
 * never fires and only chases embers, so it is caught out as a hurried player is.
 */
function autopilot(world, good) {
  const state = world.state;
  const ship = state.ship;
  let mx = 0;
  let my = 0;
  const threat = world.nearestEnemy(ship.x, ship.y);
  let threatD = Infinity;
  if (threat) threatD = Math.hypot(threat.x - ship.x, threat.y - ship.y);
  if (good && threat && threatD < 190) {
    // Flee the threat, but stay on the field.
    const dx = ship.x - threat.x;
    const dy = ship.y - threat.y;
    const d = Math.hypot(dx, dy) || 1;
    mx = dx / d;
    my = dy / d;
  } else {
    // Chase the nearest ember; else drift toward the middle ring.
    let target = null;
    let bestD = Infinity;
    for (const em of state.embers) {
      const d = (em.x - ship.x) * (em.x - ship.x) + (em.y - ship.y) * (em.y - ship.y);
      if (d < bestD) { bestD = d; target = em; }
    }
    const tx = target ? target.x : FIELD.centerX;
    const ty = target ? target.y : FIELD.centerY - 200;
    const dx = tx - ship.x;
    const dy = ty - ship.y;
    const d = Math.hypot(dx, dy);
    if (d > 14) { mx = dx / d; my = dy / d; }
  }
  let aimX = ship.x;
  let aimY = ship.y - 100;
  if (threat) { aimX = threat.x; aimY = threat.y; }
  return { mx, my, aimX, aimY, firing: good, touchActive: false };
}

/** Run the world forward until `stop` says so, at most `limitSeconds`. */
function playForward(world, seconds, good, stop) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, autopilot(world, good));
    if ((events & EVENT_OVER) !== 0) break;
    if (stop !== undefined && stop(world.state)) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the title screen over a living backdrop. play: a mid-game firefight.
 * surge: wave 5, the bulwark inbound. end: a real game over, played out badly.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    // Jump to wave 3, hold fire while the wave builds up around the core,
    // then open fire: the frame shows a real mid-game firefight, not a tail.
    world.startWave(3);
    playForward(world, 8, false);
    playForward(world, 3, true);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'surge') {
    world.startWave(5);
    // The bulwark leads the wave, so a fixed 12 seconds puts it mid-field.
    playForward(world, SURGE_SECONDS, true);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    world.start();
    // A real first run: a few seconds of decent play, then a hurried collapse.
    playForward(world, 6, true);
    playForward(world, END_LIMIT_SECONDS - 6, false);
    return { screen: SCREEN_OVER };
  }
  world.reset();
  for (let i = 0; i < Math.floor(START_SECONDS / STEP); i += 1) world.step(STEP, null);
  return { screen: SCREEN_TITLE };
}
