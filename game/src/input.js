// input.js — keyboard and mouse state. The game reads this, never the DOM
// events directly, so the loop and the screenshot presets share one source.
export function createInput(canvas) {
  const keys = new Set();
  const state = {
    keys,
    pointer: { x: 0, y: 0, inside: false },
    clicked: false, // left mouse button, consumed once per frame
    rightClicked: false,
    pressed: new Set(), // keys pressed since the last frame, consumed once
  };

  const keyName = (event) => {
    const k = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    return k === ' ' ? 'space' : k;
  };

  window.addEventListener('keydown', (event) => {
    const k = keyName(event);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'space'].includes(k)) {
      event.preventDefault();
    }
    if (!keys.has(k)) state.pressed.add(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (event) => keys.delete(keyName(event)));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    state.pointer.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    state.pointer.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    state.pointer.inside = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button === 0) state.clicked = true;
    if (event.button === 2) state.rightClicked = true;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  // Movement keys as a unit vector, from WASD or the arrow keys.
  state.moveVector = () => {
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('arrowleft')) x -= 1;
    if (keys.has('d') || keys.has('arrowright')) x += 1;
    if (keys.has('w') || keys.has('arrowup')) y -= 1;
    if (keys.has('s') || keys.has('arrowdown')) y += 1;
    if (x !== 0 && y !== 0) {
      const len = Math.hypot(x, y);
      x /= len;
      y /= len;
    }
    return { x, y };
  };

  state.sprinting = () => keys.has('shift');
  state.passPressed = () => state.pressed.has('x') || state.clicked;
  state.shootPressed = () => state.pressed.has('z') || state.pressed.has('space') || state.rightClicked;
  state.confirmPressed = () => state.pressed.has('enter') || state.clicked;
  state.restartPressed = () => state.pressed.has('r');

  // Call at the end of every frame: one-press actions fire once.
  state.endFrame = () => {
    state.pressed.clear();
    state.clicked = false;
    state.rightClicked = false;
  };

  return state;
}
