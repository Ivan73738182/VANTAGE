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
   * First-person view model, as in the reference screenshots: the left hand
   * holds the handguard, the right hand holds the pistol grip.
   *
   * The two grip points are given as screen positions (NDC: x and y from -1 to 1,
   * 0 is the centre, y up) plus a distance from the camera. Because the screen
   * position is kept, the weapon stays where it is on any phone's aspect ratio.
   */
  viewModel: {
    /** Scale of the raw hand model (its units are not metres). */
    handScale: 0.7,
    /** How far each finger bends while gripping, radians (about 50 degrees). */
    gripCurl: 0.9,
    /** The palm rests this far above the knuckles, metres. */
    palmLift: 0.03,
    /**
     * Left hand on the handguard. `arm` is the direction of the sleeve from the
     * wrist, in view space (x right, y up, z toward the player): the sleeve runs
     * down the screen toward the player, as in the reference.
     */
    leftHand: { ndc: [0.14, -0.4] as const, depth: 0.72, arm: [-0.6, -0.5, 0.6] as const },
    /** Right hand on the pistol grip, sleeve running out to the lower right. */
    rightHand: { ndc: [0.36, -0.72] as const, depth: 0.52, arm: [0.9, -0.3, 0.3] as const },
    /** Where along the rifle (from its centre, metres) the right hand grips. */
    gripZ: 0.12,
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
