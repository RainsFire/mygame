export class Terrain {
  readonly segments: number;
  private _width: number;
  private _depth: number;
  private heights: Float32Array;

  get width() { return this._width; }
  get depth() { return this._depth; }
  get vertexCount() { return this.heights.length; }

  constructor(opts?: { width?: number; depth?: number; segments?: number }) {
    this._width = opts?.width ?? 50;
    this._depth = opts?.depth ?? 50;
    this.segments = opts?.segments ?? 16;
    this.heights = new Float32Array((this.segments + 1) * (this.segments + 1));
  }

  setHeightMap(data: Float32Array): void {
    const len = Math.min(data.length, this.heights.length);
    this.heights.set(data.subarray(0, len));
  }

  getHeightMap(): Float32Array {
    return new Float32Array(this.heights);
  }

  setHeight(ix: number, iz: number, h: number): void {
    if (ix < 0 || ix > this.segments || iz < 0 || iz > this.segments) return;
    this.heights[iz * (this.segments + 1) + ix] = h;
  }

  getHeightAtVertex(ix: number, iz: number): number {
    if (ix < 0 || ix > this.segments || iz < 0 || iz > this.segments) return 0;
    return this.heights[iz * (this.segments + 1) + ix];
  }

  getHeightAt(x: number, z: number): number {
    // Convert world coords to grid coords
    const gx = (x / this._width + 0.5) * this.segments;
    const gz = (z / this._depth + 0.5) * this.segments;

    const ix = Math.floor(gx);
    const iz = Math.floor(gz);

    if (ix < 0 || ix >= this.segments || iz < 0 || iz >= this.segments) return 0;

    const fx = gx - ix;
    const fz = gz - iz;

    const h00 = this.getHeightAtVertex(ix, iz);
    const h10 = this.getHeightAtVertex(ix + 1, iz);
    const h01 = this.getHeightAtVertex(ix, iz + 1);
    const h11 = this.getHeightAtVertex(ix + 1, iz + 1);

    // Bilinear interpolation
    return h00 * (1 - fx) * (1 - fz) + h10 * fx * (1 - fz) + h01 * (1 - fx) * fz + h11 * fx * fz;
  }

  clear(): void {
    this.heights.fill(0);
  }

  resize(width: number, depth: number): void {
    this._width = width;
    this._depth = depth;
  }
}
