import * as THREE from 'three';
import { Logger } from '../utils/Logger.js';
import { EngineErrorCode } from '../core/types.js';
import { EngineError } from '../utils/EngineError.js';

export interface EngineOptions {
  canvasId?: string;
  antialias?: boolean;
  dprCap?: number;
}

export class Game {
  readonly canvas: HTMLCanvasElement;
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly logger: Logger;

  private lastTime = 0;
  private running = false;
  private _fps = 0;
  private frameCount = 0;
  private fpsTimer = 0;

  get fps() { return this._fps; }

  constructor(options: EngineOptions = {}) {
    const canvasId = options.canvasId ?? 'game-canvas';
    const canvas = document.getElementById(canvasId) as HTMLCanvasElement;
    if (!canvas) throw new EngineError(EngineErrorCode.WEBGL_INIT_FAILED, `Canvas #${canvasId} not found`);

    this.canvas = canvas;
    this.logger = new Logger();

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: options.antialias ?? false,
        alpha: false,
      });
    } catch {
      throw new EngineError(EngineErrorCode.WEBGL_INIT_FAILED, 'WebGL not supported');
    }

    const dprCap = options.dprCap ?? 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, dprCap));
    this.renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    this.renderer.setClearColor(0x0a0a0f);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, canvas.clientWidth / canvas.clientHeight, 0.1, 1000);
    this.camera.position.set(0, 5, 10);
    this.camera.lookAt(0, 0, 0);

    window.addEventListener('resize', () => this.resize());
    this.logger.info('Engine', 'Three.js engine initialized');
  }

  private resize(): void {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  stop(): void {
    this.running = false;
  }

  private loop(now: number): void {
    if (!this.running) return;

    const dt = Math.min((now - this.lastTime) / 1000, 0.1);
    this.lastTime = now;

    this.frameCount++;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 1) {
      this._fps = this.frameCount;
      this.frameCount = 0;
      this.fpsTimer = 0;
    }

    this.logger.setFrameNumber(this.frameCount);
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame((t) => this.loop(t));
  }

  screenshot(): string {
    try {
      this.renderer.render(this.scene, this.camera);
      return this.canvas.toDataURL('image/png');
    } catch {
      throw new EngineError(EngineErrorCode.SCREENSHOT_FAILED, 'Screenshot failed');
    }
  }

  dispose(): void {
    this.renderer.dispose();
    this.scene.clear();
  }
}
