import * as CANNON from 'cannon-es';
import type { PhysicsWorldConfig, RigidBodyState, PhysicsWorldState, ConstraintState, CollisionEvent, BuoyancyZoneConfig, ForceZoneConfig, ExplosionConfig, BuoyancyZoneState, ForceZoneState } from './types.js';
import { PhysicsBodyState, ConstraintType, CollisionEventType } from './types.js';

export interface BuoyancyZoneHandle {
  readonly id: number;
  readonly position: [number, number, number];
  readonly size: [number, number, number];
  readonly waterLevel: number;
  readonly waterDensity: number;
  readonly waterDrag: number;
  readonly flowDirection: [number, number, number];
  readonly flowStrength: number;
}

export interface ForceZoneHandle {
  readonly id: number;
  readonly position: [number, number, number];
  readonly size: [number, number, number] | null;
  readonly radius: number | null;
  readonly force: [number, number, number];
  readonly type: 'wind' | 'current' | 'updraft' | 'magnet';
  readonly falloff: 'constant' | 'linear' | 'inverse' | 'inverse_square';
}

export interface RigidBodyHandle {
  readonly id: number;
  readonly position: [number, number, number];
  readonly velocity: [number, number, number];
  readonly angularVelocity: [number, number, number];
  readonly rotation: [number, number, number, number];
  readonly mass: number;
  readonly bodyState: PhysicsBodyState;
  _body: CANNON.Body;
}

function toTriple(v: CANNON.Vec3): [number, number, number] {
  return [v.x, v.y, v.z];
}

function toQuad(q: CANNON.Quaternion): [number, number, number, number] {
  return [q.x, q.y, q.z, q.w];
}

function cannonShape(cfg: { type: string; size?: number[]; radius?: number; height?: number; heightData?: number[][]; elementSize?: number }): CANNON.Shape {
  switch (cfg.type) {
    case 'box':
      return new CANNON.Box(new CANNON.Vec3(...(cfg.size ?? [0.5, 0.5, 0.5]).map(s => s / 2)));
    case 'sphere':
      return new CANNON.Sphere(cfg.radius ?? 0.5);
    case 'cylinder':
      return new CANNON.Cylinder(cfg.radius ?? 0.5, cfg.radius ?? 0.5, cfg.height ?? 1, 12);
    case 'plane':
      return new CANNON.Plane();
    case 'heightfield': {
      const data = cfg.heightData;
      if (!data) return new CANNON.Plane();
      return new CANNON.Heightfield(data, { elementSize: cfg.elementSize ?? 1 });
    }
    default:
      return new CANNON.Sphere(0.5);
  }
}

export interface CreateBodyOptions {
  mass?: number;
  position?: [number, number, number];
  velocity?: [number, number, number];
  shape?: { type: string; size?: number[]; radius?: number; height?: number; heightData?: number[][]; elementSize?: number };
  collisionGroup?: number;
  collisionMask?: number;
  fixedRotation?: boolean;
  linearDamping?: number;
  angularDamping?: number;
  isSensor?: boolean;
  surfaceVelocity?: [number, number, number];
}

export interface ConstraintHandle {
  readonly id: number;
  readonly type: ConstraintType;
  readonly bodyAId: number;
  readonly bodyBId: number;
  _constraint: CANNON.Constraint | null;
  _spring: CANNON.Spring | null;
}

export interface CreateConstraintOptions {
  type: ConstraintType;
  bodyA: number;
  bodyB: number;
  pivotA?: [number, number, number];
  pivotB?: [number, number, number];
  axisA?: [number, number, number];
  axisB?: [number, number, number];
  distance?: number;
  maxLength?: number;
  stiffness?: number;
  damping?: number;
  restLength?: number;
}

