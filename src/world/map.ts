import * as THREE from 'three';

/** Axis-aligned box used for collisions (XZ only; obstacles are full-height). */
export interface Collider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface MapData {
  colliders: Collider[];
  /** Half-size of the playable square, metres. */
  bounds: number;
}

interface BoxSpec {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: number;
}

/**
 * Test range: flat ground, scattered low-poly crates and walls. A placeholder
 * for the real map (which will get roads, buildings and capture points later).
 */
const BOXES: BoxSpec[] = [
  // Cover line in the middle
  { x: -6, z: 0, w: 3, h: 1.1, d: 1.2, color: 0x5b5f4a },
  { x: -2, z: 0, w: 1.2, h: 1.1, d: 3, color: 0x5b5f4a },
  { x: 2.5, z: -1, w: 3, h: 1.4, d: 1.2, color: 0x4e5340 },
  { x: 7, z: -1, w: 2.4, h: 1.0, d: 2.4, color: 0x4e5340 },
  // Containers
  { x: -12, z: -6, w: 6, h: 2.6, d: 2.5, color: 0x3d4a3a },
  { x: 12, z: -8, w: 2.5, h: 2.6, d: 6, color: 0x5a3d2e },
  { x: 0, z: -14, w: 6, h: 2.6, d: 2.5, color: 0x3a4455 },
  // Low walls
  { x: -18, z: 6, w: 8, h: 1.8, d: 0.6, color: 0x6e6b5e },
  { x: 16, z: 4, w: 0.6, h: 1.8, d: 10, color: 0x6e6b5e },
  { x: -4, z: 12, w: 10, h: 1.5, d: 0.6, color: 0x6e6b5e },
  // Scattered crates
  { x: -9, z: 9, w: 1.2, h: 1.2, d: 1.2, color: 0x7a6a4a },
  { x: 6, z: 11, w: 1.2, h: 1.2, d: 1.2, color: 0x7a6a4a },
  { x: 9, z: 13, w: 1.2, h: 0.9, d: 1.2, color: 0x7a6a4a },
  { x: -15, z: -18, w: 2, h: 2, d: 2, color: 0x6b5a3f },
  { x: 20, z: -20, w: 2, h: 2.4, d: 2, color: 0x6b5a3f },
];

export function buildMap(scene: THREE.Scene): MapData {
  const bounds = 60;

  // Ground: a single large plane with a soft procedural colour variation.
  const groundCanvas = document.createElement('canvas');
  groundCanvas.width = 256;
  groundCanvas.height = 256;
  const g = groundCanvas.getContext('2d');
  if (g) {
    g.fillStyle = '#6d6a4f';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const v = 80 + Math.floor(Math.random() * 60);
      g.fillStyle = `rgba(${v},${v - 8},${v - 30},0.18)`;
      const s = 2 + Math.random() * 6;
      g.fillRect(Math.random() * 256, Math.random() * 256, s, s);
    }
  }
  const groundTex = new THREE.CanvasTexture(groundCanvas);
  groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping;
  groundTex.repeat.set(bounds / 6, bounds / 6);
  groundTex.colorSpace = THREE.SRGBColorSpace;

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(bounds * 2, bounds * 2),
    new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1, metalness: 0 }),
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  // Shared geometry for all boxes (cheap: one geometry, one draw per box).
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const colliders: Collider[] = [];

  for (const b of BOXES) {
    const mat = new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.9, metalness: 0.05 });
    const mesh = new THREE.Mesh(unitBox, mat);
    mesh.scale.set(b.w, b.h, b.d);
    mesh.position.set(b.x, b.h / 2, b.z);
    scene.add(mesh);
    colliders.push({
      minX: b.x - b.w / 2,
      maxX: b.x + b.w / 2,
      minZ: b.z - b.d / 2,
      maxZ: b.z + b.d / 2,
    });
  }

  return { colliders, bounds };
}
