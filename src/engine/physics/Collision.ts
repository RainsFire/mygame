/**
 * AABB 碰撞检测
 */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function intersects(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

export function contains(outer: Rect, inner: Rect): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  );
}

export function overlap(a: Rect, b: Rect): number {
  if (!intersects(a, b)) return 0;
  const xOverlap = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
  const yOverlap = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  return xOverlap * yOverlap;
}

export class Collider {
  offsetX = 0;
  offsetY = 0;
  width: number;
  height: number;
  tag = '';

  constructor(width: number, height: number, offsetX = 0, offsetY = 0) {
    this.width = width;
    this.height = height;
    this.offsetX = offsetX;
    this.offsetY = offsetY;
  }

  getWorldRect(entityX: number, entityY: number): Rect {
    return {
      x: entityX + this.offsetX,
      y: entityY + this.offsetY,
      width: this.width,
      height: this.height,
    };
  }
}

export class CollisionSystem {
  static check(a: { x: number; y: number; collider: Collider }, b: { x: number; y: number; collider: Collider }): boolean {
    const ra = a.collider.getWorldRect(a.x, a.y);
    const rb = b.collider.getWorldRect(b.x, b.y);
    return intersects(ra, rb);
  }
}