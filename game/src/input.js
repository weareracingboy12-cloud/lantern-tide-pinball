// Keyboard and pointer input. Flippers are held keys, the plunger is a
// hold-and-release, and one-shot presses (start, pause, nudge, mute) are
// queued as bit flags and taken once by the loop, so a press between two
// frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const LEFT_FLIPPER = new Set(['KeyZ', 'ArrowLeft', 'ShiftLeft']);
const RIGHT_FLIPPER = new Set(['Slash', 'ArrowRight', 'ShiftRight']);
const PLUNGER = new Set(['Space', 'ArrowDown']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const NUDGE_LEFT = new Set(['KeyA']);
const NUDGE_RIGHT = new Set(['KeyD']);
const NUDGE_UP = new Set(['KeyW', 'ArrowUp']);

export function createInput(target) {
  let left = false;
  let right = false;
  let plunger = false;
  let actions = 0;
  let nudge = null;

  function queueNudge(x, y) {
    nudge = { x, y };
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT_FLIPPER.has(event.code)) left = true;
    else if (RIGHT_FLIPPER.has(event.code)) right = true;
    else if (PLUNGER.has(event.code)) {
      plunger = true;
      // Space also starts the game from the title and game-over screens.
      if (!event.repeat) actions |= ACTION_CONFIRM;
    }
    else if (CONFIRM.has(event.code) || PLUNGER.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (NUDGE_LEFT.has(event.code)) {
      if (!event.repeat) queueNudge(-1, 0);
    } else if (NUDGE_RIGHT.has(event.code)) {
      if (!event.repeat) queueNudge(1, 0);
    } else if (NUDGE_UP.has(event.code)) {
      if (!event.repeat) queueNudge(0, -1);
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT_FLIPPER.has(event.code)) left = false;
    else if (RIGHT_FLIPPER.has(event.code)) right = false;
    else if (PLUNGER.has(event.code)) plunger = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    plunger = false;
  });

  // Pointer: the left half of the canvas flips left, the right half flips
  // right, and a press on the plunger lane charges the plunger.
  let pointerSide = null;
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    if (x > 0.86 && y > 0.5) {
      plunger = true;
      pointerSide = 'plunger';
    } else if (x < 0.5) {
      left = true;
      pointerSide = 'left';
    } else {
      right = true;
      pointerSide = 'right';
    }
    actions |= ACTION_CONFIRM;
  });
  function pointerUp() {
    if (pointerSide === 'left') left = false;
    else if (pointerSide === 'right') right = false;
    else if (pointerSide === 'plunger') plunger = false;
    pointerSide = null;
  }
  target.addEventListener('pointerup', pointerUp);
  target.addEventListener('pointercancel', pointerUp);
  target.addEventListener('pointerleave', pointerUp);

  return {
    /** Held controls, read every frame. */
    controls() {
      return { left, right, plunger, nudge: null };
    },
    /** The one-shot nudge since the last call, if any. */
    takeNudge() {
      const taken = nudge;
      nudge = null;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