export class PhysicsWorld {
  private world: CANNON.World;
  private bodies = new Map<number, RigidBodyHandle>();
  private constraints = new Map<number, ConstraintHandle>();
  private buoyancyZones = new Map<number, BuoyancyZoneHandle>();
  private forceZones = new Map<number, ForceZoneHandle>();
  private nextBodyId = 1;
  private nextConstraintId = 1;
  private nextZoneId = 1;
  private buoyancyZoneBodies = new Map<number, Set<number>>();
  private forceZoneBodies = new Map<number, Set<number>>();
  private constraintBrokenListeners: ((event: import('./types.js').ConstraintBrokenEvent) => void)[] = [];
  private surfaceVelocities = new Map<number, [number, number, number]>();
  private springs: { spring: CANNON.Spring; bodyA: CANNON.Body; bodyB: CANNON.Body }[] = [];
  private collisionListeners: ((event: CollisionEvent) => void)[] = [];
  private pendingCollisions: CollisionEvent[] = [];
  private _timeScale = 1;
  private _isPaused = false;
  private _substeps: number;
  private _fixedTimestep: number;
  private _maxVelocity: number;
  private _maxAngularVelocity: number;

  get gravity(): [number, number, number] {
    return toTriple(this.world.gravity);
  }

  get timeScale() { return this._timeScale; }
  get isPaused() { return this._isPaused; }
  get substeps() { return this._substeps; }
  get fixedTimestep() { return this._fixedTimestep; }
  get bodyCount() { return this.bodies.size; }
  get constraintCount() { return this.constraints.size; }
  get buoyancyZoneCount() { return this.buoyancyZones.size; }
  get forceZoneCount() { return this.forceZones.size; }

  constructor(config?: PhysicsWorldConfig) {
    const g = config?.gravity ?? [0, -9.82, 0];
    this._substeps = config?.substeps ?? 2;
    this._fixedTimestep = config?.fixedTimestep ?? 1 / 60;
    this._maxVelocity = config?.maxVelocity ?? Infinity;
    this._maxAngularVelocity = config?.maxAngularVelocity ?? Infinity;
    this._timeScale = config?.timeScale ?? 1;

    this.world = new CANNON.World({
      gravity: new CANNON.Vec3(g[0], g[1], g[2]),
      allowSleep: true,
    });
    (this.world.solver as CANNON.GSSolver).iterations = 10;
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
  }

  setGravity(g: [number, number, number]): void {
    this.world.gravity.set(g[0], g[1], g[2]);
  }

  setTimeScale(scale: number): void {
    this._timeScale = Math.max(0, Math.min(5, scale));
  }

  pause(): void {
    this._isPaused = true;
  }

  resume(): void {
    this._isPaused = false;
  }

  createBody(opts: CreateBodyOptions): RigidBodyHandle {
    const shape = opts.shape ? cannonShape(opts.shape) : new CANNON.Sphere(0.5);
    const mass = opts.mass ?? 1;
    const body = new CANNON.Body({
      mass,
      shape,
      position: opts.position ? new CANNON.Vec3(...opts.position) : undefined,
      velocity: opts.velocity ? new CANNON.Vec3(...opts.velocity) : undefined,
      collisionFilterGroup: opts.collisionGroup ?? -1,
      collisionFilterMask: opts.collisionMask ?? -1,
      fixedRotation: opts.fixedRotation ?? false,
      linearDamping: opts.linearDamping ?? 0.01,
      angularDamping: opts.angularDamping ?? 0.01,
      isTrigger: opts.isSensor ?? false,
    });

    this.world.addBody(body);

    const id = this.nextBodyId++;
    const handle = this.makeHandle(id, body);
    this.bodies.set(id, handle);

    if (opts.surfaceVelocity) {
      this.surfaceVelocities.set(id, opts.surfaceVelocity);
    }

    return handle;
  }

  removeBody(id: number): void {
    const handle = this.bodies.get(id);
    if (!handle) return;
    this.world.removeBody(handle._body);
    this.bodies.delete(id);
    this.surfaceVelocities.delete(id);
  }

  getBody(id: number): RigidBodyHandle | null {
    return this.bodies.get(id) ?? null;
  }

