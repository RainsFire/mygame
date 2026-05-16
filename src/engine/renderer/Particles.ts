export interface ParticleState {
  position: [number, number, number];
  velocity: [number, number, number];
  life: number;
  maxLife: number;
  size: number;
  opacity: number;
  color: [number, number, number, number];
  active: boolean;
}

interface ParticleInternal {
  position: [number, number, number];
  velocity: [number, number, number];
  life: number;
  maxLife: number;
  size: number;
  startSize: number;
  endSize: number;
  opacity: number;
  startColor: [number, number, number, number];
  endColor: [number, number, number, number];
  color: [number, number, number, number];
  active: boolean;
}

export interface EmitterConfig {
  emissionRate?: number;
  maxParticles?: number;
  lifetime?: number;
  lifetimeVariance?: number;
  speed?: number;
  speedVariance?: number;
  direction?: [number, number, number];
  spread?: number;
  gravity?: [number, number, number];
  startColor?: [number, number, number, number];
  endColor?: [number, number, number, number];
  startSize?: number;
  endSize?: number;
}

export class ParticleEmitter {
  readonly id: number;
  maxParticles: number;
  emissionRate: number;
  position: [number, number, number] = [0, 0, 0];

  private lifetime: number;
  private lifetimeVariance: number;
  private speed: number;
  private speedVariance: number;
  private direction: [number, number, number];
  private spread: number;
  private gravity: [number, number, number];
  private startColor: [number, number, number, number];
  private endColor: [number, number, number, number];
  private startSize: number;
  private endSize: number;

  private particles: ParticleInternal[];

  private static nextId = 1;

  get activeCount() {
    let count = 0;
    for (const p of this.particles) {
      if (p.active) count++;
    }
    return count;
  }

  constructor(config?: EmitterConfig) {
    this.id = ParticleEmitter.nextId++;
    this.maxParticles = config?.maxParticles ?? 100;
    this.emissionRate = config?.emissionRate ?? 10;
    this.lifetime = config?.lifetime ?? 1;
    this.lifetimeVariance = config?.lifetimeVariance ?? 0;
    this.speed = config?.speed ?? 1;
    this.speedVariance = config?.speedVariance ?? 0;
    this.direction = config?.direction ?? [0, 1, 0];
    this.spread = config?.spread ?? 0;
    this.gravity = config?.gravity ?? [0, 0, 0];
    this.startColor = config?.startColor ?? [1, 1, 1, 1];
    this.endColor = config?.endColor ?? [1, 1, 1, 0];
    this.startSize = config?.startSize ?? 1;
    this.endSize = config?.endSize ?? 0;

    this.particles = [];
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push(this.createDeadParticle());
    }
  }

  emit(count: number): void {
    for (let i = 0; i < count; i++) {
      const slot = this.findInactiveSlot();
      if (!slot) break;
      this.activateParticle(slot);
    }
  }

  update(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;

      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }

      // Apply gravity
      p.velocity[0] += this.gravity[0] * dt;
      p.velocity[1] += this.gravity[1] * dt;
      p.velocity[2] += this.gravity[2] * dt;

      // Update position
      p.position[0] += p.velocity[0] * dt;
      p.position[1] += p.velocity[1] * dt;
      p.position[2] += p.velocity[2] * dt;

      // Interpolate size and color
      const t = 1 - p.life / p.maxLife;
      p.size = p.startSize + (p.endSize - p.startSize) * t;
      p.opacity = p.startColor[3] + (p.endColor[3] - p.startColor[3]) * t;
      for (let c = 0; c < 3; c++) {
        p.color[c] = p.startColor[c] + (p.endColor[c] - p.startColor[c]) * t;
      }
      p.color[3] = p.opacity;
    }
  }

  getParticles(): ParticleState[] {
    const result: ParticleState[] = [];
    for (const p of this.particles) {
      if (!p.active) continue;
      result.push({
        position: [...p.position] as [number, number, number],
        velocity: [...p.velocity] as [number, number, number],
        life: p.life,
        maxLife: p.maxLife,
        size: p.size,
        opacity: p.opacity,
        color: [...p.color] as [number, number, number, number],
        active: p.active,
      });
    }
    return result;
  }

  clear(): void {
    for (const p of this.particles) {
      p.active = false;
    }
  }

  setEmissionRate(rate: number): void {
    this.emissionRate = rate;
  }

  private findInactiveSlot(): ParticleInternal | null {
    for (const p of this.particles) {
      if (!p.active) return p;
    }
    return null;
  }

  private activateParticle(p: ParticleInternal): void {
    const variance = this.lifetimeVariance;
    const maxLife = this.lifetime + (Math.random() * 2 - 1) * variance;
    const speedVar = this.speed + (Math.random() * 2 - 1) * this.speedVariance;

    const dir = this.direction;
    const spreadAngle = this.spread * (Math.random() * 2 - 1);
    const cos = Math.cos(spreadAngle);
    const sin = Math.sin(spreadAngle);
    const vx = dir[0] * cos - dir[2] * sin;
    const vz = dir[0] * sin + dir[2] * cos;

    p.active = true;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.position = [...this.position] as [number, number, number];
    p.velocity = [vx * speedVar, dir[1] * speedVar, vz * speedVar];
    p.startSize = this.startSize;
    p.endSize = this.endSize;
    p.size = this.startSize;
    p.startColor = [...this.startColor] as [number, number, number, number];
    p.endColor = [...this.endColor] as [number, number, number, number];
    p.color = [...this.startColor] as [number, number, number, number];
    p.opacity = this.startColor[3];
  }

  private createDeadParticle(): ParticleInternal {
    return {
      position: [0, 0, 0],
      velocity: [0, 0, 0],
      life: 0,
      maxLife: 0,
      size: 0,
      startSize: 1,
      endSize: 0,
      opacity: 0,
      startColor: [1, 1, 1, 1],
      endColor: [1, 1, 1, 0],
      color: [1, 1, 1, 1],
      active: false,
    };
  }
}

export class ParticleSystem {
  private emitters = new Map<number, ParticleEmitter>();

  get emitterCount() { return this.emitters.size; }

  addEmitter(config?: EmitterConfig): ParticleEmitter {
    const emitter = new ParticleEmitter(config);
    this.emitters.set(emitter.id, emitter);
    return emitter;
  }

  removeEmitter(id: number): void {
    this.emitters.delete(id);
  }

  getEmitter(id: number): ParticleEmitter | null {
    return this.emitters.get(id) ?? null;
  }

  update(dt: number): void {
    for (const emitter of this.emitters.values()) {
      emitter.update(dt);
    }
  }

  clear(): void {
    this.emitters.clear();
  }
}
