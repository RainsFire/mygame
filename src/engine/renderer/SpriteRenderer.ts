/**
 * WebGL2 精灵渲染器
 * 支持纹理绘制、批量渲染
 */

const VERTEX_SHADER = `#version 300 es
layout(location = 0) in vec2 aPosition;
layout(location = 1) in vec2 aTexCoord;
layout(location = 2) in vec4 aColor;

uniform mat4 uProjection;

out vec2 vTexCoord;
out vec4 vColor;

void main() {
  gl_Position = uProjection * vec4(aPosition, 0.0, 1.0);
  vTexCoord = aTexCoord;
  vColor = aColor;
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision mediump float;

in vec2 vTexCoord;
in vec4 vColor;

uniform sampler2D uTexture;

out vec4 fragColor;

void main() {
  fragColor = texture(uTexture, vTexCoord) * vColor;
}
`;

export class SpriteRenderer {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private vao: WebGLVertexArrayObject;
  private vbo: WebGLBuffer;
  private textureCache = new Map<string, WebGLTexture>();
  private batch: Float32Array;
  private batchCount = 0;
  private currentTexture: WebGLTexture | null = null;

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.program = this.createProgram(VERTEX_SHADER, FRAGMENT_SHADER);
    this.batch = new Float32Array(4 * 9 * 2048); // 2048 quads max
    this.vbo = gl.createBuffer()!;
    this.vao = gl.createVertexArray()!;

    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);

    const stride = 9 * 4; // 9 floats * 4 bytes
    // aPosition
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, stride, 0);
    // aTexCoord
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 8);
    // aColor
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 16);

    gl.bindVertexArray(null);
  }

  private createProgram(vs: string, fs: string): WebGLProgram {
    const gl = this.gl;
    const vert = this.compileShader(gl.VERTEX_SHADER, vs);
    const frag = this.compileShader(gl.FRAGMENT_SHADER, fs);
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vert);
    gl.attachShader(prog, frag);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(`Shader link failed: ${gl.getProgramInfoLog(prog)}`);
    }
    return prog;
  }

  private compileShader(type: number, source: string): WebGLShader {
    const gl = this.gl;
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(`Shader compile failed: ${info}`);
    }
    return shader;
  }

  /** 加载纹理（缓存） */
  async loadTexture(url: string): Promise<WebGLTexture> {
    if (this.textureCache.has(url)) return this.textureCache.get(url)!;

    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const tex = this.uploadTexture(img);
        this.textureCache.set(url, tex);
        resolve(tex);
      };
      img.onerror = () => reject(new Error(`Failed to load texture: ${url}`));
      img.src = url;
    });
  }

  private uploadTexture(source: TexImageSource): WebGLTexture {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  /** 添加一个精灵到批次 */
  drawSprite(params: {
    texture: WebGLTexture;
    x: number;
    y: number;
    width: number;
    height: number;
    srcX?: number;
    srcY?: number;
    srcW?: number;
    srcH?: number;
    texW?: number;
    texH?: number;
    color?: [number, number, number, number];
    flipX?: boolean;
    flipY?: boolean;
  }): void {
    const { texture, x, y, width, height, color = [1,1,1,1], flipX, flipY } = params;
    const srcX = params.srcX ?? 0;
    const srcY = params.srcY ?? 0;
    const srcW = params.srcW ?? width;
    const srcH = params.srcH ?? height;
    const texW = params.texW ?? width;
    const texH = params.texH ?? height;

    // 纹理坐标
    let u0 = srcX / texW, u1 = (srcX + srcW) / texW;
    let v0 = srcY / texH, v1 = (srcY + srcH) / texH;
    if (flipX) { const t = u0; u0 = u1; u1 = t; }
    if (flipY) { const t = v0; v0 = v1; v1 = t; }

    // 如果纹理切换，先 flush
    if (this.currentTexture !== texture && this.currentTexture !== null) {
      this.flush();
    }
    this.currentTexture = texture;

    // 4 个顶点，每个 9 个 float (x, y, u, v, r, g, b, a)
    const offset = this.batchCount * 4 * 9;
    const verts = [
      // TL
      x, y, u0, v0, ...color,
      // TR
      x + width, y, u1, v0, ...color,
      // BL
      x, y + height, u0, v1, ...color,
      // BR
      x + width, y + height, u1, v1, ...color,
    ];
    this.batch.set(verts, offset);
    this.batchCount++;

    if (this.batchCount >= 2048) this.flush();
  }

  /** 提交批次到 GPU */
  flush(): void {
    if (this.batchCount === 0) return;

    const gl = this.gl;
    gl.useProgram(this.program);

    // 正交投影
    const proj = new Float32Array(16);
    const w = gl.canvas.width;
    const h = gl.canvas.height;
    proj[0] = 2 / w; proj[5] = -2 / h; proj[10] = -1; proj[12] = -1; proj[13] = 1; proj[15] = 1;
    gl.uniformMatrix4fv(gl.getUniformLocation(this.program, 'uProjection'), false, proj);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.currentTexture);
    gl.uniform1i(gl.getUniformLocation(this.program, 'uTexture'), 0);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const data = this.batch.subarray(0, this.batchCount * 4 * 9);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);

    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, this.batchCount * 4);
    gl.bindVertexArray(null);

    this.batchCount = 0;
  }

  destroy(): void {
    const gl = this.gl;
    gl.deleteProgram(this.program);
    gl.deleteBuffer(this.vbo);
    gl.deleteVertexArray(this.vao);
    for (const tex of this.textureCache.values()) gl.deleteTexture(tex);
    this.textureCache.clear();
  }
}