  createConstraint(opts: CreateConstraintOptions): ConstraintHandle {
    const handleA = this.bodies.get(opts.bodyA);
    const handleB = this.bodies.get(opts.bodyB);
    if (!handleA || !handleB) throw new Error(`Body not found: ${opts.bodyA}, ${opts.bodyB}`);

    const bodyA = handleA._body;
    const bodyB = handleB._body;
    const id = this.nextConstraintId++;

    let cannonConstraint: CANNON.Constraint | null = null;
    let cannonSpring: CANNON.Spring | null = null;

    switch (opts.type) {
      case ConstraintType.DISTANCE: {
        const dist = opts.distance ?? bodyA.position.distanceTo(bodyB.position);
        cannonConstraint = new CANNON.DistanceConstraint(bodyA, bodyB, dist);
        break;
      }
      case ConstraintType.POINT_TO_POINT: {
        const pivotA = opts.pivotA ? new CANNON.Vec3(...opts.pivotA) : undefined;
        const pivotB = opts.pivotB ? new CANNON.Vec3(...opts.pivotB) : undefined;
        cannonConstraint = new CANNON.PointToPointConstraint(bodyA, pivotA ?? new CANNON.Vec3(), bodyB, pivotB ?? new CANNON.Vec3());
        break;
      }
      case ConstraintType.HINGE: {
        const pivotA = opts.pivotA ? new CANNON.Vec3(...opts.pivotA) : new CANNON.Vec3();
        const pivotB = opts.pivotB ? new CANNON.Vec3(...opts.pivotB) : new CANNON.Vec3();
        const axisA = opts.axisA ? new CANNON.Vec3(...opts.axisA) : new CANNON.Vec3(0, 1, 0);
        const axisB = opts.axisB ? new CANNON.Vec3(...opts.axisB) : new CANNON.Vec3(0, 1, 0);
        cannonConstraint = new CANNON.HingeConstraint(bodyA, bodyB, { pivotA, pivotB, axisA, axisB });
        break;
      }
      case ConstraintType.LOCK: {
        cannonConstraint = new CANNON.LockConstraint(bodyA, bodyB);
        break;
      }
      case ConstraintType.SPRING: {
        cannonSpring = new CANNON.Spring(bodyA, bodyB, {
          restLength: opts.restLength ?? opts.distance ?? 1,
          stiffness: opts.stiffness ?? 100,
          damping: opts.damping ?? 1,
          localAnchorA: opts.pivotA ? new CANNON.Vec3(...opts.pivotA) : new CANNON.Vec3(),
          localAnchorB: opts.pivotB ? new CANNON.Vec3(...opts.pivotB) : new CANNON.Vec3(),
        });
        break;
      }
      case ConstraintType.ROPE: {
        const maxLen = opts.maxLength ?? opts.distance ?? bodyA.position.distanceTo(bodyB.position);
        cannonConstraint = new CANNON.DistanceConstraint(bodyA, bodyB, maxLen);
        break;
      }
    }

    if (cannonConstraint) {
      this.world.addConstraint(cannonConstraint);
    }
    if (cannonSpring) {
      this.springs.push({ spring: cannonSpring, bodyA, bodyB });
    }

    const handle: ConstraintHandle = {
      id,
      type: opts.type,
      bodyAId: opts.bodyA,
      bodyBId: opts.bodyB,
      _constraint: cannonConstraint,
      _spring: cannonSpring,
    };
    this.constraints.set(id, handle);
    return handle;
  }

  removeConstraint(id: number): void {
    const handle = this.constraints.get(id);
    if (!handle) return;
    if (handle._constraint) {
      this.world.removeConstraint(handle._constraint);
    }
    if (handle._spring) {
      this.springs = this.springs.filter(s => s.spring !== handle._spring);
    }
    this.constraints.delete(id);
  }

  getConstraint(id: number): ConstraintHandle | null {
    return this.constraints.get(id) ?? null;
  }

  // --- Buoyancy Zones ---

  createBuoyancyZone(config: BuoyancyZoneConfig): BuoyancyZoneHandle {
    const id = this.nextZoneId++;
    const handle: BuoyancyZoneHandle = {
      id,
      position: [...config.position] as [number, number, number],
      size: [...config.size] as [number, number, number],
      waterLevel: config.waterLevel,
      waterDensity: config.waterDensity ?? 1,
      waterDrag: config.waterDrag ?? 0.5,
      flowDirection: config.flowDirection ? [...config.flowDirection] as [number, number, number] : [0, 0, 0],
      flowStrength: config.flowStrength ?? 0,
    };
    this.buoyancyZones.set(id, handle);
    return handle;
  }

