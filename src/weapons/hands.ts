import * as THREE from 'three';

/**
 * Skinned player hands.
 *
 * The hand model is one static mesh: two arms, each ending in a hand. It is split
 * into a left and a right half by the sign of Z, and each half gets a skeleton:
 * a root bone, then for every finger a knuckle bone and a middle bone hanging
 * from it. Each vertex is weighted to the finger it lies on (by its distance to
 * the finger's centre line), so bending a bone curls that finger while the palm
 * and the sleeve stay put.
 *
 * Vertices keep the raw model's coordinates; the caller places each half with
 * its group transform.
 */

/** A finger's centre line in raw model space: y = ay + by*x, z = az + bz*x. */
interface Finger {
  readonly ay: number;
  readonly by: number;
  readonly az: number;
  readonly bz: number;
  /** Fingertip position along X. */
  readonly tipX: number;
}

/** Fingers start on this knuckle line and run toward -X. */
const KNUCKLE_X = -0.15;
/** How far a finger's influence reaches sideways, metres. */
const FINGER_SIGMA = 0.024;

// Finger lines fitted to the hand model's vertex clusters.
const LEFT_FINGERS: readonly Finger[] = [
  { ay: 0.13824, by: -0.00257, az: 0.06752, bz: 0.08255, tipX: -0.3052 },
  { ay: 0.18166, by: 0.20875, az: 0.10988, bz: 0.06907, tipX: -0.3179 },
  { ay: 0.16202, by: 0.18313, az: 0.1672, bz: 0.12164, tipX: -0.3237 },
  { ay: 0.07693, by: -0.03025, az: 0.23674, bz: 0.24333, tipX: -0.2461 },
  { ay: 0.11047, by: 0.27766, az: 0.29176, bz: 0.40801, tipX: -0.27 },
];
const RIGHT_FINGERS: readonly Finger[] = [
  { ay: 0.07576, by: 0.48585, az: -0.33239, bz: 0.11999, tipX: -0.2207 },
  { ay: 0.153, by: 0.89427, az: -0.27697, bz: 0.27138, tipX: -0.2349 },
  { ay: 0.08954, by: 0.24988, az: -0.32799, bz: -0.12412, tipX: -0.3067 },
  { ay: 0.11444, by: 0.29119, az: -0.2524, bz: -0.02915, tipX: -0.2998 },
  { ay: 0.06497, by: 0.03808, az: -0.21075, bz: -0.03303, tipX: -0.2705 },
];

/** One forearm: its wrist pivot and the chord to the sleeve's far end, both in raw model space. */
interface Forearm {
  readonly pivot: readonly [number, number, number];
  readonly chord: readonly [number, number, number];
}

/**
 * The sleeves bend in the model: about 37 degrees on the left, 22 on the right.
 * Each forearm is straightened about its wrist (see straightenForearm), so the
 * sleeve can be aimed. Measured from the model's vertices.
 */
const LEFT_FOREARM: Forearm = { pivot: [0, 0.022, 0.199], chord: [0.801, -0.365, 0.474] };
const RIGHT_FOREARM: Forearm = { pivot: [0, -0.025, -0.304], chord: [0.927, -0.297, -0.227] };

/** One finished hand: a group to place, the palm anchor, and the finger curl. */
export interface HandRig {
  /** Holds the skinned half-hand. The view model sets its transform. */
  readonly group: THREE.Group;
  /** Point on the palm, in raw model space, that rests on the rifle. */
  readonly anchor: THREE.Vector3;
  /** Bends every finger by `angle` radians about its joints. Positive closes the hand. */
  setCurl(angle: number): void;
}

/** Builds the left and right hand from the hand model. The source is not modified. */
export function buildHands(
  source: THREE.Group,
  curl: number,
  palmLift: number,
): { left: HandRig; right: HandRig } {
  const mesh = findMesh(source);
  const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  return {
    left: buildHalf(mesh.geometry, material, 1, LEFT_FINGERS, LEFT_FOREARM, curl, palmLift),
    right: buildHalf(mesh.geometry, material, -1, RIGHT_FINGERS, RIGHT_FOREARM, curl, palmLift),
  };
}

