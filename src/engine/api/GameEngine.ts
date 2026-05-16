import { PhysicsWorld } from '../physics/PhysicsWorld.js';
import type { SceneConfig, CreateEntityConfig } from './types.js';
import { PhysicsShapeType, ConstraintType } from '../physics/types.js';
import type { BuoyancyZoneConfig, ForceZoneConfig, ExplosionConfig } from '../physics/types.js';

interface EntityRecord {
  id: string;
  name: string;
  tag: string;
  position: [number, number, number];
  rotation: [number, number, number, number];
  scale: [number, number, number];
  physicsId: number | null;
}

export class GameEngine {
  private _sceneName: string | null = null;
  private sceneLoaded = false;
  private entities = new Map<string, EntityRecord>();
  private physics: PhysicsWorld | null = null;
  private nextEntityId = 1;

  get isSceneLoaded() { return this.sceneLoaded; }
  get entityCount() { return this.entities.size; }

  get sceneName(): string | null {
    return this._sceneName;
  }

  createScene(config: SceneConfig): void {
    this.entities.clear();
    this._sceneName = config.name ?? 'default';

    const gravity = config.physics?.gravity ?? [0, -9.82, 0];
    this.physics = new PhysicsWorld({
      gravity,
      timeScale: config.physics?.timeScale,
      substeps: config.physics?.substeps,
      fixedTimestep: config.physics?.fixedTimestep,
    });

    this.sceneLoaded = true;
  }

  createEntity(config: CreateEntityConfig): string {
    if (!this.sceneLoaded) {
      this.createScene({});
    }

    const id = `e${this.nextEntityId++}`;
    const record: EntityRecord = {
      id,
      name: config.name ?? '',
      tag: config.tag ?? '',
      position: config.position ? [...config.position] as [number, number, number] : [0, 0, 0],
      rotation: config.rotation ? [...config.rotation] as [number, number, number, number] : [0, 0, 0, 1],
      scale: config.scale ? [...config.scale] as [number, number, number] : [1, 1, 1],
      physicsId: null,
    };

    if (config.physics && this.physics) {
      const shapeStr = typeof config.physics.shape === 'string' ? config.physics.shape : 'sphere';
      const body = this.physics.createBody({
        mass: config.physics.mass ?? 1,
        position: record.position,
        shape: { type: shapeStr as PhysicsShapeType, radius: 0.5 },
        collisionGroup: config.physics.collisionGroup,
        collisionMask: config.physics.collisionMask,
        fixedRotation: config.physics.fixedRotation,
        linearDamping: config.physics.linearDamping,
        angularDamping: config.physics.angularDamping,
      });
      record.physicsId = body.id;
    }

    this.entities.set(id, record);
    return id;
  }

  removeEntity(id: string): void {
    const record = this.entities.get(id);
    if (!record) return;
    if (record.physicsId !== null && this.physics) {
      this.physics.removeBody(record.physicsId);
    }
    this.entities.delete(id);
  }

  getEntity(id: string): EntityRecord & { position: [number, number, number] } | null {
    const record = this.entities.get(id);
    if (!record) return null;

    let position = record.position;
    if (record.physicsId !== null && this.physics) {
      const body = this.physics.getBody(record.physicsId);
      if (body) {
        position = [...body.position] as [number, number, number];
      }
    }

    return { ...record, position };
  }

  findEntitiesByTag(tag: string): EntityRecord[] {
    const result: EntityRecord[] = [];
    for (const e of this.entities.values()) {
      if (e.tag === tag) result.push({ ...e });
    }
    return result;
  }

  // --- Constraints ---

  addConstraint(config: {
    entityA: string;
    entityB: string;
    type: ConstraintType;
    distance?: number;
    maxLength?: number;
    stiffness?: number;
    damping?: number;
    pivotA?: [number, number, number];
    pivotB?: [number, number, number];
  }): number | null {
    if (!this.physics) return null;
    const a = this.entities.get(config.entityA);
    const b = this.entities.get(config.entityB);
    if (!a?.physicsId || !b?.physicsId) return null;

    const handle = this.physics.createConstraint({
      type: config.type,
      bodyA: a.physicsId,
      bodyB: b.physicsId,
      distance: config.distance,
      maxLength: config.maxLength,
      stiffness: config.stiffness,
      damping: config.damping,
      pivotA: config.pivotA,
      pivotB: config.pivotB,
    });
    return handle.id;
  }

  removeConstraint(id: number): void {
    this.physics?.removeConstraint(id);
  }

  // --- Buoyancy Zones ---

  addBuoyancyZone(config: BuoyancyZoneConfig): number | null {
    if (!this.physics) return null;
    const handle = this.physics.createBuoyancyZone(config);
    return handle.id;
  }

  removeBuoyancyZone(id: number): void {
    this.physics?.removeBuoyancyZone(id);
  }

  // --- Force Zones ---

  addForceZone(config: ForceZoneConfig): number | null {
    if (!this.physics) return null;
    const handle = this.physics.createForceZone(config);
    return handle.id;
  }

  removeForceZone(id: number): void {
    this.physics?.removeForceZone(id);
  }

  // --- Explosion ---

  applyExplosion(config: ExplosionConfig): void {
    this.physics?.applyExplosion(config);
  }

  // --- Spatial Queries ---

  raycast(from: [number, number, number], to: [number, number, number]) {
    return this.physics?.raycast(from, to) ?? null;
  }

  querySphere(center: [number, number, number], radius: number) {
    return this.physics?.querySphere(center, radius) ?? [];
  }

  queryBox(min: [number, number, number], max: [number, number, number]) {
    return this.physics?.queryBox(min, max) ?? [];
  }

  // --- Collision Events ---

  onCollision(listener: (event: import('../physics/types.js').CollisionEvent) => void): (() => void) | null {
    return this.physics?.onCollision(listener) ?? null;
  }

  // --- Step ---

  step(dt: number): void {
    if (this.physics) {
      this.physics.step(dt);
      for (const record of this.entities.values()) {
        if (record.physicsId !== null) {
          const body = this.physics!.getBody(record.physicsId);
          if (body) {
            record.position = [...body.position] as [number, number, number];
          }
        }
      }
    }
  }

  destroy(): void {
    this.entities.clear();
    if (this.physics) {
      this.physics.dispose();
      this.physics = null;
    }
    this.sceneLoaded = false;
    this._sceneName = null;
  }
}