  removeBuoyancyZone(id: number): void {
    this.buoyancyZones.delete(id);
  }

  // --- Force Zones ---

  createForceZone(config: ForceZoneConfig): ForceZoneHandle {
    const id = this.nextZoneId++;
    const handle: ForceZoneHandle = {
      id,
      position: [...config.position] as [number, number, number],
      size: config.size ? [...config.size] as [number, number, number] : null,
      radius: config.radius ?? null,
      force: [...config.force] as [number, number, number],
      type: config.type,
      falloff: config.falloff ?? 'constant',
    };
    this.forceZones.set(id, handle);
    return handle;
  }

  removeForceZone(id: number): void {
    this.forceZones.delete(id);
    this.forceZoneBodies.delete(id);
  }

  // --- Zone State Queries ---

  getBuoyancyZoneState(id: number): BuoyancyZoneState | null {
    const zone = this.buoyancyZones.get(id);
    if (!zone) return null;
    const bodyIds = this.buoyancyZoneBodies.get(id);
    const bodiesInside: RigidBodyState[] = [];
    if (bodyIds) {
      for (const bid of bodyIds) {
        const h = this.bodies.get(bid);
        if (h) bodiesInside.push(this.bodyToState(h));
      }
    }
    return {
      id: String(zone.id),
      position: [...zone.position],
      size: [...zone.size],
      waterLevel: zone.waterLevel,
      bodiesInside,
      flowDirection: [...zone.flowDirection],
      active: true,
    };
  }

  getForceZoneState(id: number): ForceZoneState | null {
    const zone = this.forceZones.get(id);
    if (!zone) return null;
    const bodyIds = this.forceZoneBodies.get(id);
    const bodiesInside: RigidBodyState[] = [];
    if (bodyIds) {
      for (const bid of bodyIds) {
        const h = this.bodies.get(bid);
        if (h) bodiesInside.push(this.bodyToState(h));
      }
    }
    return {
      id: String(zone.id),
      position: [...zone.position],
      size: zone.size ? [...zone.size] as [number, number, number] : null,
      radius: zone.radius,
      force: [...zone.force],
      type: zone.type,
      bodiesInside,
      active: true,
    };
  }

  // --- Constraint Breaking ---

  onConstraintBroken(listener: (event: import('./types.js').ConstraintBrokenEvent) => void): () => void {
    this.constraintBrokenListeners.push(listener);
    return () => {
      const idx = this.constraintBrokenListeners.indexOf(listener);
      if (idx >= 0) this.constraintBrokenListeners.splice(idx, 1);
    };
  }

  private bodyToState(handle: RigidBodyHandle): RigidBodyState {
    const b = handle._body;
    return {
      id: String(handle.id), entityId: -1, bodyType: b.type,
      bodyState: b.sleepState as PhysicsBodyState,
      velocity: toTriple(b.velocity), angularVelocity: toTriple(b.angularVelocity),
      prevPosition: toTriple(b.previousPosition), currPosition: toTriple(b.position),
      prevRotation: toQuad(b.previousQuaternion), currRotation: toQuad(b.quaternion),
      collisionGroup: b.collisionFilterGroup, collisionMask: b.collisionFilterMask,
    };
  }

  // --- Explosions ---

  applyExplosion(config: ExplosionConfig): void {
    const pos = config.position;
    const radius = config.radius;
    const force = config.force;
    const falloff = config.falloff ?? 'linear';
    const upBias = config.upwardBias ?? 0;

    for (const handle of this.bodies.values()) {
      const b = handle._body;
      if (b.mass === 0) continue;

      const dx = b.position.x - pos[0];
      const dy = b.position.y - pos[1];
      const dz = b.position.z - pos[2];
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

      if (dist > radius || dist < 0.001) continue;

      let strength: number;
      switch (falloff) {
        case 'inverse': strength = force * (1 - dist / radius); break;
        case 'inverse_square': strength = force * Math.pow(1 - dist / radius, 2); break;
        default: strength = force * (1 - dist / radius); break;
      }

      const invDist = 1 / dist;
      const fx = dx * invDist * strength;
      const fy = dy * invDist * strength + upBias * strength;
      const fz = dz * invDist * strength;

      b.applyForce(new CANNON.Vec3(fx, fy, fz));
    }
  }

