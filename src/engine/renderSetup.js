import * as THREE from 'three';

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  return renderer;
}

// Generate lightweight procedural outdoor IBL reflections for glossy paint, glass, chrome & water
export function setupEnvironmentIBL(renderer, scene) {
  if (typeof renderer.getContext !== 'function' || typeof THREE.PMREMGenerator !== 'function') {
    return null;
  }
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    // Sky hemisphere dome inside mini IBL scene
    const skyGeo = new THREE.SphereGeometry(20, 16, 12);
    const skyMat = new THREE.MeshBasicMaterial({ color: 0x90ccf8, side: THREE.BackSide });
    envScene.add(new THREE.Mesh(skyGeo, skyMat));

    // Warm sun bounce disc & cool ground bounce disc for crisp specular highlights
    const sunSpot = new THREE.Mesh(
      new THREE.SphereGeometry(2.5, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xfff5d6 })
    );
    sunSpot.position.set(10, 14, 6);
    envScene.add(sunSpot);

    const groundBounce = new THREE.Mesh(
      new THREE.CircleGeometry(18, 16),
      new THREE.MeshBasicMaterial({ color: 0x5c854e })
    );
    groundBounce.rotation.x = -Math.PI / 2;
    groundBounce.position.y = -5;
    envScene.add(groundBounce);

    const rt = pmrem.fromScene(envScene, 0.04);
    scene.environment = rt.texture;
    scene.environmentIntensity = 0.65;
    pmrem.dispose();
    return rt;
  } catch (e) {
    return null;
  }
}

export function createLightingRig(scene) {
  const hemi = new THREE.HemisphereLight(0xd6eeff, 0x618c4d, 1.05);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1cf, 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -64,
    right: 64,
    top: 64,
    bottom: -64,
    near: 2,
    far: 210,
  });
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  const fillLight = new THREE.DirectionalLight(0x9bd2ff, 0.55);
  fillLight.position.set(-45, 38, -32);
  scene.add(fillLight);

  // Subtle rim light to separate vehicle & character silhouettes from backdrop
  const rimLight = new THREE.DirectionalLight(0xffe7c4, 0.35);
  rimLight.position.set(28, 24, -48);
  scene.add(rimLight);

  const bunjiLight = new THREE.PointLight(0xfff1ba, 0, 24, 1.55);
  scene.add(bunjiLight);

  return { hemi, sun, fillLight, rimLight, bunjiLight };
}
