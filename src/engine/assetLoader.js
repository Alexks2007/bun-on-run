import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/*
  Modular Asset Registry & GLB/GLTF Integration Layer
  Prepared for Stage 2+ external 3D asset integration.
  Currently all manifest entries default to null (using the built-in procedural stylised models).
*/
export const ASSET_MANIFEST = {
  bunji: null,
  vehicles: {},
  buildings: {},
  npcs: {},
  boats: {},
};

const loader = new GLTFLoader();
const cache = new Map();

export function normalizeLoadedModel(root, { targetHeight = null, envMapIntensity = 0.85 } = {}) {
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  if (targetHeight && size.y > 0.001) {
    const scale = targetHeight / size.y;
    root.scale.multiplyScalar(scale);
    box.setFromObject(root);
    box.getCenter(center);
  }

  // Ground pivot at y = 0 and center horizontally on X/Z
  root.position.x -= center.x;
  root.position.z -= center.z;
  root.position.y -= box.min.y;

  root.traverse(obj => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    if (obj.material && obj.material.isMeshStandardMaterial) {
      obj.material.envMapIntensity = envMapIntensity;
    }
  });
  return root;
}

export async function loadModelOrFallback(url, fallbackFn, opts = {}) {
  if (!url) return fallbackFn();
  if (cache.has(url)) return cache.get(url).clone();
  try {
    const gltf = await loader.loadAsync(url);
    const model = normalizeLoadedModel(gltf.scene, opts);
    cache.set(url, model);
    return model.clone();
  } catch (err) {
    return fallbackFn();
  }
}
