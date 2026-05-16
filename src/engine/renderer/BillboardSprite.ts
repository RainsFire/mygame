export class BillboardSprite {
  static readonly PLACEHOLDER_SIZE = 32;

  readonly name: string;
  texture = '';
  normalMap = '';
  width = 32;
  height = 32;
  visible = true;
  opacity = 1;
  billboard = true;
  castShadow = false;
  receiveLight = false;
  animation: string | null = null;

  constructor(name: string = 'sprite') {
    this.name = name;
  }

  setSize(width: number, height: number): this {
    this.width = width;
    this.height = height;
    return this;
  }

  setOpacity(opacity: number): this {
    this.opacity = Math.max(0, Math.min(1, opacity));
    return this;
  }

  setTexture(texture: string): this {
    this.texture = texture;
    return this;
  }

  setNormalMap(normalMap: string): this {
    this.normalMap = normalMap;
    return this;
  }

  setVisible(visible: boolean): this {
    this.visible = visible;
    return this;
  }

  setAnimation(name: string): this {
    this.animation = name;
    return this;
  }

  /** 生成 32x32 品红棋盘格占位纹理 */
  static createPlaceholderTexture(): { canvas: HTMLCanvasElement; width: number; height: number } {
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const cellSize = 4;
    for (let y = 0; y < size; y += cellSize) {
      for (let x = 0; x < size; x += cellSize) {
        const isEven = ((x / cellSize) + (y / cellSize)) % 2 === 0;
        ctx.fillStyle = isEven ? '#ff00ff' : '#000000';
        ctx.fillRect(x, y, cellSize, cellSize);
      }
    }
    return { canvas, width: size, height: size };
  }
}