  // --- Spatial Queries ---

  raycast(from: [number, number, number], to: [number, number, number], excludeBody?: RigidBodyHandle): { body: RigidBodyHandle; point: [number, number, number]; distance: number } | null {
    const fromV = new CANNON.Vec3(...from);
    const toV = new CANNON.Vec3(...to);
    const result = new CANNON.RaycastResult();
    this.world.rayTest(fromV, toV, result);
    if (!result.hasHit || !result.body) return null;

    // If hit the excluded body, retry from just after that hit point
    if (excludeBody && result.body === excludeBody._body) {
      const hitY = result.hitPointWorld.y;
      const newFrom: [number, number, number] = [from[0], hitY - 0.01, from[2]];
      const newFromV = new CANNON.Vec3(...newFrom);
      const retryResult = new CANNON.RaycastResult();
      this.world.rayTest(newFromV, toV, retryResult);
      if (!retryResult.hasHit || !retryResult.body) return null;
      result.hasHit = true;
      result.body = retryResult.body;
      result.hitPointWorld.copy(retryResult.hitPointWorld);
    }

    const handle = this.findHandleByBody(result.body as CANNON.Body);
    if (!handle) return null;

    return {
      body: handle,
      point: [result.hitPointWorld.x, result.hitPointWorld.y, result.hitPointWorld.z],
      distance: fromV.distanceTo(result.hitPointWorld),
    };
  }

  querySphere(center: [number, number, number], radius: number): RigidBodyHandle[] {
    const result: RigidBodyHandle[] = [];
    for (const handle of this.bodies.values()) {
      const b = handle._body;
      const dx = b.position.x - center[0];
      const dy = b.position.y - center[1];
      const dz = b.position.z - center[2];
      if (dx * dx + dy * dy + dz * dz <= radius * radius) {
        result.push(handle);
      }
    }
    return result;
  }

  queryBox(min: [number, number, number], max: [number, number, number]): RigidBodyHandle[] {
    const result: RigidBodyHandle[] = [];
    for (const handle of this.bodies.values()) {
      const p = handle._body.position;
      if (p.x >= min[0] && p.x <= max[0] &&
          p.y >= min[1] && p.y <= max[1] &&
          p.z >= min[2] && p.z <= max[2]) {
        result.push(handle);
      }
    }
    return result;
  }

  onCollision(listener: (event: CollisionEvent) => void): () => void {
    this.collisionListeners.push(listener);
    if (this.collisionListeners.length === 1) {
      this.setupCollisionListeners();
    }
    return () => {
      const idx = this.collisionListeners.indexOf(listener);
      if (idx >= 0) this.collisionListeners.splice(idx, 1);
    };
  }

  private setupCollisionListeners(): void {
    this.world.addEventListener('beginContact', (event: { bodyA: CANNON.Body; bodyB: CANNON.Body }) => {
      const ev = this.makeCollisionEvent(CollisionEventType.START, event.bodyA, event.bodyB);
      if (ev) this.pendingCollisions.push(ev);
    });
    this.world.addEventListener('endContact', (event: { bodyA: CANNON.Body; bodyB: CANNON.Body }) => {
      const ev = this.makeCollisionEvent(CollisionEventType.END, event.bodyA, event.bodyB);
      if (ev) this.pendingCollisions.push(ev);
    });
  }

