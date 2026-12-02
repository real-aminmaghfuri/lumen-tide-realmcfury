// Keyboard and mouse input, read once per frame. Movement is a direction
// vector; the mouse steers the lantern toward the pointer while it moves.
// Actions are edge-triggered bits the loop consumes with takeActions().

export const ACTION_CONFIRM = 1;
export const ACTION_DASH = 2;
export const ACTION_PAUSE = 4;
export const ACTION_MUTE = 8;

const KEYMAP = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
};

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouse = { x: 0, y: 0, active: false, down: false };
  let lastMouseMove = 0;

  function toGame(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) actions |= ACTION_CONFIRM | ACTION_DASH;
    } else if (e.code === 'Enter') {
      if (!e.repeat) actions |= ACTION_CONFIRM;
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      if (!e.repeat) actions |= ACTION_PAUSE;
    } else if (e.code === 'KeyM') {
      if (!e.repeat) actions |= ACTION_MUTE;
    } else if (e.code === 'KeyR') {
      if (!e.repeat) actions |= ACTION_CONFIRM;
    }
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (e) => {
    const p = toGame(e);
    mouse = { x: p.x, y: p.y, active: true, down: mouse.down };
    lastMouseMove = performance.now();
  });
  canvas.addEventListener('pointerdown', (e) => {
    const p = toGame(e);
    mouse = { x: p.x, y: p.y, active: true, down: true };
    actions |= ACTION_CONFIRM | ACTION_DASH;
  });
  canvas.addEventListener('pointerup', () => {
    mouse = { x: mouse.x, y: mouse.y, active: mouse.active, down: false };
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    /** Normalised keyboard direction, or null when no movement key is held. */
    direction() {
      let x = 0;
      let y = 0;
      for (const code of keys) {
        const d = KEYMAP[code];
        if (d) {
          x += d[0];
          y += d[1];
        }
      }
      if (x === 0 && y === 0) return null;
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    /** Where the pointer is, when it moved in the last 2.5 seconds. */
    pointer() {
      if (!mouse.active) return null;
      if (performance.now() - lastMouseMove > 2500) return null;
      return { x: mouse.x, y: mouse.y };
    },
    pointerDown() {
      return mouse.down;
    },
    takeActions() {
      const out = actions;
      actions = 0;
      return out;
    },
  };
}
