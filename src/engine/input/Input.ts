import type { TouchPoint, JoystickEvent } from './types.js';

export class Input {
  private keys = new Set<string>();
  private keysJustPressed = new Set<string>();
  private keysJustReleased = new Set<string>();

  private touches = new Map<number, TouchPoint>();
  private joystickOrigin: { x: number; y: number } | null = null;
  private joystickDeadzone = 10;
  private joystickRadius = 100;
  private joystickTouchId: number | null = null;

  simulateKeyDown(key: string): void {
    if (!this.keys.has(key)) {
      this.keysJustPressed.add(key);
    }
    this.keys.add(key);
  }

  simulateKeyUp(key: string): void {
    this.keys.delete(key);
    this.keysJustReleased.add(key);
  }

  endFrame(): void {
    this.keysJustPressed.clear();
    this.keysJustReleased.clear();
  }

  isKeyDown(key: string): boolean {
    return this.keys.has(key);
  }

  isKeyJustPressed(key: string): boolean {
    return this.keysJustPressed.has(key);
  }

  isKeyJustReleased(key: string): boolean {
    return this.keysJustReleased.has(key);
  }

  getAxisX(): number {
    let x = 0;
    if (this.keys.has('d') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('a') || this.keys.has('ArrowLeft')) x -= 1;
    return x;
  }

  getAxisY(): number {
    let y = 0;
    if (this.keys.has('w') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('s') || this.keys.has('ArrowDown')) y -= 1;
    return y;
  }

  getDirection(): { x: number; y: number } {
    return { x: this.getAxisX(), y: this.getAxisY() };
  }

  // --- Touch ---

  simulateTouchStart(id: number, x: number, y: number): void {
    this.touches.set(id, { id, x, y, prevX: x, prevY: y });
    if (this.joystickTouchId === null) {
      this.joystickTouchId = id;
      this.joystickOrigin = { x, y };
    }
  }

  simulateTouchMove(id: number, x: number, y: number): void {
    const existing = this.touches.get(id);
    if (existing) {
      existing.prevX = existing.x;
      existing.prevY = existing.y;
      existing.x = x;
      existing.y = y;
    }
  }

  simulateTouchEnd(id: number): void {
    this.touches.delete(id);
    if (this.joystickTouchId === id) {
      this.joystickTouchId = null;
      this.joystickOrigin = null;
    }
  }

  getTouchCount(): number {
    return this.touches.size;
  }

  getTouches(): TouchPoint[] {
    return Array.from(this.touches.values());
  }

  getJoystick(): JoystickEvent {
    if (this.joystickTouchId === null || this.joystickOrigin === null) {
      return { x: 0, y: 0, magnitude: 0, isActive: false };
    }
    const touch = this.touches.get(this.joystickTouchId);
    if (!touch) {
      return { x: 0, y: 0, magnitude: 0, isActive: false };
    }

    const dx = touch.x - this.joystickOrigin.x;
    // Y inverted: screen Y goes down, joystick Y goes up
    const dy = -(touch.y - this.joystickOrigin.y);
    const rawMag = Math.sqrt(dx * dx + dy * dy);

    if (rawMag < this.joystickDeadzone) {
      return { x: 0, y: 0, magnitude: 0, isActive: true };
    }

    const clampedMag = Math.min(rawMag, this.joystickRadius);
    const normalized = clampedMag / this.joystickRadius;
    const angle = Math.atan2(dy, dx);

    return {
      x: Math.cos(angle) * normalized,
      y: Math.sin(angle) * normalized,
      magnitude: normalized,
      isActive: true,
    };
  }

  setJoystickDeadzone(size: number): void {
    this.joystickDeadzone = size;
  }

  setJoystickRadius(radius: number): void {
    this.joystickRadius = radius;
  }
}
