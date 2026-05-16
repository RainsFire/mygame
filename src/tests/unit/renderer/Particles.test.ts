import { describe, it, expect } from 'vitest';
import { ParticleEmitter, ParticleSystem } from '../../../engine/renderer/Particles.js';

describe('ParticleEmitter', () => {
  it('创建 — 基本属性', () => {
    const emitter = new ParticleEmitter({ maxParticles: 50 });
    expect(emitter.maxParticles).toBe(50);
    expect(emitter.activeCount).toBe(0);
  });

  it('默认配置', () => {
    const emitter = new ParticleEmitter();
    expect(emitter.maxParticles).toBe(100);
    expect(emitter.emissionRate).toBe(10);
  });

  it('emit — 发射粒子', () => {
    const emitter = new ParticleEmitter({ maxParticles: 10, emissionRate: 5 });
    emitter.emit(1);
    expect(emitter.activeCount).toBeGreaterThanOrEqual(1);
  });

  it('emit — 不超过 maxParticles', () => {
    const emitter = new ParticleEmitter({ maxParticles: 5, emissionRate: 100 });
    emitter.emit(10);
    expect(emitter.activeCount).toBeLessThanOrEqual(5);
  });

  it('update — 粒子生命周期', () => {
    const emitter = new ParticleEmitter({ maxParticles: 10, emissionRate: 0, lifetime: 0.1 });
    emitter.emit(3);
    expect(emitter.activeCount).toBe(3);
    emitter.update(0.2); // 超过生命周期
    expect(emitter.activeCount).toBe(0);
  });

  it('update — 粒子位置更新', () => {
    const emitter = new ParticleEmitter({ maxParticles: 10, emissionRate: 0, speed: 10, direction: [1, 0, 0], lifetime: 10 });
    emitter.emit(1);
    const p0 = emitter.getParticles()[0].position.slice();
    emitter.update(0.1);
    const p1 = emitter.getParticles()[0].position;
    expect(p1[0]).toBeGreaterThan(p0[0]);
  });

  it('update — 重力影响', () => {
    const emitter = new ParticleEmitter({ maxParticles: 10, emissionRate: 0, speed: 0, gravity: [0, -10, 0], lifetime: 10 });
    emitter.emit(1);
    emitter.update(0.5);
    const p = emitter.getParticles()[0];
    expect(p.velocity[1]).toBeLessThan(0);
  });

  it('getParticles — 返回活跃粒子', () => {
    const emitter = new ParticleEmitter({ maxParticles: 10, emissionRate: 0, lifetime: 10 });
    emitter.emit(3);
    const particles = emitter.getParticles();
    expect(particles.length).toBe(3);
    for (const p of particles) {
      expect(p.position).toBeDefined();
      expect(p.velocity).toBeDefined();
      expect(p.life).toBeGreaterThanOrEqual(0);
      expect(p.maxLife).toBeGreaterThan(0);
    }
  });

  it('clear — 清空粒子', () => {
    const emitter = new ParticleEmitter({ maxParticles: 10, emissionRate: 0 });
    emitter.emit(5);
    emitter.clear();
    expect(emitter.activeCount).toBe(0);
  });

  it('setEmissionRate — 动态修改发射率', () => {
    const emitter = new ParticleEmitter({ emissionRate: 1 });
    emitter.setEmissionRate(50);
    expect(emitter.emissionRate).toBe(50);
  });

  it('粒子回收 — 对象池复用', () => {
    const emitter = new ParticleEmitter({ maxParticles: 5, emissionRate: 0, lifetime: 0.1 });
    emitter.emit(5);
    emitter.update(0.2); // all die
    emitter.emit(5); // reuse slots
    expect(emitter.activeCount).toBe(5);
  });
});

describe('ParticleSystem', () => {
  it('addEmitter / removeEmitter', () => {
    const sys = new ParticleSystem();
    const e = sys.addEmitter({ maxParticles: 10 });
    expect(sys.emitterCount).toBe(1);
    sys.removeEmitter(e.id);
    expect(sys.emitterCount).toBe(0);
  });

  it('update — 更新所有发射器', () => {
    const sys = new ParticleSystem();
    const e1 = sys.addEmitter({ maxParticles: 5, emissionRate: 0, lifetime: 0.1 });
    const e2 = sys.addEmitter({ maxParticles: 5, emissionRate: 0, lifetime: 0.1 });
    e1.emit(3);
    e2.emit(2);
    sys.update(0.2);
    expect(e1.activeCount).toBe(0);
    expect(e2.activeCount).toBe(0);
  });

  it('clear — 清空所有发射器', () => {
    const sys = new ParticleSystem();
    sys.addEmitter({ maxParticles: 10 });
    sys.addEmitter({ maxParticles: 10 });
    sys.clear();
    expect(sys.emitterCount).toBe(0);
  });

  it('getEmitter — 按 ID 查询', () => {
    const sys = new ParticleSystem();
    const e = sys.addEmitter({ maxParticles: 10 });
    const found = sys.getEmitter(e.id);
    expect(found).toBeDefined();
    expect(sys.getEmitter(999)).toBeNull();
  });
});

export {};
