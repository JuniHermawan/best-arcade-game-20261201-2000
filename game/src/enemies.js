// Enemy kinds and how they move: every kind drifts toward the core, each in its own way,
// and each wave's spawn list is built here from the wave number.
import { CORE, ENEMY, FIELD, WAVE } from './config.js';

/** Which kinds a wave may spawn, by wave number. */
export function kindsForWave(wave) {
  const kinds = ['drifter'];
  if (wave >= 2) kinds.push('darter');
  if (wave >= 3) kinds.push('spinner');
  if (wave >= 4) kinds.push('shooter');
  return kinds;
}

/** How many enemies a wave spawns, and how often. */
export function wavePlan(wave, random) {
  const count = WAVE.baseCount + WAVE.perWave * wave;
  const interval = Math.max(WAVE.minInterval, WAVE.spawnInterval * Math.pow(WAVE.intervalScale, wave - 1));
  const kinds = kindsForWave(wave);
  const list = [];
  for (let i = 0; i < count; i += 1) {
    // Later spawns in a wave skew toward the harder kinds.
    const pool = kinds.slice(0, 1 + Math.min(kinds.length - 1, Math.floor((i / count) * kinds.length)));
    list.push(pool[Math.floor(random() * pool.length)]);
  }
  return { count, interval, kinds, list };
}

/** A spawn point on a screen edge, away from the core's line of sight where possible. */
export function edgeSpawn(random) {
  const side = Math.floor(random() * 4);
  const m = 30;
  if (side === 0) return { x: m + random() * (FIELD.width - 2 * m), y: -24 };
  if (side === 1) return { x: m + random() * (FIELD.width - 2 * m), y: FIELD.height + 24 };
  if (side === 2) return { x: -24, y: m + random() * (FIELD.height - 2 * m) };
  return { x: FIELD.width + 24, y: m + random() * (FIELD.height - 2 * m) };
}

/** Make one enemy of `kind` at the edge, aimed loosely at the core. */
export function spawnEnemy(random, kind, x, y) {
  const spec = ENEMY[kind];
  const at = x === undefined ? edgeSpawn(random) : { x, y };
  const angle = Math.atan2(CORE.y - at.y, CORE.x - at.x) + (random() - 0.5) * 0.5;
  return {
    kind,
    x: at.x, y: at.y,
    vx: Math.cos(angle) * spec.speed,
    vy: Math.sin(angle) * spec.speed,
    hp: spec.hp, maxHp: spec.hp,
    radius: spec.radius,
    score: spec.score,
    embers: spec.embers,
    spin: random() * Math.PI * 2,
    spinRate: (random() - 0.5) * 3,
    wobble: random() * Math.PI * 2,
    wobbleRate: 1.5 + random() * 2,
    fireIn: 1.2 + random() * 1.2,
    flash: 0,
    dead: false,
  };
}

/** Steer one enemy for a step: every kind homes toward the core at its own turn rate
 * (so nothing can fly past the core and wander off the field forever), each in its own way:
 * drifters fall straight, darters zigzag, spinners spin in. */
export function steerEnemy(e, dt, time) {
  const speed = Math.hypot(e.vx, e.vy) || 1;
  const want = Math.atan2(CORE.y - e.y, CORE.x - e.x);
  const have = Math.atan2(e.vy, e.vx);
  let diff = want - have;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const turn = { drifter: 2.2, darter: 1.4, spinner: 1.8, shooter: 1.2, shard: 2.6, bulwark: 0.9 }[e.kind] ?? 1.5;
  const clamped = Math.max(-turn * dt, Math.min(turn * dt, diff));
  const a = have + clamped;
  e.vx = Math.cos(a) * speed;
  e.vy = Math.sin(a) * speed;
  if (e.kind === 'darter') {
    const px = -Math.sin(a);
    const py = Math.cos(a);
    const wob = Math.sin(time * e.wobbleRate + e.wobble) * 90;
    e.x += (e.vx + px * wob) * dt;
    e.y += (e.vy + py * wob) * dt;
  } else if (e.kind === 'spinner' || e.kind === 'bulwark') {
    e.spin += e.spinRate * dt;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
  } else {
    e.x += e.vx * dt;
    e.y += e.vy * dt;
  }
  if (e.flash > 0) e.flash -= dt;
}

/** Has this enemy reached the core it was hunting? */
export function reachedCore(e) {
  const dx = e.x - CORE.x;
  const dy = e.y - CORE.y;
  return dx * dx + dy * dy < (CORE.radius + e.radius * 0.6) * (CORE.radius + e.radius * 0.6);
}
