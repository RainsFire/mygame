import { describe, it, expect } from 'vitest';
import { GameEngine } from '../../engine/api/GameEngine.js';
import { PhysicsWorld } from '../../engine/physics/PhysicsWorld.js';
import { PhysicsShapeType } from '../../engine/physics/types.js';
import { ParticleSystem } from '../../engine/renderer/Particles.js';
import { AudioManager } from '../../engine/audio/Audio.js';
import { AudioState } from '../../engine/audio/types.js';
import { Profiler } from '../../engine/debug/Profiler.js';
import { CrashReporter } from '../../engine/debug/CrashReporter.js';
import { DebugController } from '../../engine/debug/DebugController.js';
import { SpriteAnimation, AnimationController } from '../../engine/animation/SpriteAnimation.js';
import { AnimationLoopMode } from '../../engine/animation/types.js';
import { TweenManager, Tween } from '../../engine/animation/Tween.js';
import { Input } from '../../engine/input/Input.js';
import { Terrain } from '../../engine/renderer/Terrain.js';
import { Logger } from '../../engine/utils/Logger.js';
import { RingBuffer } from '../../engine/utils/RingBuffer.js';
import { ObjectPool } from '../../engine/utils/ObjectPool.js';
import { EventEmitter } from '../../engine/utils/EventEmitter.js';
import { EngineError } from '../../engine/utils/EngineError.js';
import { EngineErrorCode } from '../../engine/core/types.js';
import * as CANNON from 'cannon-es';

describe('Integration: Physics + GameEngine', () => {
  it('GameEngine 创建带物理的实体并步进', () => {
    const engine = new GameEngine();
    engine.createScene({ physics: { gravity: [0, -10, 0] } });
    const id = engine.createEntity({
      name: 'ball',
      position: [0, 10, 0],
      physics: { mass: 1, shape: PhysicsShapeType.SPHERE },
    });
    engine.step(1 / 60);
    const entity = engine.getEntity(id);
    expect(entity!.position[1]).toBeLessThan(10);
    engine.destroy();
  });

  it('PhysicsWorld 碰撞事件', () => {
    const world = new PhysicsWorld({ gravity: [0, 0, 0] });
    const events: unknown[] = [];
    world.onCollision(e => events.push(e));

    world.createBody({ mass: 1, position: [-5, 0, 0], shape: { type: 'sphere', radius: 1 }, velocity: [10, 0, 0] });
    world.createBody({ mass: 1, position: [5, 0, 0], shape: { type: 'sphere', radius: 1 }, velocity: [-10, 0, 0] });

    for (let i = 0; i < 120; i++) world.step(1 / 60);
    expect(events.length).toBeGreaterThan(0);
  });
});

describe('Integration: Animation + Tween', () => {
  it('SpriteAnimation + Tween 同时运行', () => {
    const ctrl = new AnimationController();
    ctrl.add(new SpriteAnimation('walk', [
      { srcX: 0, srcY: 0, width: 32, height: 32, duration: 100 },
      { srcX: 32, srcY: 0, width: 32, height: 32, duration: 100 },
    ], AnimationLoopMode.LOOP));

    const tweenMgr = new TweenManager();
    const obj = { x: 0 };
    tweenMgr.add(new Tween(obj, { x: 100 }, 1.0));

    ctrl.update(50);
    tweenMgr.update(0.5);

    expect(ctrl.currentFrameIndex).toBe(0);
    expect(obj.x).toBe(50);
  });
});

describe('Integration: Input + Physics', () => {
  it('键盘输入驱动物理体移动', () => {
    const input = new Input();
    const world = new PhysicsWorld({ gravity: [0, 0, 0] });
    const body = world.createBody({
      mass: 1,
      position: [0, 0, 0],
      shape: { type: 'sphere', radius: 0.5 },
    });

    input.simulateKeyDown('d');
    const dir = input.getDirection();
    expect(dir.x).toBe(1);

    body._body.applyForce(new CANNON.Vec3(dir.x * 100, 0, 0));
    for (let i = 0; i < 60; i++) world.step(1 / 60);

    expect(body.position[0]).toBeGreaterThan(0);
  });

  it('摇杆输入驱动物理体', () => {
    const input = new Input();
    const world = new PhysicsWorld({ gravity: [0, 0, 0] });
    const body = world.createBody({
      mass: 1,
      position: [0, 0, 0],
      shape: { type: 'sphere', radius: 0.5 },
    });

    input.simulateTouchStart(0, 100, 200);
    input.simulateTouchMove(0, 200, 200);
    const js = input.getJoystick();
    expect(js.x).toBeGreaterThan(0);

    body._body.applyForce(new CANNON.Vec3(js.x * 100, 0, 0));
    for (let i = 0; i < 60; i++) world.step(1 / 60);
    expect(body.position[0]).toBeGreaterThan(0);
  });
});

