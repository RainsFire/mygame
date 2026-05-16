export class Transform {
  x = 0;
  y = 0;
  z = 0;
  rotationX = 0;
  rotationY = 0;
  rotationZ = 0;
  scaleX = 1;
  scaleY = 1;
  scaleZ = 1;

  setPosition(x: number, y: number, z: number): this {
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }

  setRotation(rx: number, ry: number, rz: number): this {
    this.rotationX = rx;
    this.rotationY = ry;
    this.rotationZ = rz;
    return this;
  }

  setScale(sx: number, sy?: number, sz?: number): this {
    this.scaleX = sx;
    this.scaleY = sy ?? sx;
    this.scaleZ = sz ?? sy ?? sx;
    return this;
  }

  translate(dx: number, dy: number, dz: number): this {
    this.x += dx;
    this.y += dy;
    this.z += dz;
    return this;
  }

  lookAt(x: number, y: number, z: number): void {
    const dx = x - this.x;
    const dz = z - this.z;
    this.rotationY = Math.atan2(dx, dz);
    const dy = y - this.y;
    const horizontalDist = Math.sqrt(dx * dx + dz * dz);
    this.rotationX = -Math.atan2(dy, horizontalDist);
  }

  getPosition(): [number, number, number] {
    return [this.x, this.y, this.z];
  }

  getRotation(): [number, number, number] {
    return [this.rotationX, this.rotationY, this.rotationZ];
  }

  getScale(): [number, number, number] {
    return [this.scaleX, this.scaleY, this.scaleZ];
  }

  copyFrom(other: Transform): this {
    this.x = other.x;
    this.y = other.y;
    this.z = other.z;
    this.rotationX = other.rotationX;
    this.rotationY = other.rotationY;
    this.rotationZ = other.rotationZ;
    this.scaleX = other.scaleX;
    this.scaleY = other.scaleY;
    this.scaleZ = other.scaleZ;
    return this;
  }
}