  private makeCollisionEvent(type: CollisionEventType, bodyA: CANNON.Body, bodyB: CANNON.Body): CollisionEvent | null {
    const handleA = this.findHandleByBody(bodyA);
    const handleB = this.findHandleByBody(bodyB);
    if (!handleA || !handleB) return null;

    return {
      type,
      bodyA: {
        id: String(handleA.id), entityId: -1, bodyType: bodyA.type,
        bodyState: bodyA.sleepState as PhysicsBodyState,
        velocity: toTriple(bodyA.velocity), angularVelocity: toTriple(bodyA.angularVelocity),
        prevPosition: toTriple(bodyA.previousPosition), currPosition: toTriple(bodyA.position),
        prevRotation: toQuad(bodyA.previousQuaternion), currRotation: toQuad(bodyA.quaternion),
        collisionGroup: bodyA.collisionFilterGroup, collisionMask: bodyA.collisionFilterMask,
      },
      bodyB: {
        id: String(handleB.id), entityId: -1, bodyType: bodyB.type,
        bodyState: bodyB.sleepState as PhysicsBodyState,
        velocity: toTriple(bodyB.velocity), angularVelocity: toTriple(bodyB.angularVelocity),
        prevPosition: toTriple(bodyB.previousPosition), currPosition: toTriple(bodyB.position),
        prevRotation: toQuad(bodyB.previousQuaternion), currRotation: toQuad(bodyB.quaternion),
        collisionGroup: bodyB.collisionFilterGroup, collisionMask: bodyB.collisionFilterMask,
      },
      impactVelocity: this.calculateImpactVelocity(bodyA, bodyB),
    };
  }

  private findHandleByBody(body: CANNON.Body): RigidBodyHandle | null {
    for (const handle of this.bodies.values()) {
      if (handle._body === body) return handle;
    }
    return null;
  }

  private calculateImpactVelocity(bodyA: CANNON.Body, bodyB: CANNON.Body): number {
    const relVel = new CANNON.Vec3();
    bodyA.velocity.vsub(bodyB.velocity, relVel);
    return Math.abs(relVel.length());
  }

  step(dt: number): void {
    if (this._isPaused) return;
    const scaledDt = dt * this._timeScale;

    for (const { spring } of this.springs) {
      spring.applyForce();
    }

    this.applyBuoyancyForces();
    this.applyForceZoneForces();
    this.applySurfaceVelocities(scaledDt);

    this.world.step(this._fixedTimestep, scaledDt, this._substeps);
    this.clampVelocities();
    this.checkConstraintBreaking();
    this.flushCollisions();
  }

  private applyBuoyancyForces(): void {
    for (const zone of this.buoyancyZones.values()) {
      const halfSize = [zone.size[0] / 2, zone.size[1] / 2, zone.size[2] / 2];
      const zoneMin = [zone.position[0] - halfSize[0], zone.position[1] - halfSize[1], zone.position[2] - halfSize[2]];
      const zoneMax = [zone.position[0] + halfSize[0], zone.position[1] + halfSize[1], zone.position[2] + halfSize[2]];

      if (!this.buoyancyZoneBodies.has(zone.id)) this.buoyancyZoneBodies.set(zone.id, new Set());
      const inside = this.buoyancyZoneBodies.get(zone.id)!;
      inside.clear();

      for (const handle of this.bodies.values()) {
        const b = handle._body;
        if (b.mass === 0) continue;

        const px = b.position.x, py = b.position.y, pz = b.position.z;

        // Check if body is inside zone AABB
        if (px < zoneMin[0] || px > zoneMax[0] || pz < zoneMin[2] || pz > zoneMax[2]) continue;

        if (py < zone.waterLevel) {
          inside.add(handle.id);

          // Submerged: apply buoyancy force (Archimedes)
          const submergedDepth = Math.min(zone.waterLevel - py, 1);
          const buoyancyForce = zone.waterDensity * 9.82 * b.mass * submergedDepth;
          b.applyForce(new CANNON.Vec3(0, buoyancyForce, 0));

          // Water drag
          b.velocity.scale(1 - 0.01 * zone.waterDrag, b.velocity);

          // Flow
          if (zone.flowStrength > 0) {
            const flowMag = zone.flowStrength * 0.1;
            b.applyForce(new CANNON.Vec3(
              zone.flowDirection[0] * flowMag,
              zone.flowDirection[1] * flowMag,
              zone.flowDirection[2] * flowMag,
            ));
          }
        }
      }
    }
  }