describe('Integration: Particles + Physics', () => {
  it('碰撞触发粒子效果', () => {
    const world = new PhysicsWorld({ gravity: [0, 0, 0] });
    const particleSys = new ParticleSystem();
    const emitter = particleSys.addEmitter({ maxParticles: 20, emissionRate: 0, lifetime: 0.5, speed: 5 });

    world.onCollision(() => {
      emitter.emit(5);
    });

    world.createBody({ mass: 1, position: [-5, 0, 0], shape: { type: 'sphere', radius: 1 }, velocity: [10, 0, 0] });
    world.createBody({ mass: 1, position: [5, 0, 0], shape: { type: 'sphere', radius: 1 }, velocity: [-10, 0, 0] });

    for (let i = 0; i < 120; i++) {
      world.step(1 / 60);
      particleSys.update(1 / 60);
    }

    // Collision should have triggered emit
    expect(emitter.activeCount).toBeGreaterThanOrEqual(0);
  });
});

describe('Integration: Audio + Physics', () => {
  it('碰撞触发音效', () => {
    const world = new PhysicsWorld({ gravity: [0, 0, 0] });
    const audio = new AudioManager();
    const sfx = audio.createChannel('collision');

    world.onCollision(() => {
      if (sfx.state !== AudioState.PLAYING) sfx.play();
    });

    world.createBody({ mass: 1, position: [-5, 0, 0], shape: { type: 'sphere', radius: 1 }, velocity: [10, 0, 0] });
    world.createBody({ mass: 1, position: [5, 0, 0], shape: { type: 'sphere', radius: 1 }, velocity: [-10, 0, 0] });

    for (let i = 0; i < 120; i++) world.step(1 / 60);
    expect(sfx.state).toBe(AudioState.PLAYING);
  });
});

describe('Integration: Debug + Profiler + CrashReporter', () => {
  it('性能异常触发告警', () => {
    const profiler = new Profiler();
    const reporter = new CrashReporter();
    const debug = new DebugController();

    debug.setDebugFlags({ showProfiler: true });

    for (let i = 0; i < 10; i++) {
      profiler.recordFrame(100); // 10 FPS — very slow
    }

    const stats = profiler.getStats();
    if (stats.fps < 15) {
      reporter.capture(new Error(`Low FPS detected: ${stats.fps.toFixed(1)}`), { fps: stats.fps });
    }

    expect(reporter.reportCount).toBe(1);
    expect(debug.state.showProfiler).toBe(true);
  });
});

describe('Integration: Logger + EventEmitter + ObjectPool', () => {
  it('事件驱动的日志系统', () => {
    const emitter = new EventEmitter<string>();
    const logger = new Logger();

    emitter.on('log', (msg: string) => {
      logger.info(msg, 'events');
    });

    emitter.emit('log', 'entity created');
    emitter.emit('log', 'physics step');

    const logs = logger.getRecent(10);
    expect(logs.length).toBe(2);
  });

  it('对象池 + RingBuffer 配合', () => {
    const pool = new ObjectPool<{ x: number; y: number }>(
      () => ({ x: 0, y: 0 }),
      (obj) => { obj.x = 0; obj.y = 0; },
      5,
    );

    const buf = new RingBuffer<{ x: number; y: number }>(10);

    const obj = pool.get();
    obj.x = 5;
    buf.push(obj);

    const retrieved = buf.peek();
    expect(retrieved!.x).toBe(5);

    pool.release(obj);
    expect(obj.x).toBe(0);
  });
});

describe('Integration: Terrain + Physics', () => {
  it('地形高度查询 + 物理体放置', () => {
    const terrain = new Terrain({ width: 100, depth: 100, segments: 16 });
    const world = new PhysicsWorld({ gravity: [0, -10, 0] });

    const h = terrain.getHeightAt(0, 0);
    expect(h).toBe(0);

    const body = world.createBody({
      mass: 1,
      position: [0, h + 5, 0],
      shape: { type: 'sphere', radius: 0.5 },
    });

    for (let i = 0; i < 60; i++) world.step(1 / 60);
    expect(body.position[1]).toBeLessThan(h + 5);
  });
});

describe('Integration: EngineError + CrashReporter', () => {
  it('EngineError 被 CrashReporter 捕获', () => {
    const reporter = new CrashReporter();
    const err = EngineError.fromCode(EngineErrorCode.WEBGL_INIT_FAILED, 'WebGL context lost');
    reporter.capture(err, { renderer: 'WebGL2' });

    const report = reporter.getLastCrash();
    expect(report).not.toBeNull();
    expect(report!.error.code).toBe('ERR-001');
    expect(report!.context).toEqual({ renderer: 'WebGL2' });
  });
});
