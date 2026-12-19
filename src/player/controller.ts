import * as THREE from 'three';
import { CONFIG } from '../game/config';
import type { Collider, MapData } from '../world/map';
import type { InputState } from '../input/input';

/**
 * First-person movement: ground-plane walking, gravity, jump, crouch, sprint,
 * and push-out collision against the map's boxes. Runs on the fixed step.
 */
export class PlayerController {
  readonly position = new THREE.Vector3(CONFIG.player.startPosition.x, 0, CONFIG.player.startPosition.z);
  /** Euler angles; yaw around Y, pitch around X. */
  yaw = 0; // yaw 0 looks down -Z, toward the test range
  pitch = 0;

  crouching = false;
  sprinting = false;
  moving = false;
  /** 0..1, how fast the player is moving right now (for view-model bob). */
  speed01 = 0;

  private velocity = new THREE.Vector3();
  private verticalVelocity = 0;
  private grounded = true;
  private eyeHeight: number = CONFIG.player.eyeStand;

  constructor(private readonly camera: THREE.PerspectiveCamera, private readonly map: MapData) {
    this.applyCamera();
  }

  update(dt: number, input: InputState): void {
    const p = CONFIG.player;

    // Look (already converted to pixels by the input layer, applied per step).
    if (input.lookDX !== 0 || input.lookDY !== 0) {
      this.yaw -= input.lookDX * CONFIG.look.sensitivity;
      const dir = CONFIG.look.invertY ? -1 : 1;
      this.pitch -= input.lookDY * CONFIG.look.sensitivity * dir;
      this.pitch = THREE.MathUtils.clamp(this.pitch, -CONFIG.look.maxPitch, CONFIG.look.maxPitch);
      input.lookDX = 0;
      input.lookDY = 0;
    }

    // Stance
    if (input.crouchToggle) {
      this.crouching = !this.crouching;
      input.crouchToggle = false;
    }
    this.sprinting = input.sprint && !this.crouching && input.moveMag > 0.2;

    // Desired horizontal direction in world space
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const wish = new THREE.Vector3()
      .addScaledVector(right, input.moveX)
      .addScaledVector(forward, input.moveY);
    if (wish.lengthSq() > 1) wish.normalize();

    let maxSpeed: number = p.walkSpeed;
    if (this.sprinting) maxSpeed = p.sprintSpeed;
    if (this.crouching) maxSpeed *= p.crouchSpeedFactor;
    const target = wish.multiplyScalar(maxSpeed);

    const k = 1 - Math.exp(-p.accel * dt);
    this.velocity.lerp(target, k);

    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;
    this.resolveCollisions();

    // Vertical
    if (input.jumpPressed && this.grounded && !this.crouching) {
      this.verticalVelocity = p.jumpVelocity;
      this.grounded = false;
    }
    input.jumpPressed = false;
    this.verticalVelocity -= p.gravity * dt;
    this.position.y += this.verticalVelocity * dt;
    if (this.position.y <= 0) {
      this.position.y = 0;
      this.verticalVelocity = 0;
      this.grounded = true;
    }

    // Eye height eases between stances
    const targetEye = this.crouching ? p.eyeCrouch : p.eyeStand;
    this.eyeHeight = THREE.MathUtils.lerp(this.eyeHeight, targetEye, 1 - Math.exp(-10 * dt));

    // Bounds
    const b = this.map.bounds - 1;
    this.position.x = THREE.MathUtils.clamp(this.position.x, -b, b);
    this.position.z = THREE.MathUtils.clamp(this.position.z, -b, b);

    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    this.moving = speed > 0.15;
    this.speed01 = THREE.MathUtils.clamp(speed / p.sprintSpeed, 0, 1);

    this.applyCamera();
  }

  /** Pushes the player's circle out of any box it overlaps (XZ). */
  private resolveCollisions(): void {
    const r = CONFIG.player.radius;
    for (const c of this.map.colliders) {
      this.pushOut(c, r);
    }
  }

  private pushOut(c: Collider, r: number): void {
    const px = this.position.x;
    const pz = this.position.z;
    const cx = THREE.MathUtils.clamp(px, c.minX, c.maxX);
    const cz = THREE.MathUtils.clamp(pz, c.minZ, c.maxZ);
    const dx = px - cx;
    const dz = pz - cz;
    const distSq = dx * dx + dz * dz;
    if (distSq >= r * r) return;

    if (distSq > 1e-8) {
      const dist = Math.sqrt(distSq);
      const push = (r - dist) / dist;
      this.position.x += dx * push;
      this.position.z += dz * push;
      return;
    }
    // Centre is inside the box: push out through the nearest face.
    const toMinX = px - c.minX;
    const toMaxX = c.maxX - px;
    const toMinZ = pz - c.minZ;
    const toMaxZ = c.maxZ - pz;
    const m = Math.min(toMinX, toMaxX, toMinZ, toMaxZ);
    if (m === toMinX) this.position.x = c.minX - r;
    else if (m === toMaxX) this.position.x = c.maxX + r;
    else if (m === toMinZ) this.position.z = c.minZ - r;
    else this.position.z = c.maxZ + r;
  }

  /** Puts the player back at the start point (used by RESTART). */
  reset(): void {
    this.position.set(CONFIG.player.startPosition.x, 0, CONFIG.player.startPosition.z);
    this.velocity.set(0, 0, 0);
    this.verticalVelocity = 0;
    this.grounded = true;
    this.crouching = false;
    this.yaw = 0;
    this.pitch = 0;
    this.applyCamera();
  }

  private applyCamera(): void {
    this.camera.position.set(this.position.x, this.position.y + this.eyeHeight, this.position.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
}
