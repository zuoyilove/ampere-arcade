// Keyboard and mouse, read as one input state. WASD or the arrow keys steer
// the ship, Space or a mouse click flips its polarity, P pauses, M mutes,
// R restarts from the game-over screen, Enter or a click starts the game.
// Moving the mouse also steers: the ship chases the cursor for a couple of
// seconds after the mouse last moved.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, activeUntil: 0, clicked: false };
    this.pressed = new Set(); // keys pressed since the last poll, edge-triggered
    this._now = 0;

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(event.key);
      this.keys.add(event.key);
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.key));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('pointermove', (event) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      this.mouse.x = (event.clientX - rect.left) * scaleX;
      this.mouse.y = (event.clientY - rect.top) * scaleY;
      this.mouse.activeUntil = this._now + 2.0;
    });
    canvas.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.mouse.clicked = true;
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      this.mouse.x = (event.clientX - rect.left) * scaleX;
      this.mouse.y = (event.clientY - rect.top) * scaleY;
      this.mouse.activeUntil = this._now + 2.0;
    });
  }

  /** Advance the input clock; call once per frame with the game's time. */
  tick(now) {
    this._now = now;
  }

  /** -1, 0 or 1 on each axis, from WASD or the arrow keys. */
  steer() {
    const left = this.keys.has('a') || this.keys.has('A') || this.keys.has('ArrowLeft');
    const right = this.keys.has('d') || this.keys.has('D') || this.keys.has('ArrowRight');
    const up = this.keys.has('w') || this.keys.has('W') || this.keys.has('ArrowUp');
    const down = this.keys.has('s') || this.keys.has('S') || this.keys.has('ArrowDown');
    return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
  }

  /** True once for each press of Space or each mouse click, then consumed. */
  flipRequested() {
    const flip = this.pressed.has(' ') || this.mouse.clicked;
    this.pressed.delete(' ');
    this.mouse.clicked = false;
    return flip;
  }

  /** True once for each press of `key`, then consumed. */
  keyPressed(key) {
    if (!this.pressed.has(key)) return false;
    this.pressed.delete(key);
    return true;
  }

  /** True while the mouse steered recently; the ship chases `mouse`. */
  mouseSteering() {
    return this._now < this.mouse.activeUntil;
  }
}
