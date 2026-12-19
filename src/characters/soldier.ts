import * as THREE from 'three';
import { CONFIG } from '../game/config';
import { prepareCharacter } from '../assets/loader';
import type { Team } from '../team/teams';

/**
 * A soldier in the world.
 *
 * The source models have NO skeleton and NO animation clips (checked in the GLB
 * files), so this class does not play skeletal animation. It applies a whole-body
 * procedural motion (idle breathing, step bob, slight sway) on top of the static mesh.
 * Real limb animation needs a rigged model; until then, this is the honest fallback.
 */
export class Soldier {
  readonly root = new THREE.Group();
  readonly team: Team;
  private readonly body: THREE.Group;
  private phase: number;

  constructor(template: THREE.Group, team: Team, x: number, z: number, yaw: number) {
    this.team = team;
    this.body = prepareCharacter(template, CONFIG.soldiers.height);
    this.root.add(this.body);
    this.root.position.set(x, 0, z);
    this.root.rotation.y = yaw;
    this.phase = Math.random() * Math.PI * 2;
  }

  /** Procedural motion. `moving01` is 0 when standing and 1 at full run. */
  update(dt: number, moving01: number): void {
    this.phase += dt * (2.2 + 6 * moving01);
    const breathe = Math.sin(this.phase * 0.5) * 0.004;
    const step = Math.abs(Math.sin(this.phase)) * 0.035 * moving01;
    this.body.position.y = breathe + step;
    this.body.rotation.z = Math.sin(this.phase) * 0.02 * moving01;
  }

  dispose(): void {
    this.root.removeFromParent();
  }
}
