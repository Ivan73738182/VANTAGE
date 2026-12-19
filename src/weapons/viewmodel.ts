import * as THREE from 'three';
import { CONFIG } from '../game/config';
import { buildHands, type HandRig } from './hands';

/** tan(fov / 2): turns a screen position into a view-space offset. */
const TAN_HALF_FOV = Math.tan((CONFIG.fov * Math.PI) / 360);

/**
 * First-person view model: the player's hands (sleeves toward the screen, each
 * hand skinned to its fingers) and the rifle. Both sit in one group, so sway,
 * bob and recoil move them together and they never separate.
 *
 * The grip is set on screen (see CONFIG.viewModel): the left hand on the
 * handguard, the right hand on the pistol grip. The rifle's axis follows from
 * those two points.
 */
export class ViewModel {
  /** Attached to the camera. */
  readonly root = new THREE.Group();
  private readonly gun = new THREE.Group();
  private readonly rifle: THREE.Group;
  private readonly hands: { readonly left: HandRig; readonly right: HandRig };

  private readonly flash: THREE.Mesh;
  private flashTimer = 0;
  private recoil = 0;
  private phase = 0;
  private bobAmount = 0;

  constructor(camera: THREE.PerspectiveCamera, handsSource: THREE.Group, rifle: THREE.Group) {
    camera.add(this.root);
    this.root.add(this.gun);
    this.rifle = rifle;
    this.hands = buildHands(handsSource, CONFIG.viewModel.gripCurl, CONFIG.viewModel.palmLift);
    this.gun.add(this.hands.left.group, this.hands.right.group, this.rifle);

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

    this.setAspect(camera.aspect);
  }

  /** Re-places the grip for a screen aspect ratio. Call on every resize. */
  setAspect(aspect: number): void {
    const vm = CONFIG.viewModel;
    const left = screenPoint(vm.leftHand.ndc, vm.leftHand.depth, aspect);
    const right = screenPoint(vm.rightHand.ndc, vm.rightHand.depth, aspect);

    // Rifle frame: local -Z is the barrel, pointing from the grip toward the handguard.
    const zAxis = new THREE.Vector3().subVectors(right, left).normalize();
    const xAxis = new THREE.Vector3(0, 1, 0).cross(zAxis).normalize();
    const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis);
    this.rifle.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));
    this.rifle.position.copy(right).addScaledVector(zAxis, -vm.gripZ);

    placeHand(this.hands.left, left, vm.leftHand.arm, vm.handScale);
    placeHand(this.hands.right, right, vm.rightHand.arm, vm.handScale);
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

    // One transform for the whole weapon: hands and rifle move and kick together.
    this.gun.position.set(bobX, -bobY + breathe, this.recoil * vm.recoilBack);
    this.gun.rotation.x = this.recoil * vm.recoilRot;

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

/** A point `depth` metres in front of the camera, at a screen position (NDC). */
function screenPoint(ndc: readonly [number, number], depth: number, aspect: number): THREE.Vector3 {
  return new THREE.Vector3(ndc[0] * TAN_HALF_FOV * aspect * depth, ndc[1] * TAN_HALF_FOV * depth, -depth);
}

/**
 * Model turn that stands the hand up: model +X (forearm) becomes view +Z, toward
 * the player; model -Y (palm side) becomes view +Y, palm up.
 */
const BASE_TURN = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, -Math.PI / 2, 0, 'YXZ'));
/** The straightened forearm runs along model +X, which BASE_TURN puts on view +Z. */
const FOREARM_AXIS = new THREE.Vector3(0, 0, 1);

/**
 * Aims one hand: the forearm runs along `arm` (view space, toward the player), the
 * palm keeps facing up as far as that allows, and the palm anchor sits on `target`.
 */
function placeHand(rig: HandRig, target: THREE.Vector3, arm: readonly [number, number, number], scale: number): void {
  const aim = new THREE.Quaternion().setFromUnitVectors(
    FOREARM_AXIS,
    new THREE.Vector3(arm[0], arm[1], arm[2]).normalize(),
  );
  rig.group.quaternion.copy(aim).multiply(BASE_TURN);
  rig.group.scale.setScalar(scale);
  rig.group.position.set(0, 0, 0);
  rig.group.updateMatrix();
  const anchorInView = rig.anchor.clone().applyMatrix4(rig.group.matrix);
  rig.group.position.copy(target).sub(anchorInView);
}
