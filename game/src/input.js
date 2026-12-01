// Sunpatch Garden — pointer and keyboard input. Clicks are queued, never
// handled inline: the main loop drains the queue once per frame, so fast
// clicks in a row are never lost, and touch works the same as the mouse.

export function createInput(canvas) {
  const queue = [];
  const pressed = new Set();
  const held = new Set();
  let mouse = { x: 0, y: 0, inside: false };

  function toGame(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * canvas.width) / r.width,
      y: ((e.clientY - r.top) * canvas.height) / r.height,
    };
  }

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    const p = toGame(e);
    mouse = { x: p.x, y: p.y, inside: true };
    queue.push({ x: p.x, y: p.y });
  });

  canvas.addEventListener("pointermove", (e) => {
    const p = toGame(e);
    mouse = { x: p.x, y: p.y, inside: true };
  });

  canvas.addEventListener("pointerleave", () => {
    mouse.inside = false;
  });

  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (!held.has(k)) pressed.add(k);
    held.add(k);
    if (k === " " || k === "arrowup" || k === "arrowdown") e.preventDefault();
  });

  window.addEventListener("keyup", (e) => {
    held.delete(e.key.toLowerCase());
  });

  return {
    // All clicks since the last frame, in order.
    drainClicks() {
      return queue.splice(0, queue.length);
    },
    // Keys pressed since the last frame (edge-triggered, no repeats).
    drainKeys() {
      const out = Array.from(pressed);
      pressed.clear();
      return out;
    },
    mouse() {
      return mouse;
    },
  };
}
