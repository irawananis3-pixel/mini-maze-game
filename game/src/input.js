// Keyboard + mouse input. Tracks held keys, one-shot key presses and
// pointer position/clicks in canvas coordinates.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keysDown = new Set();
    this.pressed = new Set();
    this.pointer = { x: -1, y: -1, inside: false };
    this.clicks = [];
    this.anyInteraction = false;

    window.addEventListener("keydown", (event) => {
      const key = event.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(key);
      this.keysDown.add(key);
      this.anyInteraction = true;
    });
    window.addEventListener("keyup", (event) => {
      this.keysDown.delete(event.key.toLowerCase());
    });
    window.addEventListener("blur", () => this.keysDown.clear());

    canvas.addEventListener("pointermove", (event) => {
      const pos = this.toCanvas(event);
      this.pointer.x = pos.x;
      this.pointer.y = pos.y;
      this.pointer.inside = true;
    });
    canvas.addEventListener("pointerleave", () => {
      this.pointer.inside = false;
    });
    canvas.addEventListener("pointerdown", (event) => {
      const pos = this.toCanvas(event);
      this.pointer.x = pos.x;
      this.pointer.y = pos.y;
      this.clicks.push(pos);
      this.anyInteraction = true;
    });
  }

  toCanvas(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * this.canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * this.canvas.height,
    };
  }

  // Movement direction from WASD / arrow keys, normalised.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.keysDown.has("a") || this.keysDown.has("arrowleft")) x -= 1;
    if (this.keysDown.has("d") || this.keysDown.has("arrowright")) x += 1;
    if (this.keysDown.has("w") || this.keysDown.has("arrowup")) y -= 1;
    if (this.keysDown.has("s") || this.keysDown.has("arrowdown")) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = Math.SQRT1_2;
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  get sprinting() {
    return this.keysDown.has("shift");
  }

  wasPressed(...keys) {
    return keys.some((key) => this.pressed.has(key));
  }

  // Call once per frame after the game has read input.
  endFrame() {
    this.pressed.clear();
    this.clicks.length = 0;
  }
}
