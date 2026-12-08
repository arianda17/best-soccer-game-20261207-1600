// Keyboard and pointer input for Derby Senja.

export const ACTION_PASS = 1;
export const ACTION_SHOOT_START = 2;
export const ACTION_SHOOT_RELEASE = 4;
export const ACTION_PAUSE = 8;
export const ACTION_RESTART = 16;
export const ACTION_MUTE = 32;
export const ACTION_SWITCH = 64;

export function createInput(target) {
  let left = false, right = false, up = false, down = false;
  let sprint = false;
  let actions = 0;
  let shootHeld = false;
  let shootStart = 0;
  let clickX = null, clickY = null;

  const keyDown = (event) => {
    const code = event.code;
    if (code === 'KeyA' || code === 'ArrowLeft') left = true;
    else if (code === 'KeyD' || code === 'ArrowRight') right = true;
    else if (code === 'KeyW' || code === 'ArrowUp') up = true;
    else if (code === 'KeyS' || code === 'ArrowDown') down = true;
    else if (code === 'ShiftLeft' || code === 'ShiftRight') sprint = true;
    else if (code === 'KeyX') { if (!event.repeat) actions |= ACTION_PASS; }
    else if (code === 'Space') {
      if (!event.repeat) { actions |= ACTION_SHOOT_START; shootStart = performance.now(); }
      event.preventDefault();
      return;
    }
    else if (code === 'Tab') { if (!event.repeat) actions |= ACTION_SWITCH; event.preventDefault(); return; }
    else if (code === 'Escape' || code === 'KeyP') { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (code === 'KeyR') { if (!event.repeat) actions |= ACTION_RESTART; }
    else if (code === 'KeyM') { if (!event.repeat) actions |= ACTION_MUTE; }
    else return;
    event.preventDefault();
  };

  const keyUp = (event) => {
    const code = event.code;
    if (code === 'KeyA' || code === 'ArrowLeft') left = false;
    else if (code === 'KeyD' || code === 'ArrowRight') right = false;
    else if (code === 'KeyW' || code === 'ArrowUp') up = false;
    else if (code === 'KeyS' || code === 'ArrowDown') down = false;
    else if (code === 'ShiftLeft' || code === 'ShiftRight') sprint = false;
    else if (code === 'Space') {
      actions |= ACTION_SHOOT_RELEASE;
      shootHeld = false;
    }
  };

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  window.addEventListener('blur', () => { left = right = up = down = false; sprint = false; });

  target.addEventListener('pointerdown', (e) => {
    const rect = target.getBoundingClientRect();
    const scaleX = FIELD.width / rect.width;
    const scaleY = FIELD.height / rect.height;
    clickX = (e.clientX - rect.left) * scaleX;
    clickY = (e.clientY - rect.top) * scaleY;
  });

  return {
    direction() { return { left, right, up, down, sprint }; },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    click() {
      const c = { x: clickX, y: clickY };
      clickX = clickY = null;
      return c;
    },
    isShootHeld() { return shootHeld; },
    shootStart() { return shootStart; },
  };
}