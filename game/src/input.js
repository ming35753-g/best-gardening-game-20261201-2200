// Mouse and keyboard input. The garden is played with the mouse: click a bed to use
// the tool in hand. Keys are shortcuts for the tools and the day button, so a keyboard
// player never has to reach for the toolbar.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_END_DAY = 8;

export function createInput(canvas) {
  let actions = 0;
  let mouseX = -1;
  let mouseY = -1;
  let mouseDown = false;
  // Every press is queued, so two quick clicks never collapse into one: the
  // loop takes one click per frame and works through the queue.
  let clickQueue = [];
  let toolKey = null;
  let seedKey = -1;

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event);
    mouseX = p.x;
    mouseY = p.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    mouseX = p.x;
    mouseY = p.y;
    mouseDown = true;
    clickQueue.push({ x: p.x, y: p.y });
  });
  canvas.addEventListener('pointerup', () => { mouseDown = false; });
  canvas.addEventListener('pointerleave', () => { mouseX = -1; mouseY = -1; mouseDown = false; });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const k = event.key.toLowerCase();
    if (k === ' ' || k === 'enter') { actions |= ACTION_CONFIRM; event.preventDefault(); }
    else if (k === 'p' || k === 'escape') actions |= ACTION_PAUSE;
    else if (k === 'm') actions |= ACTION_MUTE;
    else if (k === 'e') actions |= ACTION_END_DAY;
    else if (k === 'w') toolKey = 'water';
    else if (k === 'h') toolKey = 'harvest';
    else if (k === 'x') toolKey = 'shovel';
    else if (k === 's') toolKey = 'spray';
    else if (k >= '1' && k <= '6') seedKey = Number(k) - 1;
  });

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeToolKey() {
      const taken = toolKey;
      toolKey = null;
      return taken;
    },
    takeSeedKey() {
      const taken = seedKey;
      seedKey = -1;
      return taken;
    },
    takeClick() {
      if (clickQueue.length === 0) return null;
      return clickQueue.shift();
    },
    mouse() { return { x: mouseX, y: mouseY, down: mouseDown }; },
  };
}
