// Embercore: the whole game state and its rules. Pure logic, no DOM: a step takes the
// frame's input and returns which sounds it earned, so the same code runs in the
// browser, in the screenshot stager and in a headless probe.
import {
  BULLET, COMBO, CORE, EMBER, ENEMY, FIELD, ORB, POOL, POWERUP, SHIP, STEP, WAVE,
} from './config.js';
import { createRandom, pickWeighted } from './random.js';
import { edgeSpawn, reachedCore, spawnEnemy, steerEnemy, wavePlan } from './enemies.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export const EVENT_SHOOT = 1;
export const EVENT_KILL = 2;
export const EVENT_PICKUP = 4;
export const EVENT_SHIP_HIT = 8;
export const EVENT_CORE_HIT = 16;
export const EVENT_WAVE = 32;
export const EVENT_OVER = 64;
export const EVENT_POWER = 128;

const TAU = Math.PI * 2;

function makeStars(random) {
  const stars = [];
  for (let i = 0; i < 110; i += 1) {
    stars.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      layer: 1 + Math.floor(random() * 3),
      size: 0.6 + random() * 1.6,
      phase: random() * TAU,
    });
  }
  return stars;
}

export function createWorld(seed) {
  const random = createRandom(seed);
  const state = {
    seed,
    screen: SCREEN_TITLE,
    time: 0,
    score: 0,
    best: 0,
    wave: 0,
    lives: SHIP.lives,
    core: CORE.integrity,
    ship: freshShip(),
    enemies: [],
    bullets: [],
    orbs: [],
    embers: [],
    powerups: [],
    particles: [],
    floaters: [],
    spawnQueue: [],
    spawnIn: 0,
    spawnInterval: 1,
    breatherIn: 0,
    comboCount: 0,
    comboMult: 1,
    comboTimer: 0,
    shake: 0,
    flash: 0,
    banner: null,
    stars: makeStars(random),
    ambientIn: 0,
    over: false,
  };

  function freshShip() {
    return {
      x: FIELD.centerX, y: FIELD.height - 120,
      vx: 0, vy: 0, angle: -Math.PI / 2,
      fireIn: 0, invuln: 0, shield: false, rapidIn: 0, spreadIn: 0,
    };
  }

  function addFloater(x, y, text, color) {
    if (state.floaters.length >= POOL.floaters) state.floaters.shift();
    state.floaters.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      if (state.particles.length >= POOL.particles) state.particles.shift();
      const a = random() * TAU;
      const v = speed * (0.3 + random() * 0.7);
      state.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: 0.4 + random() * 0.5, maxLife: 0.9,
        size: 1.5 + random() * 2.5, color,
      });
    }
  }

  function addScore(base, x, y) {
    const gained = base * state.comboMult;
    state.score += gained;
    addFloater(x, y, `+${gained}`, '#f2f5ff');
    return gained;
  }

  function bumpCombo() {
    state.comboCount += 1;
    state.comboMult = Math.min(COMBO.max, 1 + Math.floor(state.comboCount / COMBO.step));
    state.comboTimer = COMBO.window;
  }

  function dropEmbers(x, y, count) {
    for (let i = 0; i < count; i += 1) {
      if (state.embers.length >= POOL.embers) return;
      const a = random() * TAU;
      state.embers.push({
        x, y,
        vx: Math.cos(a) * 40, vy: Math.sin(a) * 40,
        life: EMBER.life, maxLife: EMBER.life,
        radius: EMBER.radius,
      });
    }
  }

  function dropPowerup(x, y) {
    if (state.powerups.length >= POOL.powerups) return;
    if (random() > POWERUP.dropChance) return;
    state.powerups.push({
      x, y, kind: pickWeighted(random, POWERUP.weights),
      vy: 34, life: POWERUP.life, spin: 0,
    });
  }

  function killEnemy(e, award) {
    e.dead = true;
    const color = { drifter: '#e5534b', darter: '#ff7b54', spinner: '#c77dff', shooter: '#ff5d8f', shard: '#f15bb5', bulwark: '#ffd60a' }[e.kind];
    burst(e.x, e.y, color, e.kind === 'bulwark' ? 42 : 14, e.kind === 'bulwark' ? 260 : 170);
    if (award) {
      addScore(e.score, e.x, e.y);
      bumpCombo();
    }
    dropEmbers(e.x, e.y, e.embers);
    if (e.kind === 'spinner') {
      for (let i = 0; i < 2; i += 1) {
        const s = spawnEnemy(random, 'shard', e.x + (random() - 0.5) * 30, e.y + (random() - 0.5) * 30);
        state.enemies.push(s);
      }
    }
    if (e.kind === 'bulwark') {
      // A bulwark always pays a powerup; anything else may drop one.
      state.powerups.push({
        x: e.x, y: e.y, kind: pickWeighted(random, POWERUP.weights),
        vy: 34, life: POWERUP.life, spin: 0,
      });
    } else dropPowerup(e.x, e.y);
  }

  function startWave(n) {
    state.wave = n;
    const plan = wavePlan(n, random);
    state.spawnQueue = plan.list.slice();
    if (n % 5 === 0) state.spawnQueue.unshift('bulwark');
    state.spawnInterval = plan.interval;
    state.spawnIn = 0.6;
    state.banner = { text: `WAVE ${n}`, sub: n % 5 === 0 ? 'BULWARK INBOUND' : `${plan.count + (n % 5 === 0 ? 1 : 0)} hostiles`, t: 2.4 };
  }

  function gameOver() {
    state.screen = SCREEN_OVER;
    state.over = true;
    state.banner = null;
    if (state.score > state.best) state.best = state.score;
  }

  function hurtShip() {
    const ship = state.ship;
    if (ship.invuln > 0) return 0;
    if (ship.shield) {
      ship.shield = false;
      ship.invuln = 1.2;
      burst(ship.x, ship.y, '#4fe3c1', 18, 200);
      addFloater(ship.x, ship.y - 24, 'SHIELD DOWN', '#4fe3c1');
      return EVENT_SHIP_HIT;
    }
    state.lives -= 1;
    ship.invuln = SHIP.invulnerable;
    state.shake = 14;
    state.flash = 0.35;
    burst(ship.x, ship.y, '#4fe3c1', 26, 240);
    if (state.lives <= 0) {
      burst(ship.x, ship.y, '#ff5964', 40, 300);
      gameOver();
      return EVENT_SHIP_HIT | EVENT_OVER;
    }
    return EVENT_SHIP_HIT;
  }

  function hurtCore(e) {
    e.dead = true;
    state.core -= 1;
    state.shake = 18;
    state.flash = 0.5;
    burst(CORE.x, CORE.y, '#ffd166', 30, 260);
    addFloater(CORE.x, CORE.y - CORE.radius - 14, 'CORE HIT', '#ff5964');
    if (state.core <= 0) {
      burst(CORE.x, CORE.y, '#ffd166', 60, 340);
      gameOver();
      return EVENT_CORE_HIT | EVENT_OVER;
    }
    return EVENT_CORE_HIT;
  }

  function updateParticles(dt) {
    for (const p of state.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.98; p.vy *= 0.98;
      p.life -= dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
    for (const f of state.floaters) { f.y -= 34 * dt; f.life -= dt; }
    state.floaters = state.floaters.filter((f) => f.life > 0);
  }

  function updateAmbient(dt) {
    // The title screen's living backdrop: slow drifters wander past, never attacking.
    state.ambientIn -= dt;
    if (state.ambientIn <= 0 && state.enemies.length < 7) {
      state.ambientIn = 1.4;
      const at = edgeSpawn(random);
      const e = spawnEnemy(random, 'drifter', at.x, at.y);
      e.vx *= 0.5; e.vy *= 0.5;
      state.enemies.push(e);
    }
    for (const e of state.enemies) {
      steerEnemy(e, dt, state.time);
      if (e.x < -60 || e.x > FIELD.width + 60 || e.y < -60 || e.y > FIELD.height + 60) e.dead = true;
    }
    state.enemies = state.enemies.filter((e) => !e.dead);
    updateParticles(dt);
  }

  function stepPlay(dt, input) {
    let events = 0;
    const ship = state.ship;

    // --- ship movement: accelerate toward the intent, then drag and clamp ---
    const len = Math.hypot(input.mx, input.my);
    if (len > 0.01) {
      const nx = input.mx / Math.max(1, len);
      const ny = input.my / Math.max(1, len);
      ship.vx += nx * SHIP.accel * dt;
      ship.vy += ny * SHIP.accel * dt;
    }
    ship.vx *= Math.pow(0.0015, dt);
    ship.vy *= Math.pow(0.0015, dt);
    const sp = Math.hypot(ship.vx, ship.vy);
    if (sp > SHIP.speed) { ship.vx = (ship.vx / sp) * SHIP.speed; ship.vy = (ship.vy / sp) * SHIP.speed; }
    ship.x = Math.min(FIELD.width - SHIP.radius, Math.max(SHIP.radius, ship.x + ship.vx * dt));
    ship.y = Math.min(FIELD.height - SHIP.radius, Math.max(SHIP.radius, ship.y + ship.vy * dt));

    // --- aim: the mouse, or the nearest enemy while touching ---
    let aimX = input.aimX;
    let aimY = input.aimY;
    if (input.touchActive) {
      const near = nearestEnemy(ship.x, ship.y);
      if (near) { aimX = near.x; aimY = near.y; }
    }
    ship.angle = Math.atan2(aimY - ship.y, aimX - ship.x);

    // --- firing ---
    ship.fireIn -= dt;
    const interval = ship.rapidIn > 0 ? SHIP.rapidInterval : SHIP.fireInterval;
    if (input.firing && ship.fireIn <= 0 && state.bullets.length < POOL.bullets - 3) {
      ship.fireIn = interval;
      const angles = ship.spreadIn > 0 ? [-0.14, 0, 0.14] : [0];
      for (const off of angles) {
        const a = ship.angle + off;
        state.bullets.push({
          x: ship.x + Math.cos(a) * 20, y: ship.y + Math.sin(a) * 20,
          vx: Math.cos(a) * SHIP.bulletSpeed, vy: Math.sin(a) * SHIP.bulletSpeed,
          radius: SHIP.bulletRadius, life: BULLET.life, dead: false,
        });
      }
      events |= EVENT_SHOOT;
    }
    if (ship.rapidIn > 0) ship.rapidIn -= dt;
    if (ship.spreadIn > 0) ship.spreadIn -= dt;
    if (ship.invuln > 0) ship.invuln -= dt;

    // --- spawning ---
    if (state.spawnQueue.length > 0) {
      state.spawnIn -= dt;
      if (state.spawnIn <= 0) {
        state.spawnIn = state.spawnInterval;
        const kind = state.spawnQueue.shift();
        state.enemies.push(spawnEnemy(random, kind));
      }
    } else if (state.enemies.length === 0 && state.breatherIn <= 0) {
      // Wave cleared: bonus, banner, breather, next wave.
      const bonus = WAVE.clearBonus * state.wave;
      state.score += bonus;
      addFloater(FIELD.centerX, 200, `WAVE CLEAR +${bonus}`, '#4fe3c1');
      state.banner = { text: `WAVE ${state.wave} CLEAR`, sub: `BONUS +${bonus}`, t: 2.2 };
      state.breatherIn = WAVE.breather;
      events |= EVENT_WAVE;
    }
    if (state.breatherIn > 0) {
      state.breatherIn -= dt;
      if (state.breatherIn <= 0 && state.spawnQueue.length === 0) startWave(state.wave + 1);
    }

    // --- bullets ---
    for (const b of state.bullets) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20 || b.life <= 0) b.dead = true;
    }

    // --- enemies ---
    for (const e of state.enemies) {
      steerEnemy(e, dt, state.time);
      if (e.kind === 'shooter') {
        e.fireIn -= dt;
        if (e.fireIn <= 0 && state.orbs.length < POOL.orbs) {
          e.fireIn = 2.2 + random() * 0.6;
          const a = Math.atan2(ship.y - e.y, ship.x - e.x);
          state.orbs.push({
            x: e.x, y: e.y,
            vx: Math.cos(a) * ORB.speed, vy: Math.sin(a) * ORB.speed,
            radius: ORB.radius, life: 6, dead: false,
          });
        }
      }
      if (reachedCore(e)) { events |= hurtCore(e); if (state.over) return events; }
    }

    // --- orbs ---
    for (const o of state.orbs) {
      o.x += o.vx * dt; o.y += o.vy * dt; o.life -= dt;
      if (o.x < -20 || o.x > FIELD.width + 20 || o.y < -20 || o.y > FIELD.height + 20 || o.life <= 0) o.dead = true;
    }

    // --- bullet vs enemy / orb ---
    for (const b of state.bullets) {
      if (b.dead) continue;
      for (const e of state.enemies) {
        if (e.dead) continue;
        const dx = b.x - e.x; const dy = b.y - e.y;
        const r = b.radius + e.radius;
        if (dx * dx + dy * dy < r * r) {
          b.dead = true;
          e.hp -= 1; e.flash = 0.12;
          burst(b.x, b.y, '#b8fff1', 3, 90);
          if (e.hp <= 0) { killEnemy(e, true); events |= EVENT_KILL; }
          break;
        }
      }
      if (b.dead) continue;
      for (const o of state.orbs) {
        if (o.dead) continue;
        const dx = b.x - o.x; const dy = b.y - o.y;
        const r = b.radius + o.radius;
        if (dx * dx + dy * dy < r * r) {
          b.dead = true; o.dead = true;
          addScore(ORB.score, o.x, o.y);
          bumpCombo();
          burst(o.x, o.y, '#ff5d8f', 8, 120);
          events |= EVENT_KILL;
          break;
        }
      }
    }

    // --- enemy vs ship: while the ship blinks invulnerable, enemies pass through it ---
    if (ship.invuln <= 0) {
      for (const e of state.enemies) {
        if (e.dead) continue;
        const dx = e.x - ship.x; const dy = e.y - ship.y;
        const r = e.radius + SHIP.radius - 2;
        if (dx * dx + dy * dy < r * r) {
          if (e.kind === 'bulwark') {
            e.hp -= 4;
            e.vx = -e.vx * 0.6; e.vy = -e.vy * 0.6;
            if (e.hp <= 0) { killEnemy(e, true); events |= EVENT_KILL; }
          } else {
            killEnemy(e, false);
          }
          events |= hurtShip();
          if (state.over) return events;
          break;
        }
      }
    }

    // --- orb vs ship ---
    if (ship.invuln <= 0) {
      for (const o of state.orbs) {
        if (o.dead) continue;
        const dx = o.x - ship.x; const dy = o.y - ship.y;
        const r = o.radius + SHIP.radius - 2;
        if (dx * dx + dy * dy < r * r) {
          o.dead = true;
          events |= hurtShip();
          if (state.over) return events;
          break;
        }
      }
    }

    // --- embers: drift to the core, picked up by the ship or absorbed by the core ---
    for (const em of state.embers) {
      const dx = CORE.x - em.x; const dy = CORE.y - em.y;
      const d = Math.hypot(dx, dy) || 1;
      em.vx += (dx / d) * EMBER.drift * dt * 2;
      em.vy += (dy / d) * EMBER.drift * dt * 2;
      em.vx *= 0.995; em.vy *= 0.995;
      em.x += em.vx * dt; em.y += em.vy * dt;
      em.life -= dt;
      const sdx = em.x - ship.x; const sdy = em.y - ship.y;
      const sr = em.radius + SHIP.radius + 6;
      if (sdx * sdx + sdy * sdy < sr * sr) {
        em.life = 0;
        addScore(EMBER.value, em.x, em.y);
        bumpCombo();
        burst(em.x, em.y, '#ffb703', 6, 110);
        events |= EVENT_PICKUP;
      } else if (d < CORE.radius + em.radius) {
        em.life = 0;
        state.score += EMBER.absorbValue;
        burst(em.x, em.y, '#ffd166', 4, 80);
      } else if (em.life <= 0) {
        // It fades where it is.
      }
    }
    state.embers = state.embers.filter((em) => em.life > 0);

    // --- powerups ---
    for (const p of state.powerups) {
      p.y += p.vy * dt; p.spin += dt * 3; p.life -= dt;
      const dx = p.x - ship.x; const dy = p.y - ship.y;
      const r = 20 + SHIP.radius;
      if (dx * dx + dy * dy < r * r) {
        p.life = 0;
        if (p.kind === 'shield') ship.shield = true;
        if (p.kind === 'rapid') ship.rapidIn = POWERUP.rapid;
        if (p.kind === 'spread') ship.spreadIn = POWERUP.spread;
        if (p.kind === 'repair') state.core = Math.min(CORE.integrity, state.core + 1);
        addFloater(ship.x, ship.y - 26, p.kind.toUpperCase() + '!', '#4fe3c1');
        burst(ship.x, ship.y, '#4fe3c1', 12, 150);
        events |= EVENT_POWER | EVENT_PICKUP;
      }
    }
    state.powerups = state.powerups.filter((p) => p.life > 0);

    // --- sweep the dead ---
    state.bullets = state.bullets.filter((b) => !b.dead);
    state.orbs = state.orbs.filter((o) => !o.dead);
    state.enemies = state.enemies.filter((e) => !e.dead);

    // --- combo timer ---
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) { state.comboCount = 0; state.comboMult = 1; }
    }

    // --- decay ---
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    if (state.flash > 0) state.flash -= dt;
    if (state.banner !== null) {
      state.banner.t -= dt;
      if (state.banner.t <= 0) state.banner = null;
    }
    updateParticles(dt);
    return events;
  }

  function nearestEnemy(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const e of state.enemies) {
      const d = (e.x - x) * (e.x - x) + (e.y - y) * (e.y - y);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  return {
    state,
    /** Fresh start: title screen, ambient drifters, best score kept. */
    reset() {
      const keepBest = state.best;
      state.screen = SCREEN_TITLE;
      state.time = 0;
      state.score = 0;
      state.wave = 0;
      state.lives = SHIP.lives;
      state.core = CORE.integrity;
      state.ship = freshShip();
      state.enemies = [];
      state.bullets = [];
      state.orbs = [];
      state.embers = [];
      state.powerups = [];
      state.particles = [];
      state.floaters = [];
      state.spawnQueue = [];
      state.spawnIn = 0;
      state.breatherIn = 0;
      state.comboCount = 0;
      state.comboMult = 1;
      state.comboTimer = 0;
      state.shake = 0;
      state.flash = 0;
      state.banner = null;
      state.ambientIn = 0;
      state.over = false;
      state.best = keepBest;
    },
    /** Begin a run: wave 1 spawns, the ship is live. */
    start() {
      this.reset();
      state.screen = SCREEN_PLAY;
      startWave(1);
    },
    /** Jump straight to a wave (the screenshot stager's surge scene). */
    startWave(n) {
      this.reset();
      state.screen = SCREEN_PLAY;
      startWave(n);
    },
    pause() { if (state.screen === SCREEN_PLAY) state.screen = SCREEN_PAUSED; },
    resume() { if (state.screen === SCREEN_PAUSED) state.screen = SCREEN_PLAY; },
    /** One fixed step. `input` is null on the title and game-over screens. */
    step(dt, input) {
      state.time += dt;
      if (state.screen === SCREEN_TITLE) { updateAmbient(dt); return 0; }
      if (state.screen === SCREEN_OVER) { updateParticles(dt); return 0; }
      if (state.screen === SCREEN_PAUSED) return 0;
      return stepPlay(dt, input);
    },
    nearestEnemy,
  };
}

export { STEP };
