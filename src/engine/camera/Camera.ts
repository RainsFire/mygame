export class Camera {
  x = 0;
  y = 5;
  z = 10;
  targetX = 0;
  targetY = 0;
  targetZ = 0;
  fov = 60;
  near = 0.1;
  far = 1000;
  zoom = 1;
  width: number;
  height: number;

  shakeIntensity = 0;
  shakeDuration = 0;
  shakeTime = 0;
  shakeOffsetX = 0;
  shakeOffsetY = 0;

  private followTarget: { x: number; y: number; z: number } | null = null;
  private smoothness = 0.1;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
  }

  setPosition(x: number, y: number, z: number): this {
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }

  setTarget(x: number, y: number, z: number): this {
    this.targetX = x;
    this.targetY = y;
    this.targetZ = z;
    return this;
  }

  follow(target: { x: number; y: number; z: number }): void {
    this.followTarget = target;
  }

  stopFollow(): void {
    this.followTarget = null;
  }

  shake(intensity: number, duration: number): void {
    this.shakeIntensity = intensity;
    this.shakeDuration = duration;
    this.shakeTime = 0;
  }

  setZoom(zoom: number): void {
    this.zoom = Math.max(0.1, zoom);
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
  }

  lookAt(x: number, y: number, z: number): void {
    this.targetX = x;
    this.targetY = y;
    this.targetZ = z;
  }

  update(dt: number): void {
    if (this.followTarget) {
      this.targetX = this.followTarget.x;
      this.targetY = this.followTarget.y;
      this.targetZ = this.followTarget.z;
    }

    // 平滑跟随
    const factor = 1 - Math.pow(1 - this.smoothness, dt * 60);
    this.x += (this.targetX - this.x) * factor;
    this.y += (this.targetY - this.y) * factor;
    this.z += (this.targetZ - this.z) * factor;

    // 抖动衰减
    if (this.shakeDuration > 0 && this.shakeTime < this.shakeDuration) {
      this.shakeTime += dt;
      if (this.shakeTime >= this.shakeDuration) {
        this.shakeOffsetX = 0;
        this.shakeOffsetY = 0;
      } else {
        const progress = this.shakeTime / this.shakeDuration;
        const decay = 1 - progress;
        this.shakeOffsetX = (Math.random() * 2 - 1) * this.shakeIntensity * decay;
        this.shakeOffsetY = (Math.random() * 2 - 1) * this.shakeIntensity * decay;
      }
    } else {
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
    }
  }
}