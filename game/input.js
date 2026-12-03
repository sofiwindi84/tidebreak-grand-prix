// Keyboard and mouse state. The mouse steers toward the pointer and the
// held button throttles, so the game plays with one hand as well as two.
export function makeInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false, active: false };
  const rectOf = () => canvas.getBoundingClientRect();
  window.addEventListener('keydown', (ev) => {
    keys.add(ev.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(ev.code)) ev.preventDefault();
  });
  window.addEventListener('keyup', (ev) => keys.delete(ev.code));
  canvas.addEventListener('mousemove', (ev) => {
    const r = rectOf();
    mouse.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
    mouse.y = ((ev.clientY - r.top) / r.height) * 2 - 1;
    mouse.active = true;
  });
  canvas.addEventListener('mousedown', (ev) => { mouse.down = true; ev.preventDefault(); });
  window.addEventListener('mouseup', () => { mouse.down = false; });
  return { keys, mouse };
}

export function readControl(input) {
  const k = input.keys;
  const left = k.has('ArrowLeft') || k.has('KeyA');
  const right = k.has('ArrowRight') || k.has('KeyD');
  let steer = (right ? 1 : 0) - (left ? 1 : 0);
  let throttle = (k.has('ArrowUp') || k.has('KeyW')) ? 1 : 0;
  if (steer === 0 && input.mouse.active) {
    steer = Math.max(-1, Math.min(1, input.mouse.x * 1.6));
    if (Math.abs(input.mouse.x) < 0.08) steer = 0;
  }
  if (input.mouse.down) throttle = 1;
  const brake = (k.has('ArrowDown') || k.has('KeyS')) ? 1 : 0;
  return {
    steer,
    throttle,
    brake,
    drift: k.has('Space'),
    boost: k.has('KeyB'),
    restart: k.has('KeyR'),
    mute: k.has('KeyM'),
  };
}

export function consumeKey(input, code) {
  if (input.keys.has(code)) {
    input.keys.delete(code);
    return true;
  }
  return false;
}
