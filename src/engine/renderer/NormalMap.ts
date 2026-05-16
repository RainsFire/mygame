export class NormalMapGenerator {
  static fromHeightMap(
    data: Float32Array,
    width: number,
    height: number,
    strength: number,
  ): Float32Array {
    const normals = new Float32Array(width * height * 3);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 3;
        const dx = this.sobelX(data, width, height, x, y) * strength;
        const dy = this.sobelY(data, width, height, x, y) * strength;
        const len = Math.sqrt(dx * dx + dy * dy + 1);
        normals[idx] = -dx / len;
        normals[idx + 1] = -dy / len;
        normals[idx + 2] = 1 / len;
      }
    }
    return normals;
  }

  static sobelX(
    data: Float32Array,
    width: number,
    height: number,
    x: number,
    y: number,
  ): number {
    const get = (px: number, py: number) => {
      if (px < 0 || px >= width || py < 0 || py >= height) return 0;
      return data[py * width + px];
    };
    return -get(x - 1, y - 1) - 2 * get(x - 1, y) - get(x - 1, y + 1)
         + get(x + 1, y - 1) + 2 * get(x + 1, y) + get(x + 1, y + 1);
  }

  static sobelY(
    data: Float32Array,
    width: number,
    height: number,
    x: number,
    y: number,
  ): number {
    const get = (px: number, py: number) => {
      if (px < 0 || px >= width || py < 0 || py >= height) return 0;
      return data[py * width + px];
    };
    return -get(x - 1, y - 1) - 2 * get(x, y - 1) - get(x + 1, y - 1)
         + get(x - 1, y + 1) + 2 * get(x, y + 1) + get(x + 1, y + 1);
  }
}