  private applyForceZoneForces(): void {
    for (const zone of this.forceZones.values()) {
      if (!this.forceZoneBodies.has(zone.id)) this.forceZoneBodies.set(zone.id, new Set());
      const insideSet = this.forceZoneBodies.get(zone.id)!;
      insideSet.clear();

      for (const handle of this.bodies.values()) {
        const b = handle._body;
        if (b.mass === 0) continue;

        const dx = b.position.x - zone.position[0];
        const dy = b.position.y - zone.position[1];
        const dz = b.position.z - zone.position[2];

        let isInside = false;
        let distanceFactor = 1;

        if (zone.size) {
          const hs = [zone.size[0] / 2, zone.size[1] / 2, zone.size[2] / 2];
          isInside = Math.abs(dx) <= hs[0] && Math.abs(dy) <= hs[1] && Math.abs(dz) <= hs[2];
        } else if (zone.radius !== null) {
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
          isInside = dist <= zone.radius;
          if (isInside && zone.falloff !== 'constant') {
            const t = dist / zone.radius;
            switch (zone.falloff) {
              case 'linear': distanceFactor = 1 - t; break;
              case 'inverse': distanceFactor = 1 / (1 + t); break;
              case 'inverse_square': distanceFactor = 1 / (1 + t * t); break;
            }
          }
        }

        if (!isInside) continue;

        insideSet.add(handle.id);

        b.applyForce(new CANNON.Vec3(
          zone.force[0] * distanceFactor,
          zone.force[1] * distanceFactor,
          zone.force[2] * distanceFactor,
        ));
      }
    }
  }

  private applySurfaceVelocities(_dt: number): void {
    for (const [bodyId, surfVel] of this.surfaceVelocities) {
      const handle = this.bodies.get(bodyId);
      if (!handle) continue;
      const b = handle._body;
      for (const other of this.bodies.values()) {
        if (other.id === bodyId) continue;
        if (other._body.mass === 0) continue;
        const dist = b.position.distanceTo(other._body.position);
        if (dist < 2) {
          // Apply force proportional to velocity difference toward surface velocity
          const factor = 5.0 * other._body.mass;
          const fx = (surfVel[0] - other._body.velocity.x) * factor;
          const fz = (surfVel[2] - other._body.velocity.z) * factor;
          other._body.applyForce(new CANNON.Vec3(fx, 0, fz));
        }
      }
    }
  }

  private checkConstraintBreaking(): void {
    if (this.constraintBrokenListeners.length === 0) return;

    const broken: number[] = [];
    for (const [id, handle] of this.constraints) {
      if (!handle._constraint) continue;

      // Check constraint force via equation multiplier
      const eqs = handle._constraint.equations;
      if (!eqs || eqs.length === 0) continue;

      const maxLambda = Math.max(...eqs.map((eq: CANNON.Equation) => Math.abs(eq.multiplier)));

      // Threshold: if constraint force exceeds 10000, consider it broken
      const breakingForce = 10000;
      if (maxLambda > breakingForce) {
        const bodyA = this.bodies.get(handle.bodyAId);
        const bodyB = this.bodies.get(handle.bodyBId);
        if (!bodyA || !bodyB) continue;

        broken.push(id);
        for (const listener of this.constraintBrokenListeners) {
          listener({
            constraintId: String(id),
            type: handle.type,
            tension: maxLambda,
            bodyA: this.bodyToState(bodyA),
            bodyB: this.bodyToState(bodyB),
          });
        }
      }
    }

    for (const id of broken) {
      this.removeConstraint(id);
    }
  }

  private flushCollisions(): void {
    if (this.pendingCollisions.length === 0 || this.collisionListeners.length === 0) return;
    const events = this.pendingCollisions;
    this.pendingCollisions = [];
    for (const ev of events) {
      for (const listener of this.collisionListeners) {
        listener(ev);
      }
    }
  }

