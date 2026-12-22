// Keyboard (arrows and WASD), mouse clicks and on-screen touch buttons.
// Buttons are canvas regions registered by the HUD each frame.
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const touch = { left: false, right: false, gas: false, brake: false };
  let buttons = [];
  let pointer = { x: 0, y: 0, down: false };

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  canvas.addEventListener('pointerdown', (e) => {
    const p = toCanvas(e);
    pointer = { ...p, down: true };
    for (const b of buttons) {
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        if (b.hold) touch[b.hold] = true;
        else pressed.add('button:' + b.id);
        b.pressedVisual = 0.18;
        return;
      }
    }
    pressed.add('canvas-click');
  });
  const release = () => {
    pointer.down = false;
    touch.left = touch.right = touch.gas = touch.brake = false;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointermove', (e) => { pointer = { ...toCanvas(e), down: pointer.down }; });

  return {
    setButtons(list) { buttons = list; },
    getButtons() { return buttons; },
    pointer() { return pointer; },
    wasPressed(key) { return pressed.has(key); },
    clearPressed() { pressed.clear(); },
    drivingControls() {
      const left = keys.has('arrowleft') || keys.has('a') || touch.left;
      const right = keys.has('arrowright') || keys.has('d') || touch.right;
      return {
        gas: keys.has('arrowup') || keys.has('w') || touch.gas,
        brake: keys.has('arrowdown') || keys.has('s') || touch.brake,
        steer: (right ? 1 : 0) - (left ? 1 : 0),
        drift: keys.has('shift') || keys.has(' '),
      };
    },
    itemPressed() {
      return pressed.has('e') || pressed.has('enter') || pressed.has('button:item') || pressed.has('canvas-click');
    },
  };
}
