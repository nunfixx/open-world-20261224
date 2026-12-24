// Keyboard input for Embervale.

export function createInput() {
  const keys = new Set();
  const pressed = new Set();
  const map = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
    KeyE: 'interact', KeyM: 'map', KeyP: 'pause', Escape: 'escape',
    Enter: 'enter', KeyR: 'restart', Digit0: 'mute', Tab: 'map',
  };
  addEventListener('keydown', (e) => {
    const k = map[e.code];
    if (!k) return;
    e.preventDefault();
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
  });
  addEventListener('keyup', (e) => {
    const k = map[e.code];
    if (k) keys.delete(k);
  });
  return {
    axis() {
      return {
        x: (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0),
        y: (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0),
        sprint: keys.has('sprint'),
      };
    },
    take(name) { const v = pressed.has(name); pressed.delete(name); return v; },
    clearPressed() { pressed.clear(); },
  };
}