function buildHalf(
  source: THREE.BufferGeometry,
  material: THREE.Material,
  sign: 1 | -1,
  fingers: readonly Finger[],
  forearm: Forearm,
  curl: number,
  palmLift: number,
): HandRig {
  const geometry = extractSide(source, sign);
  const positions = geometry.getAttribute('position') as THREE.BufferAttribute;

  // Bones: a root at the origin. Each finger has a knuckle bone, and a middle bone hanging from it.
  const root = new THREE.Bone();
  const bones: THREE.Bone[] = [root];
  const anchor = new THREE.Vector3();
  for (const finger of fingers) {
    const knuckle = pivotOnFinger(finger, KNUCKLE_X);
    const middle = pivotOnFinger(finger, (KNUCKLE_X + finger.tipX) / 2);
    const kBone = new THREE.Bone();
    const mBone = new THREE.Bone();
    kBone.position.copy(knuckle);
    mBone.position.copy(middle).sub(knuckle); // relative to the knuckle bone
    root.add(kBone);
    kBone.add(mBone);
    bones.push(kBone, mBone);
    anchor.add(knuckle);
  }
  anchor.multiplyScalar(1 / fingers.length);
  anchor.y -= palmLift; // the palm side is -Y in model space

  // Skin weights, computed once from the rest pose.
  const count = positions.count;
  const skinIndex = new Uint16Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  const weights = new Float64Array(bones.length);
  const near = new Float64Array(fingers.length);
  for (let i = 0; i < count; i++) {
    weightVertex(positions.getX(i), positions.getY(i), positions.getZ(i), fingers, weights, near);
    keepStrongest4(weights, skinIndex, skinWeight, i * 4);
  }
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
  // The weights above were taken from the bent model; straightening only moves the sleeve.
  straightenForearm(geometry, forearm);

  // Bind while the mesh is still at the identity, so the rest pose is the model's own space.
  // The mesh is moved later through its parent group; three.js keeps the skin attached.
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.add(root);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.frustumCulled = false;

  const group = new THREE.Group();
  group.add(mesh);

  const rig: HandRig = {
    group,
    anchor,
    setCurl(angle: number): void {
      for (let f = 0; f < fingers.length; f++) {
        bones[1 + 2 * f].rotation.z = angle;
        bones[2 + 2 * f].rotation.z = angle;
      }
    },
  };
  rig.setCurl(curl);
  return rig;
}

