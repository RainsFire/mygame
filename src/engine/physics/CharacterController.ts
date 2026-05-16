import * as CANNON from 'cannon-es';
import { PhysicsWorld } from './PhysicsWorld.js';

export interface CharacterControllerConfig {
  maxSpeed?: number;
  acceleration?: number;
  deceleration?: number;
  jumpForce?: number;
  airControl?: number;
  position?: [number, number, number];
  stepHeight?: number;
  slopeLimit?: number;
  capsuleRadius?: number;
  capsuleHeight?: number;
}

export interface CharacterControllerState {
  isGrounded: boolean;
  currentSpeed: number;
  isJumping: boolean;
  moveDirection: [number, number, number];
  groundNormal: [number, number, number] | null;
}

export class CharacterController {
  readonly body;
  private world: PhysicsWorld;
  private maxSpeed: number;
  private acceleration: number;
  private deceleration: number;
  private jumpForce: number;
  private airControl: number;
  private stepHeight: number;
  private slopeLimit: number; // in degrees
  private capsuleRadius: number;
  private capsuleHeight: number;
  private moveDir: [number, number, number] = [0, 0, 0];
  private _isGrounded = false;
  private _isJumping = false;
  private _groundNormal: [number, number, number] | null = null;

  get isGrounded() { return this._isGrounded; }
  get groundNormal() { return this._groundNormal; }

  constructor(world: PhysicsWorld, config?: CharacterControllerConfig) {
    this.world = world;
    this.maxSpeed = config?.maxSpeed ?? 5;
    this.acceleration = config?.acceleration ?? 20;
    this.deceleration = config?.deceleration ?? 10;
    this.jumpForce = config?.jumpForce ?? 8;
    this.airControl = config?.airControl ?? 0.3;
    this.stepHeight = config?.stepHeight ?? 0.3;
    this.slopeLimit = config?.slopeLimit ?? 45;
    this.capsuleRadius = config?.capsuleRadius ?? 0.3;
    this.capsuleHeight = config?.capsuleHeight ?? 1.5;

    this.body = world.createBody({
      mass: 1,
      position: config?.position ?? [0, 1, 0],
      shape: { type: 'capsule', radius: this.capsuleRadius, height: this.capsuleHeight },
      fixedRotation: true,
      linearDamping: 0.05,
    });
  }

  move(direction: [number, number, number]): void {
    this.moveDir = direction;
  }

  stop(): void {
    this.moveDir = [0, 0, 0];
  }

  jump(): void {
    if (!this._isGrounded) return;
    this.body._body.velocity.y = this.jumpForce;
    this._isJumping = true;
  }

  update(_dt: number): void {
    const b = this.body._body;
    const pos = b.position;

    // Raycast ground check
    const groundCheckDist = this.capsuleHeight / 2 + this.capsuleRadius + 0.1;
    const from: [number, number, number] = [pos.x, pos.y, pos.z];
    const to: [number, number, number] = [pos.x, pos.y - groundCheckDist, pos.z];

    const hit = this.world.raycast(from, to, this.body);
    this._isGrounded = hit !== null && b.velocity.y <= 0.01;

    if (this._isGrounded) {
      this._isJumping = false;
      // Extract ground normal from raycast
      if (hit) {
        this._groundNormal = hit.point;
      }
      // Check slope limit
      if (this._groundNormal) {
        const slopeAngle = Math.atan2(this._groundNormal[0], this._groundNormal[1]) * 180 / Math.PI;
        if (Math.abs(slopeAngle) > this.slopeLimit) {
          this._isGrounded = false;
        }
      }
    } else {
      this._groundNormal = null;
    }

    // Step height: auto-step up small obstacles
    if (this._isGrounded && this.moveDir[0] !== 0 || this.moveDir[2] !== 0) {
      const [mx, , mz] = this.moveDir;
      const stepFrom: [number, number, number] = [pos.x + mx * 0.5, pos.y, pos.z + mz * 0.5];
      const stepTo: [number, number, number] = [stepFrom[0], stepFrom[1] - this.stepHeight - 0.1, stepFrom[2]];
      const stepHit = this.world.raycast(stepFrom, stepTo);
      if (stepHit && stepHit.point[1] > pos.y - this.stepHeight) {
        // Step up
        b.position.y = stepHit.point[1] + groundCheckDist;
      }
    }

    const control = this._isGrounded ? 1 : this.airControl;

    // Apply movement force
    const [mx, , mz] = this.moveDir;
    const targetVx = mx * this.maxSpeed;
    const targetVz = mz * this.maxSpeed;

    if (mx !== 0 || mz !== 0) {
      const fx = (targetVx - b.velocity.x) * this.acceleration * control;
      const fz = (targetVz - b.velocity.z) * this.acceleration * control;
      b.applyForce(new CANNON.Vec3(fx, 0, fz));
    } else if (this._isGrounded) {
      // Decelerate
      const fx = -b.velocity.x * this.deceleration;
      const fz = -b.velocity.z * this.deceleration;
      b.applyForce(new CANNON.Vec3(fx, 0, fz));
    }
  }

  getState(): CharacterControllerState {
    const b = this.body._body;
    const speed = Math.sqrt(b.velocity.x * b.velocity.x + b.velocity.z * b.velocity.z);
    return {
      isGrounded: this._isGrounded,
      currentSpeed: speed,
      isJumping: this._isJumping,
      moveDirection: [...this.moveDir] as [number, number, number],
      groundNormal: this._groundNormal ? [...this._groundNormal] as [number, number, number] : null,
    };
  }
}