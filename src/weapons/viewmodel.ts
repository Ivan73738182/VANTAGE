import * as THREE from 'three';
import { CONFIG } from '../game/config';

/**
 * First-person view model: the player's hands (sleeves toward the screen) and
 * the rifle, both attached to the camera. Sway, bob, recoil and muzzle flash are
 * procedural. The rifle is one shared model for both teams.
 *
 * Offsets live in CONFIG.viewModel, so positions can be tuned without touching logic.
 */
export class ViewModel {
  readonly root = new THREE.Group();
  readonly hands: THREE.Group;
  readonly rifle: THREE.Group;

  private readonly handsBase = new THREE.Vector3(...CONFIG.viewModel.hands.position);
  private readonly rifleBase = new THREE.Vector3(...CONFIG.viewModel.rifle.position);
  private readonly rifleBaseRot = new THREE.Euler(...CONFIG.viewModel.rifle.rotation);

  private readonly flash: THREE.Mesh;
  private flashTimer = 0;
  private recoil = 0;
  private phase = 0;
  private bobAmount = 0;

  constructor(camera: THREE.Camera, hands: THREE.Group, rifle: THREE.Group) {
    camera.add(this.root);
    this.hands = hands;
    this.rifle = rifle;

    this.hands.position.copy(this.handsBase);
    this.hands.rotation.set(...CONFIG.viewModel.hands.rotation);
    this.rifle.position.copy(this.rifleBase);
    this.rifle.rotation.copy(this.rifleBaseRot);
    this.root.add(this.hands, this.rifle);

    // Muzzle flash: a small additive quad at the muzzle, facing the camera.
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffc070,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), flashMat);
    // The barrel points toward -Z in the rifle's local space.
    this.flash.position.set(0, 0.02, -CONFIG.weapon.rifleLength / 2 - 0.02);
    this.flash.visible = false;
    this.rifle.add(this.flash);
  }

  /** Called on every fixed step. */
  update(dt: number, speed01: number, moving: boolean): void {
    const vm = CONFIG.viewModel;

    // Bob: follows the step rhythm while moving, eases out when standing still.
    this.phase += dt * (6 + 6 * speed01);
    const targetBob = moving ? speed01 : 0;
    this.bobAmount += (targetBob - this.bobAmount) * (1 - Math.exp(-8 * dt));
    const bobX = Math.sin(this.phase) * vm.bobX * this.bobAmount;
    const bobY = Math.abs(Math.cos(this.phase)) * vm.bobY * this.bobAmount;
    // Idle breathing so the view never looks frozen.
    const breathe = Math.sin(this.phase * 0.35) * 0.002;

    // Recoil decays back to rest.
    this.recoil = Math.max(0, this.recoil - dt * 9);
    const kick = this.recoil * vm.recoilBack;

    this.rifle.position.set(
      this.rifleBase.x + bobX,
      this.rifleBase.y - bobY + breathe,
      this.rifleBase.z + kick,
    );
    this.rifle.rotation.set(
      this.rifleBaseRot.x + this.recoil * vm.recoilRot,
      this.rifleBaseRot.y,
      this.rifleBaseRot.z,
    );

    // Hands follow the rifle with a little lag, so they read as holding it.
    this.hands.position.set(
      this.handsBase.x + bobX * 0.6,
      this.handsBase.y - bobY * 0.6 + breathe * 0.6,
      this.handsBase.z + kick * 0.4,
    );

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) this.flash.visible = false;
    }
  }

  /** Visual side of one shot: recoil and muzzle flash. */
  fireVisual(): void {
    this.recoil = 1;
    this.flashTimer = CONFIG.viewModel.flashTime;
    this.flash.visible = true;
    this.flash.rotation.z = Math.random() * Math.PI;
  }
}
