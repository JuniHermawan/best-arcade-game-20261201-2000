// Everything the player sees: the starfield, the core, the ship and its enemies,
// the particles, the HUD (score at the top, lives and core in the corners, the
// wave number) and the title, pause and game-over overlays. All animation phases
// read the world's own clock, never the wall clock, so a staged frame is exact.
import { CORE, FIELD, FONT, PALETTE, SHIP } from './config.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const TAU = Math.PI * 2;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function poly(ctx, x, y, radius, sides, rot) {
  ctx.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const a = rot + (i / sides) * TAU;
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawBackground(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Two soft nebula blobs, fixed in place.
  for (const [x, y, r, color] of [
    [220, 140, 260, 'rgba(199,125,255,0.10)'],
    [1060, 580, 300, 'rgba(79,227,193,0.08)'],
    [980, 120, 200, 'rgba(255,183,3,0.06)'],
  ]) {
    const ng = ctx.createRadialGradient(x, y, 0, x, y, r);
    ng.addColorStop(0, color);
    ng.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ng;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (const s of state.stars) {
    const tw = 0.55 + 0.45 * Math.sin(state.time * 1.7 + s.phase);
    ctx.globalAlpha = tw * (0.35 + s.layer * 0.2);
    ctx.fillStyle = '#dfe6ff';
    ctx.fillRect(s.x, s.y, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function drawCore(ctx, state) {
  const pulse = 1 + 0.05 * Math.sin(state.time * 2.2);
  const x = CORE.x;
  const y = CORE.y;
  // Outer warning ring when the core is down to its last integrity.
  if (state.core <= 2 && state.screen === SCREEN_PLAY) {
    ctx.strokeStyle = `rgba(255,89,100,${0.35 + 0.3 * Math.sin(state.time * 6)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, CORE.radius + 22, 0, TAU);
    ctx.stroke();
  }
  const g = ctx.createRadialGradient(x, y, 4, x, y, CORE.radius * pulse);
  g.addColorStop(0, '#fff7d6');
  g.addColorStop(0.55, PALETTE.core);
  g.addColorStop(1, 'rgba(255,159,28,0.15)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, CORE.radius * pulse, 0, TAU);
  ctx.fill();
  // Rotating segments around the core.
  ctx.strokeStyle = PALETTE.coreRing;
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i += 1) {
    const a0 = state.time * 0.5 + (i * TAU) / 3;
    ctx.beginPath();
    ctx.arc(x, y, CORE.radius + 10, a0, a0 + 0.9);
    ctx.stroke();
  }
  ctx.fillStyle = '#1a1206';
  ctx.font = `700 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CORE', x, y - 1);
}

function drawShip(ctx, state) {
  const s = state.ship;
  if (state.screen !== SCREEN_PLAY) return;
  // Blinking while invulnerable: a clear reason the ship cannot be hit.
  if (s.invuln > 0 && Math.floor(state.time * 12) % 2 === 0) return;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  // Engine flame.
  const flame = 10 + 6 * Math.sin(state.time * 31);
  ctx.fillStyle = PALETTE.shipFlame;
  ctx.beginPath();
  ctx.moveTo(-12, 5);
  ctx.lineTo(-12 - flame, 0);
  ctx.lineTo(-12, -5);
  ctx.closePath();
  ctx.fill();
  // Hull: a sleek dart.
  ctx.fillStyle = PALETTE.ship;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, 10);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, -10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0b1030';
  ctx.beginPath();
  ctx.arc(4, 0, 4, 0, TAU);
  ctx.fill();
  ctx.restore();
  if (s.shield) {
    ctx.strokeStyle = 'rgba(79,227,193,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, SHIP.radius + 8, 0, TAU);
    ctx.stroke();
  }
}

function enemyColor(kind) {
  return {
    drifter: PALETTE.drifter, darter: PALETTE.darter, spinner: PALETTE.spinner,
    shooter: PALETTE.shooter, shard: PALETTE.shard, bulwark: PALETTE.bulwark,
  }[kind];
}

function drawEnemies(ctx, state) {
  for (const e of state.enemies) {
    const color = enemyColor(e.kind);
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.globalAlpha = e.flash > 0 ? 0.95 : 1;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    if (e.kind === 'drifter') {
      poly(ctx, 0, 0, e.radius, 6, e.spin * 0.2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      poly(ctx, -4, -3, e.radius * 0.45, 5, 0.6);
      ctx.fill();
    } else if (e.kind === 'darter') {
      ctx.rotate(Math.atan2(e.vy, e.vx));
      ctx.beginPath();
      ctx.moveTo(e.radius + 4, 0);
      ctx.lineTo(-e.radius, e.radius * 0.8);
      ctx.lineTo(-e.radius * 0.4, 0);
      ctx.lineTo(-e.radius, -e.radius * 0.8);
      ctx.closePath();
      ctx.fill();
    } else if (e.kind === 'spinner') {
      ctx.rotate(e.spin);
      ctx.fillRect(-e.radius, -4, e.radius * 2, 8);
      ctx.fillRect(-4, -e.radius, 8, e.radius * 2);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.45, 0, TAU);
      ctx.fillStyle = '#1a1030';
      ctx.fill();
    } else if (e.kind === 'shooter') {
      poly(ctx, 0, 0, e.radius, 4, Math.PI / 4 + Math.sin(state.time * 2) * 0.2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, TAU);
      ctx.fill();
    } else if (e.kind === 'shard') {
      ctx.rotate(e.spin);
      poly(ctx, 0, 0, e.radius, 3, 0);
      ctx.fill();
    } else if (e.kind === 'bulwark') {
      ctx.rotate(e.spin * 0.4);
      poly(ctx, 0, 0, e.radius, 8, 0);
      ctx.fill();
      ctx.fillStyle = '#1a1206';
      poly(ctx, 0, 0, e.radius * 0.55, 8, Math.PI / 8);
      ctx.fill();
      ctx.fillStyle = PALETTE.bulwark;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    // Health bar over anything tougher than one hit.
    if (e.maxHp > 1 && e.hp < e.maxHp) {
      const w = e.radius * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(e.x - w / 2, e.y - e.radius - 12, w, 5);
      ctx.fillStyle = '#ffd60a';
      ctx.fillRect(e.x - w / 2, e.y - e.radius - 12, w * (e.hp / e.maxHp), 5);
    }
  }
}

function drawBulletsOrbs(ctx, state) {
  ctx.fillStyle = PALETTE.bullet;
  for (const b of state.bullets) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, TAU);
    ctx.fill();
  }
  for (const o of state.orbs) {
    ctx.fillStyle = PALETTE.orb;
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.radius, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,93,143,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.radius + 4, 0, TAU);
    ctx.stroke();
  }
}

function drawEmbersPowerups(ctx, state) {
  for (const em of state.embers) {
    const blink = em.life < 2 ? (Math.floor(state.time * 8) % 2 === 0 ? 0.35 : 1) : 1;
    ctx.globalAlpha = blink;
    ctx.fillStyle = PALETTE.ember;
    poly(ctx, em.x, em.y, em.radius, 6, state.time * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(em.x, em.y, 3, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  for (const p of state.powerups) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.sin(p.spin) * 0.2);
    const label = { shield: 'S', rapid: 'R', spread: 'W', repair: '+' }[p.kind];
    ctx.fillStyle = '#4fe3c1';
    rr(ctx, -14, -14, 28, 28, 7);
    ctx.fill();
    ctx.fillStyle = '#071018';
    ctx.font = `700 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 1);
    ctx.restore();
  }
}

function drawParticlesFloaters(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  ctx.font = `700 16px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function heart(ctx, x, y, size, filled, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(8, 14);
  ctx.bezierCurveTo(0, 8, -4, 3, 0, 0);
  ctx.bezierCurveTo(3, -3, 6, -1, 8, 2);
  ctx.bezierCurveTo(10, -1, 13, -3, 16, 0);
  ctx.bezierCurveTo(20, 3, 16, 8, 8, 14);
  ctx.closePath();
  if (filled) { ctx.fillStyle = color; ctx.fill(); }
  else { ctx.strokeStyle = color; ctx.lineWidth = 1.6; ctx.stroke(); }
  ctx.restore();
}

function drawHud(ctx, state) {
  // Score, dead centre at the top.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText(String(state.score).padStart(6, '0'), FIELD.centerX, 12);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 12px ${FONT}`;
  ctx.fillText('SCORE', FIELD.centerX, 50);
  // Combo meter under the score.
  if (state.comboMult > 1) {
    ctx.fillStyle = '#ffb703';
    ctx.font = `800 18px ${FONT}`;
    ctx.fillText(`COMBO x${state.comboMult}`, FIELD.centerX, 68);
    ctx.fillStyle = 'rgba(255,183,3,0.35)';
    ctx.fillRect(FIELD.centerX - 50, 92, 100, 5);
    ctx.fillStyle = '#ffb703';
    ctx.fillRect(FIELD.centerX - 50, 92, 100 * (state.comboTimer / 2.5), 5);
  }
  // Lives (hull) top-left, core integrity beneath them.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 12px ${FONT}`;
  ctx.fillText('HULL', 20, 14);
  for (let i = 0; i < SHIP.lives; i += 1) {
    heart(ctx, 26 + i * 26, 40, 17, i < state.lives, '#ff5964');
  }
  ctx.fillText('CORE', 20, 64);
  for (let i = 0; i < 5; i += 1) {
    const on = i < state.core;
    ctx.fillStyle = on ? PALETTE.core : 'rgba(255,209,102,0.22)';
    poly(ctx, 28 + i * 24, 88, 8, 6, 0);
    ctx.fill();
  }
  // Wave number top-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 26px ${FONT}`;
  ctx.fillText(`WAVE ${Math.max(1, state.wave)}`, FIELD.width - 20, 14);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 12px ${FONT}`;
  ctx.fillText(state.screen === SCREEN_PLAY ? `${state.enemies.length + state.spawnQueue.length} HOSTILES LEFT` : 'DEFEND THE CORE', FIELD.width - 20, 46);
  // Active powerup timers, bottom-left.
  const timers = [];
  if (state.ship.shield) timers.push('SHIELD');
  if (state.ship.rapidIn > 0) timers.push(`RAPID ${Math.ceil(state.ship.rapidIn)}s`);
  if (state.ship.spreadIn > 0) timers.push(`SPREAD ${Math.ceil(state.ship.spreadIn)}s`);
  if (timers.length > 0) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#4fe3c1';
    ctx.font = `700 14px ${FONT}`;
    ctx.fillText(timers.join('   '), 20, FIELD.height - 28);
  }
  // Wave banner, centre screen.
  if (state.banner !== null) {
    const a = Math.min(1, state.banner.t);
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 52px ${FONT}`;
    ctx.fillText(state.banner.text, FIELD.centerX, 250);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText(state.banner.sub, FIELD.centerX, 312);
    ctx.globalAlpha = 1;
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,14,28,0.88)';
  rr(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(4,6,14,0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  panel(ctx, 270, 150, 740, 420);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#ffb703';
  ctx.font = `800 64px ${FONT}`;
  ctx.fillText('EMBERCORE', FIELD.centerX, 178);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 19px ${FONT}`;
  ctx.fillText('Hostiles are falling on the core — you are the only ship in their way.', FIELD.centerX, 256);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `400 17px ${FONT}`;
  ctx.fillText('WASD / arrows — fly      Mouse — aim      Click / Space — fire', FIELD.centerX, 300);
  ctx.fillText('Touch — drag to fly, auto-fire      P — pause      M — mute', FIELD.centerX, 328);
  ctx.fillText('Catch embers for points. Chain kills to raise the combo.', FIELD.centerX, 356);
  ctx.fillText('If the core falls, or your hull gives out, the run ends.', FIELD.centerX, 384);
  ctx.fillStyle = '#4fe3c1';
  ctx.font = `800 22px ${FONT}`;
  const blink = 0.6 + 0.4 * Math.sin(state.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', FIELD.centerX, 440);
  ctx.globalAlpha = 1;
  if (state.best > 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText(`BEST ${state.best}`, FIELD.centerX, 500);
  }
}

function drawPaused(ctx, state) {
  ctx.fillStyle = 'rgba(4,6,14,0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  panel(ctx, 440, 280, 400, 160);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 40px ${FONT}`;
  ctx.fillText('PAUSED', FIELD.centerX, 310);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `400 17px ${FONT}`;
  ctx.fillText('Press P to keep flying', FIELD.centerX, 372);
}

function drawOver(ctx, state) {
  ctx.fillStyle = 'rgba(4,6,14,0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  panel(ctx, 340, 150, 600, 420);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#ff5964';
  ctx.font = `800 52px ${FONT}`;
  ctx.fillText('GAME OVER', FIELD.centerX, 178);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 19px ${FONT}`;
  ctx.fillText(state.core <= 0 ? 'The core went dark.' : 'Your hull gave out.', FIELD.centerX, 248);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 15px ${FONT}`;
  ctx.fillText('FINAL SCORE', FIELD.centerX, 300);
  ctx.fillStyle = '#ffb703';
  ctx.font = `800 56px ${FONT}`;
  ctx.fillText(String(state.score), FIELD.centerX, 326);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 18px ${FONT}`;
  ctx.fillText(`Reached wave ${state.wave}   ·   Best ${state.best}`, FIELD.centerX, 398);
  ctx.fillStyle = '#4fe3c1';
  ctx.font = `800 20px ${FONT}`;
  const blink = 0.6 + 0.4 * Math.sin(state.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('PRESS R TO FLY AGAIN', FIELD.centerX, 452);
  ctx.globalAlpha = 1;
}

/** Draw one frame of `state` onto `ctx`, in the 1280x720 logical space. */
export function render(ctx, state) {
  ctx.save();
  if (state.shake > 0) {
    // Deterministic shake from the world's own clock, so a staged frame is exact.
    const sx = Math.sin(state.time * 91.7) * state.shake * 0.5;
    const sy = Math.cos(state.time * 113.3) * state.shake * 0.5;
    ctx.translate(sx, sy);
  }
  drawBackground(ctx, state);
  drawCore(ctx, state);
  drawEmbersPowerups(ctx, state);
  drawEnemies(ctx, state);
  drawBulletsOrbs(ctx, state);
  drawShip(ctx, state);
  drawParticlesFloaters(ctx, state);
  ctx.restore();
  drawHud(ctx, state);
  if (state.screen === SCREEN_TITLE) drawTitle(ctx, state);
  if (state.screen === SCREEN_PAUSED) drawPaused(ctx, state);
  if (state.screen === SCREEN_OVER) drawOver(ctx, state);
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255,89,100,${Math.min(0.35, state.flash)})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }
}