/** The finger's centre line at position x, as a point. */
function pivotOnFinger(finger: Finger, x: number): THREE.Vector3 {
  return new THREE.Vector3(x, finger.ay + finger.by * x, finger.az + finger.bz * x);
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * Bone weights of one vertex, written into `w`: bone 0 is the root, then the
 * knuckle and middle bone of each finger. `near` is scratch space, one slot per finger.
 */
function weightVertex(
  x: number,
  y: number,
  z: number,
  fingers: readonly Finger[],
  w: Float64Array,
  near: Float64Array,
): void {
  const toRoot = smoothstep(KNUCKLE_X - 0.03, KNUCKLE_X + 0.03, x);
  w.fill(0);
  w[0] = toRoot;

  // Closeness to each finger's centre line. Soft, so neighbouring fingers blend.
  let total = 0;
  for (let f = 0; f < fingers.length; f++) {
    const finger = fingers[f];
    const dy = y - (finger.ay + finger.by * x);
    const dz = z - (finger.az + finger.bz * x);
    near[f] = Math.exp(-((Math.hypot(dy, dz) / FINGER_SIGMA) ** 2)) + 1e-9;
    total += near[f];
  }

  for (let f = 0; f < fingers.length; f++) {
    const part = ((1 - toRoot) * near[f]) / total;
    // 0 at the knuckle line, 1 at the tip: the knuckle bone moves the base, the middle bone the tip.
    const along = Math.min(1, Math.max(0, (KNUCKLE_X - x) / (KNUCKLE_X - fingers[f].tipX)));
    const toKnuckle = 1 - smoothstep(0.35, 0.65, along);
    w[1 + 2 * f] = part * toKnuckle;
    w[2 + 2 * f] = part * (1 - toKnuckle);
  }
}

/** The GPU takes at most four bones per vertex: keep the four strongest and renormalise. */
function keepStrongest4(w: Float64Array, indexOut: Uint16Array, weightOut: Float32Array, at: number): void {
  let total = 0;
  for (let k = 0; k < 4; k++) {
    let best = 0;
    for (let b = 1; b < w.length; b++) {
      if (w[b] > w[best]) best = b;
    }
    indexOut[at + k] = best;
    weightOut[at + k] = w[best];
    total += w[best];
    w[best] = -1; // taken
  }
  if (total > 0) {
    for (let k = 0; k < 4; k++) weightOut[at + k] /= total;
  }
}

/**
 * Straightens one forearm about its wrist pivot, so its centre line runs along +X.
 * The turn fades in over the wrist (x from -0.04 to 0.04), so the hand itself does
 * not move. Normals turn with the same rotation.
 */
function straightenForearm(geometry: THREE.BufferGeometry, forearm: Forearm): void {
  const pivot = new THREE.Vector3(forearm.pivot[0], forearm.pivot[1], forearm.pivot[2]);
  const chord = new THREE.Vector3(forearm.chord[0], forearm.chord[1], forearm.chord[2]).normalize();
  const turn = new THREE.Quaternion().setFromUnitVectors(chord, new THREE.Vector3(1, 0, 0));

  const pos = geometry.getAttribute('position') as THREE.BufferAttribute;
  const nrm = geometry.getAttribute('normal') as THREE.BufferAttribute | undefined;
  const p = new THREE.Vector3();
  const turned = new THREE.Vector3();
  const n = new THREE.Vector3();
  const nTurned = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const w = smoothstep(-0.04, 0.04, pos.getX(i));
    if (w === 0) continue;
    p.fromBufferAttribute(pos, i);
    turned.copy(p).sub(pivot).applyQuaternion(turn).add(pivot);
    p.lerp(turned, w);
    pos.setXYZ(i, p.x, p.y, p.z);
    if (nrm) {
      n.fromBufferAttribute(nrm, i);
      nTurned.copy(n).applyQuaternion(turn);
      n.lerp(nTurned, w).normalize();
      nrm.setXYZ(i, n.x, n.y, n.z);
    }
  }
  pos.needsUpdate = true;
  if (nrm) nrm.needsUpdate = true;
}

/** Copies the triangles that lie on one side of the model (sign of Z) into a new geometry. */
function extractSide(source: THREE.BufferGeometry, sign: 1 | -1): THREE.BufferGeometry {
  const pos = source.getAttribute('position') as THREE.BufferAttribute;
  const index = source.getIndex();
  const triangleCount = index ? index.count / 3 : pos.count / 3;
  const vertexAt = (k: number): number => (index ? index.getX(k) : k);
  const onSide = (v: number): boolean => sign * pos.getZ(v) > 0;

  const newIndexOf = new Int32Array(pos.count).fill(-1);
  const sourceOf: number[] = []; // new vertex -> source vertex
  const indices: number[] = [];
  for (let t = 0; t < triangleCount; t++) {
    const tri = [vertexAt(3 * t), vertexAt(3 * t + 1), vertexAt(3 * t + 2)];
    if (!tri.every(onSide)) continue;
    for (const v of tri) {
      if (newIndexOf[v] < 0) {
        newIndexOf[v] = sourceOf.length;
        sourceOf.push(v);
      }
      indices.push(newIndexOf[v]);
    }
  }

  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv'] as const) {
    const attr = source.getAttribute(name) as THREE.BufferAttribute | undefined;
    if (!attr) continue;
    const size = attr.itemSize;
    const values = new Float32Array(sourceOf.length * size);
    sourceOf.forEach((v, n) => {
      for (let k = 0; k < size; k++) values[n * size + k] = attr.getComponent(v, k);
    });
    out.setAttribute(name, new THREE.BufferAttribute(values, size));
  }
  out.setIndex(indices);
  if (!out.getAttribute('normal')) out.computeVertexNormals();
  return out;
}

function findMesh(root: THREE.Object3D): THREE.Mesh {
  const found: THREE.Mesh[] = [];
  root.traverse((obj: THREE.Object3D) => {
    if ((obj as THREE.Mesh).isMesh) found.push(obj as THREE.Mesh);
  });
  if (found.length === 0) throw new Error('Hand model has no mesh');
  return found[0];
}