  getState(): PhysicsWorldState {
    const bodyStates: RigidBodyState[] = [];
    for (const handle of this.bodies.values()) {
      const b = handle._body;
      bodyStates.push({
        id: String(handle.id),
        entityId: -1,
        bodyType: b.type,
        bodyState: b.sleepState as PhysicsBodyState,
        velocity: toTriple(b.velocity),
        angularVelocity: toTriple(b.angularVelocity),
        prevPosition: toTriple(b.previousPosition),
        currPosition: toTriple(b.position),
        prevRotation: toQuad(b.previousQuaternion),
        currRotation: toQuad(b.quaternion),
        collisionGroup: b.collisionFilterGroup,
        collisionMask: b.collisionFilterMask,
      });
    }
    return {
      gravity: this.gravity,
      bodies: bodyStates,
      constraints: this.getConstraintStates(),
      accumulator: 0,
      isPaused: this._isPaused,
      timeScale: this._timeScale,
      fixedTimestep: this._fixedTimestep,
      substeps: this._substeps,
    };
  }

  clear(): void {
    for (const handle of this.constraints.values()) {
      if (handle._constraint) this.world.removeConstraint(handle._constraint);
    }
    this.constraints.clear();
    this.springs = [];
    this.buoyancyZones.clear();
    this.forceZones.clear();
    this.surfaceVelocities.clear();
    for (const handle of this.bodies.values()) {
      this.world.removeBody(handle._body);
    }
    this.bodies.clear();
  }

  dispose(): void {
    this.clear();
  }

  private makeHandle(id: number, body: CANNON.Body): RigidBodyHandle {
    return {
      get id() { return id; },
      get position(): [number, number, number] { return toTriple(body.position); },
      get velocity(): [number, number, number] { return toTriple(body.velocity); },
      get angularVelocity(): [number, number, number] { return toTriple(body.angularVelocity); },
      get rotation(): [number, number, number, number] { return toQuad(body.quaternion); },
      get mass() { return body.mass; },
      get bodyState() { return body.sleepState as PhysicsBodyState; },
      _body: body,
    };
  }

  private getConstraintStates(): ConstraintState[] {
    const result: ConstraintState[] = [];
    for (const handle of this.constraints.values()) {
      const bodyA = this.bodies.get(handle.bodyAId);
      const bodyB = this.bodies.get(handle.bodyBId);
      if (!bodyA) continue;
      result.push({
        id: String(handle.id),
        type: handle.type,
        bodyA: {
          id: String(bodyA.id), entityId: -1, bodyType: bodyA._body.type,
          bodyState: bodyA._body.sleepState as PhysicsBodyState,
          velocity: toTriple(bodyA._body.velocity), angularVelocity: toTriple(bodyA._body.angularVelocity),
          prevPosition: toTriple(bodyA._body.previousPosition), currPosition: toTriple(bodyA._body.position),
          prevRotation: toQuad(bodyA._body.previousQuaternion), currRotation: toQuad(bodyA._body.quaternion),
          collisionGroup: bodyA._body.collisionFilterGroup, collisionMask: bodyA._body.collisionFilterMask,
        },
        bodyB: bodyB ? {
          id: String(bodyB.id), entityId: -1, bodyType: bodyB._body.type,
          bodyState: bodyB._body.sleepState as PhysicsBodyState,
          velocity: toTriple(bodyB._body.velocity), angularVelocity: toTriple(bodyB._body.angularVelocity),
          prevPosition: toTriple(bodyB._body.previousPosition), currPosition: toTriple(bodyB._body.position),
          prevRotation: toQuad(bodyB._body.previousQuaternion), currRotation: toQuad(bodyB._body.quaternion),
          collisionGroup: bodyB._body.collisionFilterGroup, collisionMask: bodyB._body.collisionFilterMask,
        } : null,
        active: true,
        tension: 0,
      });
    }
    return result;
  }

  private clampVelocities(): void {
    if (this._maxVelocity === Infinity && this._maxAngularVelocity === Infinity) return;
    for (const handle of this.bodies.values()) {
      const b = handle._body;
      if (this._maxVelocity !== Infinity) {
        const v = b.velocity;
        const speed = v.length();
        if (speed > this._maxVelocity) {
          const scale = this._maxVelocity / speed;
          v.scale(scale, v);
        }
      }
      if (this._maxAngularVelocity !== Infinity) {
        const av = b.angularVelocity;
        const speed = av.length();
        if (speed > this._maxAngularVelocity) {
          const scale = this._maxAngularVelocity / speed;
          av.scale(scale, av);
        }
      }
    }
  }
}
