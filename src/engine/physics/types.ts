// --- Physics Enums ---

export enum PhysicsBodyType {
  DYNAMIC = 1,
  STATIC = 2,
  KINEMATIC = 4,
}

export enum PhysicsShapeType {
  BOX = 'box',
  SPHERE = 'sphere',
  CAPSULE = 'capsule',
  CYLINDER = 'cylinder',
  CONVEX = 'convex',
  TRIMESH = 'trimesh',
}

export enum PhysicsBodyState {
  AWAKE = 0,
  SLEEPY = 1,
  SLEEPING = 2,
}

export enum ConstraintType {
  ROPE = 'rope',
  SPRING = 'spring',
  HINGE = 'hinge',
  DISTANCE = 'distance',
  LOCK = 'lock',
  POINT_TO_POINT = 'pointToPoint',
}

export enum CollisionEventType {
  START = 'start',
  STAY = 'stay',
  END = 'end',
}

// --- Config ---

export interface ShapeConfig {
  type: PhysicsShapeType;
  size?: [number, number, number];
  radius?: number;
  height?: number;
  offset?: [number, number, number];
}

export interface PhysicsConfig {
  type?: PhysicsBodyType;
  shape?: PhysicsShapeType | ShapeConfig[];
  mass?: number;
  friction?: number;
  restitution?: number;
  collisionGroup?: number;
  collisionMask?: number;
  isSensor?: boolean;
  fixedRotation?: boolean;
  character?: boolean;
  ccd?: boolean;
  material?: string;
  linearDamping?: number;
  angularDamping?: number;
  surfaceVelocity?: [number, number, number];
}

export interface PhysicsWorldConfig {
  enabled?: boolean;
  gravity?: [number, number, number];
  timeScale?: number;
  substeps?: number;
  fixedTimestep?: number;
  maxVelocity?: number;
  maxAngularVelocity?: number;
}

export interface ConstraintConfig {
  type: ConstraintType;
  bodyA: string;
  bodyB?: string;
  pivotA?: [number, number, number];
  pivotB?: [number, number, number];
  axisA?: [number, number, number];
  axisB?: [number, number, number];
  maxLength?: number;
  stiffness?: number;
  damping?: number;
  limits?: { min: number; max: number };
}

export interface BuoyancyZoneConfig {
  position: [number, number, number];
  size: [number, number, number];
  waterLevel: number;
  waterDensity?: number;
  waterDrag?: number;
  flowDirection?: [number, number, number];
  flowStrength?: number;
}

export interface ForceZoneConfig {
  position: [number, number, number];
  size?: [number, number, number];
  radius?: number;
  force: [number, number, number];
  type: 'wind' | 'current' | 'updraft' | 'magnet';
  strength?: number;
  falloff?: 'constant' | 'linear' | 'inverse' | 'inverse_square';
  collisionMask?: number;
}

export interface ExplosionConfig {
  position: [number, number, number];
  radius: number;
  force: number;
  falloff?: 'linear' | 'inverse' | 'inverse_square';
  upwardBias?: number;
}

// --- State ---

export interface RigidBodyState {
  id: string;
  entityId: number;
  bodyType: PhysicsBodyType;
  bodyState: PhysicsBodyState;
  velocity: [number, number, number];
  angularVelocity: [number, number, number];
  prevPosition: [number, number, number];
  currPosition: [number, number, number];
  prevRotation: [number, number, number, number];
  currRotation: [number, number, number, number];
  collisionGroup: number;
  collisionMask: number;
}

export interface ConstraintState {
  id: string;
  type: ConstraintType;
  bodyA: RigidBodyState;
  bodyB: RigidBodyState | null;
  active: boolean;
  tension: number;
  breakingForce?: number;
}

export interface BuoyancyZoneState {
  id: string;
  position: [number, number, number];
  size: [number, number, number];
  waterLevel: number;
  bodiesInside: RigidBodyState[];
  flowDirection: [number, number, number];
  active: boolean;
}

export interface ForceZoneState {
  id: string;
  position: [number, number, number];
  size: [number, number, number] | null;
  radius: number | null;
  force: [number, number, number];
  type: 'wind' | 'current' | 'updraft' | 'magnet';
  bodiesInside: RigidBodyState[];
  active: boolean;
}

export interface PhysicsWorldState {
  gravity: [number, number, number];
  bodies: RigidBodyState[];
  constraints: ConstraintState[];
  accumulator: number;
  isPaused: boolean;
  timeScale: number;
  fixedTimestep: number;
  substeps: number;
}

// --- Events ---

export interface ContactInfo {
  point: [number, number, number];
  normal: [number, number, number];
  depth: number;
}

export interface CollisionEvent {
  type: CollisionEventType;
  bodyA: RigidBodyState;
  bodyB: RigidBodyState;
  contact?: ContactInfo;
  impactVelocity: number;
}

export interface ConstraintBrokenEvent {
  constraintId: string;
  type: ConstraintType;
  tension: number;
  bodyA: RigidBodyState;
  bodyB: RigidBodyState | null;
}
