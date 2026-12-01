// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, centerX: 640, centerY: 360 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The ember core the player defends: it sits at the centre and absorbs stray embers. */
export const CORE = { x: 640, y: 360, radius: 46, integrity: 5 };

export const SHIP = {
  radius: 14,
  speed: 430,
  accel: 2600,
  fireInterval: 0.16,
  rapidInterval: 0.08,
  bulletSpeed: 760,
  bulletRadius: 4,
  invulnerable: 2.0,
  lives: 3,
};

export const BULLET = { damage: 1, life: 1.1 };

/** Enemy kinds: each one moves, looks and pays differently. */
export const ENEMY = {
  drifter: { hp: 1, speed: 58, radius: 16, score: 10, embers: 1 },
  darter: { hp: 1, speed: 138, radius: 12, score: 20, embers: 1 },
  spinner: { hp: 2, speed: 84, radius: 18, score: 30, embers: 2 },
  shooter: { hp: 2, speed: 46, radius: 17, score: 40, embers: 2 },
  shard: { hp: 1, speed: 165, radius: 9, score: 10, embers: 0 },
  bulwark: { hp: 32, speed: 30, radius: 44, score: 300, embers: 3 },
};

export const ORB = { speed: 150, radius: 7, score: 5 };

export const EMBER = { radius: 8, value: 25, absorbValue: 10, life: 7, drift: 26 };

export const COMBO = { window: 2.5, perKill: 1, step: 4, max: 8 };

/** A wave's spawn list: count grows with the wave, new kinds join as waves rise. */
export const WAVE = {
  baseCount: 6,
  perWave: 3,
  spawnInterval: 0.9,
  intervalScale: 0.94,
  minInterval: 0.3,
  clearBonus: 100,
  breather: 3,
};

export const POWERUP = {
  dropChance: 0.09,
  life: 9,
  rapid: 8,
  spread: 8,
  weights: { shield: 30, rapid: 30, spread: 25, repair: 15 },
};

/** How many particles, bullets and floaters can exist at once; pools are allocated once, at boot. */
export const POOL = { bullets: 96, orbs: 48, embers: 48, particles: 320, floaters: 32, powerups: 8 };

export const PALETTE = {
  backdrop: '#070a16',
  skyTop: '#0b1030',
  skyBottom: '#160a2e',
  core: '#ffd166',
  coreRing: '#ff9f1c',
  ship: '#4fe3c1',
  shipFlame: '#ffcf5c',
  bullet: '#b8fff1',
  ember: '#ffb703',
  drifter: '#e5534b',
  darter: '#ff7b54',
  spinner: '#c77dff',
  shooter: '#ff5d8f',
  shard: '#f15bb5',
  bulwark: '#ffd60a',
  orb: '#ff5d8f',
  panel: '#141a2e',
  panelEdge: '#2b3554',
  text: '#f2f5ff',
  muted: '#8b93b8',
  danger: '#ff5964',
  good: '#4fe3c1',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'embercore.best';
