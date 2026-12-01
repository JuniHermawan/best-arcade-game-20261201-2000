// Keyboard, mouse and touch input, all reduced to one frame of intent:
// which way the ship should move, where it should aim, and whether it fires.
// Coordinates are converted into the game's 1280x720 logical space, so the rules
// never depend on the window size.
import { FIELD } from './config.js';

const KEYS = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: FIELD.centerX, y: FIELD.centerY - 160, down: false, seen: false };
  const touch = { active: false, x: FIELD.centerX, y: FIELD.centerY - 160 };

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * FIELD.width,
      y: ((clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  function onKeyDown(event) {
    if (KEYS[event.code] !== undefined || event.code === 'Space') event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    held.add(event.code);
  }
  function onKeyUp(event) {
    held.delete(event.code);
  }
  function onMouseMove(event) {
    const p = toLogical(event.clientX, event.clientY);
    mouse.x = p.x; mouse.y = p.y; mouse.seen = true;
  }
  function onMouseDown(event) {
    const p = toLogical(event.clientX, event.clientY);
    mouse.x = p.x; mouse.y = p.y; mouse.seen = true; mouse.down = true;
  }
  function onMouseUp() { mouse.down = false; }
  function onTouchStart(event) {
    event.preventDefault();
    const t = event.changedTouches[0];
    const p = toLogical(t.clientX, t.clientY);
    touch.active = true; touch.x = p.x; touch.y = p.y;
  }
  function onTouchMove(event) {
    event.preventDefault();
    const t = event.changedTouches[0];
    const p = toLogical(t.clientX, t.clientY);
    touch.x = p.x; touch.y = p.y;
  }
  function onTouchEnd(event) {
    event.preventDefault();
    if (event.touches.length === 0) touch.active = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('touchstart', onTouchStart, { passive: false });
  canvas.addEventListener('touchmove', onTouchMove, { passive: false });
  canvas.addEventListener('touchend', onTouchEnd, { passive: false });
  canvas.addEventListener('touchcancel', onTouchEnd, { passive: false });

  return {
    /** True while the named code (e.g. 'Enter', 'KeyR', 'KeyP', 'KeyM') is held. */
    held(code) { return held.has(code); },
    /** True only on the frame the named code was pressed; call once per frame. */
    consumePressed(code) {
      if (pressed.has(code)) { pressed.delete(code); return true; }
      return false;
    },
    /** Drain the pressed set at the end of each frame. */
    endFrame() { pressed.clear(); },
    /** The frame's movement + aim + fire intent, from keys, mouse or touch. */
    intent(ship) {
      let mx = (held.has('ArrowRight') || held.has('KeyD') ? 1 : 0)
        - (held.has('ArrowLeft') || held.has('KeyA') ? 1 : 0);
      let my = (held.has('ArrowDown') || held.has('KeyS') ? 1 : 0)
        - (held.has('ArrowUp') || held.has('KeyW') ? 1 : 0);
      let aimX = mouse.x;
      let aimY = mouse.y;
      let firing = mouse.down || held.has('Space');
      if (touch.active) {
        // Touch drags the ship toward the finger and auto-fires at the nearest threat.
        const dx = touch.x - ship.x;
        const dy = touch.y - ship.y;
        const d = Math.hypot(dx, dy);
        if (d > 12) { mx = dx / d; my = dy / d; }
        firing = true;
      }
      return { mx, my, aimX, aimY, firing, touchActive: touch.active };
    },
  };
}
