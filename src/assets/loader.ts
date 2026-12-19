import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Loads GLB models once and caches the result. Callers must clone the returned
 * scene before using it (see prepareModel), so the cache is never mutated.
 */
const loader = new GLTFLoader();
const cache = new Map<string, Promise<THREE.Group>>();

export function loadModel(url: string): Promise<THREE.Group> {
  let pending: Promise<THREE.Group> | undefined = cache.get(url);
  if (!pending) {
    pending = loader.loadAsync(url).then((gltf: GLTF) => gltf.scene);
    cache.set(url, pending);
  }
  return pending;
}

export type Axis = 'x' | 'y' | 'z';

/**
 * Clones a loaded model, scales it so its extent along `axis` equals `length`,
 * and returns a wrapper group whose origin is at the model's centre.
 * The wrapper's coordinates are in metres, which makes offsets easy to reason about.
 */
export function prepareModel(source: THREE.Group, axis: Axis, length: number): THREE.Group {
  const model = source.clone(true);
  const wrapper = new THREE.Group();
  wrapper.add(model);

  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const scale = length / size[axis];
  model.scale.setScalar(scale);

  model.updateMatrixWorld(true);
  const scaled = new THREE.Box3().setFromObject(model);
  const centre = scaled.getCenter(new THREE.Vector3());
  model.position.sub(centre);

  model.traverse((obj: THREE.Object3D) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = false;
      obj.receiveShadow = false;
      obj.frustumCulled = true;
    }
  });
  return wrapper;
}

/**
 * Like prepareModel, but scales to a height and puts the feet on y = 0.
 * Used for characters standing on the ground.
 */
export function prepareCharacter(source: THREE.Group, height: number): THREE.Group {
  const model = source.clone(true);
  const wrapper = new THREE.Group();
  wrapper.add(model);

  model.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
  model.scale.setScalar(height / size.y);

  model.updateMatrixWorld(true);
  const scaled = new THREE.Box3().setFromObject(model);
  model.position.x -= (scaled.min.x + scaled.max.x) / 2;
  model.position.z -= (scaled.min.z + scaled.max.z) / 2;
  model.position.y -= scaled.min.y;

  model.traverse((obj: THREE.Object3D) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = false;
      obj.receiveShadow = false;
    }
  });
  return wrapper;
}
