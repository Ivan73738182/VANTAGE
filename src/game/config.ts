/**
 * All tunable numbers live here. Hand/rifle offsets are the ones most likely
 * to need a tweak after the first run on a real phone.
 *
 * Units: 1 unit = 1 metre.
 */
export const CONFIG = {
  /** Fixed physics/logic step, seconds. Rendering is decoupled from it. */
  fixedStep: 1 / 60,
  /** Cap on devicePixelRatio: keeps mid-range phones smooth. */
  maxPixelRatio: 1.5,
  fov: 68,
  nearPlane: 0.02,
  farPlane: 400,

  player: {
    radius: 0.4,
    eyeStand: 1.65,
    eyeCrouch: 1.0,
    walkSpeed: 3.6,
    sprintSpeed: 6.2,
    crouchSpeedFactor: 0.5,
    jumpVelocity: 4.6,
    gravity: 16,
    /** How quickly horizontal velocity follows input (1/s). */
    accel: 12,
    startPosition: { x: 0, z: 9 },
  },

  look: {
    /** Radians per CSS pixel of finger / mouse movement. */
    sensitivity: 0.0042,
    invertY: false,
    maxPitch: 1.45,
  },

  weapon: {
    name: 'AK',
    fireInterval: 0.11,
    magSize: 30,
    reserve: 90,
    /** Rifle length in metres (model is normalised to this along its barrel axis). */
    rifleLength: 0.9,
  },

  /**
   * First-person hands. The hands model has its sleeves along local +X and
   * its two hands pointing toward -X. The rotation below turns the sleeves
   * toward the camera ("рукавами к экрану").
   */
  viewModel: {
    hands: {
      /** Length of the arms along the model's sleeve axis, metres. */
      length: 0.62,
      // Sleeves end near the bottom corners, hands reach forward into the view.
      position: [0.0, -0.34, -0.62] as const,
      rotation: [0.0, -Math.PI / 2, 0.0] as const,
    },
    rifle: {
      // Turned so the barrel points left-forward: the handguard sits under the
      // left hand and the grip under the right hand (as in the reference photos).
      position: [0.1, -0.26, -0.62] as const,
      rotation: [0.0, 0.4, 0.0] as const,
    },
    /** Movement sway / bob amplitudes. */
    bobX: 0.012,
    bobY: 0.016,
    /** Recoil kick applied per shot. */
    recoilBack: 0.035,
    recoilRot: 0.07,
    /** Muzzle flash lifetime, seconds. */
    flashTime: 0.05,
  },

  soldiers: {
    /** Real-world height the normalised soldier models are scaled to. */
    height: 1.8,
  },
} as const;
