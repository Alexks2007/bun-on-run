import * as THREE from 'three';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, l, dt) => lerp(a, b, 1 - Math.exp(-l * dt));
export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const hash = (i, k) => {
  const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return s - Math.floor(s);
};

export function makeRng(seed = 2026) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const grad = (() => {
  const t = new THREE.DataTexture(new Uint8Array([88, 148, 206, 255]), 4, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

const matCache = {};
// Stylized PBR material helper: smooth 3D shading, calibrated roughness/IBL & shadows
export const toon = (c, o) => {
  const k = c + (o ? JSON.stringify(o) : '');
  if (matCache[k]) return matCache[k];
  const opts = { roughness: 0.72, metalness: 0.05, envMapIntensity: 0.65, ...o };
  return (matCache[k] = new THREE.MeshStandardMaterial({ color: c, ...opts }));
};

export const outlineMat = new THREE.MeshBasicMaterial({ color: 0x1b1020, side: THREE.BackSide });

// Shared dynamic day/night reactive materials (O(1) updates across the entire Kochi world)
export const nightMats = {
  buildingWindow: new THREE.MeshStandardMaterial({
    color: 0x3b6985,
    roughness: 0.14,
    metalness: 0.35,
    emissive: new THREE.Color(0xffc86b),
    emissiveIntensity: 0,
  }),
  streetLampBulb: new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    roughness: 0.3,
    emissive: new THREE.Color(0xffda82),
    emissiveIntensity: 0.12,
  }),
  headlight: new THREE.MeshStandardMaterial({
    color: 0xfff9e2,
    roughness: 0.2,
    emissive: new THREE.Color(0xfff1a8),
    emissiveIntensity: 0.25,
  }),
  headlightBeam: new THREE.MeshBasicMaterial({
    color: 0xfff2b2,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  }),
  taillight: new THREE.MeshStandardMaterial({
    color: 0xc92a2a,
    roughness: 0.35,
    emissive: new THREE.Color(0xff2e2e),
    emissiveIntensity: 0.2,
  }),
  navRed: new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.3,
    emissive: new THREE.Color(0xff3b3b),
    emissiveIntensity: 0.2,
  }),
  navGreen: new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    roughness: 0.3,
    emissive: new THREE.Color(0x22ff66),
    emissiveIntensity: 0.2,
  }),
  garageLed: new THREE.MeshStandardMaterial({
    color: 0xfff6d6,
    roughness: 0.3,
    emissive: new THREE.Color(0xffe4a0),
    emissiveIntensity: 0.35,
  }),
  signMats: [],
  makeSignMat(map) {
    const m = new THREE.MeshStandardMaterial({
      map,
      roughness: 0.55,
      metalness: 0.05,
      emissiveMap: map,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.15,
    });
    this.signMats.push(m);
    return m;
  },
};

const geo = {};
export const G = (k, f) => geo[k] || (geo[k] = f());
export const bx = (w, h, d) => G(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
export const cyl = (a, b, h, s = 12) => G(`c${a},${b},${h},${s}`, () => new THREE.CylinderGeometry(a, b, h, s));
export const sph = (r, ws = 14, hs = 10) => G(`s${r},${ws},${hs}`, () => new THREE.SphereGeometry(r, ws, hs));

export function outline(m, s = 0.045) {
  const o = new THREE.Mesh(m.geometry, outlineMat);
  o.scale.setScalar(1 + s);
  m.add(o);
}

export const add = (g, c, x, y, z, p, o) => {
  const m = new THREE.Mesh(g, typeof c === 'number' ? toon(c) : c);
  m.position.set(x, y, z);
  if (p) p.add(m);
  if (o) outline(m, o);
  return m;
};

export const box = (w, h, d, c, x, y, z, p, o) => add(bx(w, h, d), c, x, y, z, p, o);

export function rod(a, b, r, c, p) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length() || 0.001;
  const m = new THREE.Mesh(
    G(`r${r}`, () => new THREE.CylinderGeometry(r, r, 1, 8)),
    typeof c === 'number' ? toon(c) : c
  );
  m.scale.set(1, len, 1);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  if (p) p.add(m);
  return m;
}

export const shadows = (g, receive = true) => {
  g.traverse(o => {
    if (o.isMesh && o.material !== outlineMat) {
      o.castShadow = true;
      o.receiveShadow = receive;
    }
  });
  return g;
};

export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createContactShadow(rx = 1.1, rz = 1.6) {
  const tex = canvasTex(64, 64, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(15, 22, 32, 0.45)');
    grd.addColorStop(0.55, 'rgba(15, 22, 32, 0.22)');
    grd.addColorStop(1, 'rgba(15, 22, 32, 0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
  });
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(rx * 2, rz * 2),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.024;
  return m;
}

export function createWorldTextures() {
  const rng = makeRng(4207);

  // Medium-dark grey Indian asphalt + mineral aggregate
  const asphaltMain = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#4e535d';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(32, 36, 44, 0.16)';
    g.fillRect(46, 0, 28, h);
    g.fillRect(92, 0, 28, h);
    g.fillRect(136, 0, 28, h);
    g.fillRect(182, 0, 28, h);
    for (let i = 0; i < 2400; i++) {
      const v = Math.floor(62 + rng() * 52);
      g.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
      g.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1 + rng() * 2);
    }
  });
  asphaltMain.wrapS = asphaltMain.wrapT = THREE.RepeatWrapping;

  const asphaltLocal = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#5a5e66';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 10; i++) {
      g.fillStyle = i % 2 ? 'rgba(65, 68, 75, 0.35)' : 'rgba(112, 108, 100, 0.22)';
      g.beginPath();
      g.ellipse(rng() * w, rng() * h, 14 + rng() * 22, 10 + rng() * 16, rng() * 3, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 2600; i++) {
      const v = Math.floor(64 + rng() * 58);
      g.fillStyle = `rgb(${v + 2},${v},${v + 3})`;
      g.fillRect(rng() * w, rng() * h, 1 + rng() * 2.2, 1 + rng() * 2.2);
    }
  });
  asphaltLocal.wrapS = asphaltLocal.wrapT = THREE.RepeatWrapping;

  // Footpath interlocking pavers with subtle colour variation per tile
  const sidewalk = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#cfc6b3';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) {
      const off = (y / 16) % 2 ? 8 : 0;
      for (let x = -16; x < w + 16; x += 16) {
        const shade = Math.floor(194 + (rng() - 0.5) * 24);
        g.fillStyle = `rgb(${shade + 8},${shade + 2},${shade - 10})`;
        g.fillRect(x + off + 1, y + 1, 14, 14);
      }
    }
  });
  sidewalk.wrapS = sidewalk.wrapT = THREE.RepeatWrapping;

  // Mangalore clay roof tiles (both albedo + height bump map)
  const mangaloreRoof = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#ba4629';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) {
      g.fillStyle = y % 32 === 0 ? 'rgba(120, 30, 14, 0.4)' : 'rgba(235, 118, 72, 0.2)';
      g.fillRect(0, y, w, 4);
      for (let x = 0; x < w; x += 16) {
        g.fillStyle = ((x + y) / 16) % 3 === 0 ? 'rgba(88, 22, 10, 0.2)' : 'rgba(255, 175, 125, 0.1)';
        g.fillRect(x + 1, y + 2, 13, 12);
      }
    }
  });
  mangaloreRoof.wrapS = mangaloreRoof.wrapT = THREE.RepeatWrapping;
  mangaloreRoof.repeat.set(2.5, 2.5);

  const roofBump = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) {
      g.fillStyle = '#404040';
      g.fillRect(0, y, w, 3);
      for (let x = 0; x < w; x += 16) {
        g.fillStyle = '#c8c8c8';
        g.fillRect(x + 3, y + 3, 10, 12);
      }
    }
  }, false);
  roofBump.wrapS = roofBump.wrapT = THREE.RepeatWrapping;
  roofBump.repeat.set(2.5, 2.5);

  // Red laterite stone blocks (vettukallu)
  const laterite = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#9c4830';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#cab9a5';
    g.lineWidth = 2;
    for (let y = 0; y < h; y += 24) {
      const off = (y / 24) % 2 ? 20 : 0;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
      for (let x = off; x < w; x += 40) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + 24);
        g.stroke();
      }
    }
    for (let i = 0; i < 360; i++) {
      g.fillStyle = i % 2 ? 'rgba(65, 22, 12, 0.28)' : 'rgba(188, 95, 65, 0.24)';
      g.fillRect(rng() * w, rng() * h, 3, 2);
    }
  });
  laterite.wrapS = laterite.wrapT = THREE.RepeatWrapping;

  // Textured tropical grass terrain (eliminates flat green surface)
  const terrainGrass = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#539e45';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 36; i++) {
      g.fillStyle = i % 2 ? 'rgba(72, 146, 58, 0.32)' : 'rgba(104, 174, 78, 0.26)';
      g.beginPath();
      g.ellipse(rng() * w, rng() * h, 18 + rng() * 28, 12 + rng() * 20, rng() * 3, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = i % 3 === 0 ? 'rgba(42, 92, 34, 0.28)' : 'rgba(130, 198, 92, 0.26)';
      g.fillRect(rng() * w, rng() * h, 2, 4);
    }
  });
  terrainGrass.wrapS = terrainGrass.wrapT = THREE.RepeatWrapping;
  terrainGrass.repeat.set(22, 16);

  // Red laterite earth / garden soil texture
  const terrainSoil = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#a4573b';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 800; i++) {
      g.fillStyle = i % 2 ? 'rgba(74, 34, 20, 0.26)' : 'rgba(195, 114, 78, 0.22)';
      g.fillRect(rng() * w, rng() * h, 2 + rng() * 3, 2 + rng() * 2);
    }
  });
  terrainSoil.wrapS = terrainSoil.wrapT = THREE.RepeatWrapping;
  terrainSoil.repeat.set(6, 6);

  // Warm painted lime/concrete wall plaster with subtle mottling (not flat single-colour!)
  const wallPlaster = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) {
      g.fillStyle = i % 2 ? 'rgba(210, 202, 190, 0.16)' : 'rgba(255, 255, 255, 0.14)';
      g.beginPath();
      g.ellipse(rng() * w, rng() * h, 14 + rng() * 24, 10 + rng() * 18, rng() * 3, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 500; i++) {
      g.fillStyle = 'rgba(130, 120, 108, 0.08)';
      g.fillRect(rng() * w, rng() * h, 2, 2);
    }
  });
  wallPlaster.wrapS = wallPlaster.wrapT = THREE.RepeatWrapping;

  // Modern Infopark / Mall glass curtain wall
  const glassFacade = canvasTex(128, 128, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#59b0d1');
    grd.addColorStop(0.5, '#2d7291');
    grd.addColorStop(1, '#1d4961');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(220, 248, 255, 0.3)';
    g.fillRect(8, 8, 22, 46);
    g.fillRect(72, 68, 24, 44);
    g.strokeStyle = '#183242';
    g.lineWidth = 3;
    for (let x = 0; x <= w; x += 32) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
    }
    for (let y = 0; y <= h; y += 32) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
  });
  glassFacade.wrapS = glassFacade.wrapT = THREE.RepeatWrapping;

  const shutter = canvasTex(128, 64, (g, w, h) => {
    g.fillStyle = '#8b95a1';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 6) {
      g.fillStyle = y % 12 === 0 ? '#69737f' : '#a9b3bd';
      g.fillRect(0, y, w, 3);
    }
  });

  // Water wave bump map for sunlit ocean/backwater shimmer
  const waterBump = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 120; i++) {
      const x = rng() * w;
      const y = rng() * h;
      const len = 16 + rng() * 34;
      g.strokeStyle = i % 2 ? '#c4c4c4' : '#4a4a4a';
      g.lineWidth = 3 + rng() * 3;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + len * 0.5, y - 5, x + len, y);
      g.stroke();
    }
  }, false);
  waterBump.wrapS = waterBump.wrapT = THREE.RepeatWrapping;
  waterBump.repeat.set(70, 70);

  const awningTex = (c1, c2) => canvasTex(128, 64, (g, w, h) => {
    for (let x = 0; x < w; x += 16) {
      g.fillStyle = (x / 16) % 2 === 0 ? c1 : c2;
      g.fillRect(x, 0, 16, h);
    }
    g.fillStyle = 'rgba(0,0,0,0.14)';
    g.fillRect(0, h - 10, w, 10);
  });

  const signTex = (title, sub = '', bg = '#d62828', fg = '#ffffff', accent = '#ffd23f') =>
    canvasTex(256, 64, (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = accent;
      g.fillRect(0, 0, w, 6);
      g.fillRect(0, h - 6, w, 6);
      g.fillStyle = fg;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = 'bold 24px "Trebuchet MS", "Nirmala UI", Arial, sans-serif';
      g.fillText(title, w / 2, sub ? 24 : 33, w - 18);
      if (sub) {
        g.font = 'bold 13px "Trebuchet MS", "Nirmala UI", Arial, sans-serif';
        g.fillStyle = accent;
        g.fillText(sub, w / 2, 46, w - 20);
      }
    });

  const lampPoolTex = canvasTex(64, 64, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(255, 224, 145, 0.72)');
    grd.addColorStop(0.55, 'rgba(255, 198, 95, 0.28)');
    grd.addColorStop(1, 'rgba(255, 198, 95, 0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
  });

  const streetLampPoolMat = new THREE.MeshBasicMaterial({
    map: lampPoolTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  return {
    asphaltMain,
    asphaltLocal,
    sidewalk,
    mangaloreRoof,
    roofBump,
    laterite,
    terrainGrass,
    terrainSoil,
    wallPlaster,
    glassFacade,
    shutter,
    waterBump,
    lampPoolTex,
    awningRed: awningTex('#d62828', '#fff5ea'),
    awningGreen: awningTex('#1b8a4b', '#fff5ea'),
    awningBlue: awningTex('#1e6bb8', '#fff5ea'),
    awningOrange: awningTex('#ff7a18', '#fff5ea'),
    signTex,
    mats: {
      asphaltMain: new THREE.MeshStandardMaterial({ color: 0xffffff, map: asphaltMain, roughness: 0.86, metalness: 0.05, envMapIntensity: 0.38 }),
      asphaltLocal: new THREE.MeshStandardMaterial({ color: 0xffffff, map: asphaltLocal, roughness: 0.9, metalness: 0.03, envMapIntensity: 0.32 }),
      sidewalk: new THREE.MeshStandardMaterial({ color: 0xffffff, map: sidewalk, roughness: 0.85, metalness: 0.02, envMapIntensity: 0.35 }),
      mangaloreRoof: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: mangaloreRoof,
        bumpMap: roofBump,
        bumpScale: 0.16,
        roughness: 0.66,
        metalness: 0.04,
        envMapIntensity: 0.55,
      }),
      laterite: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: laterite,
        bumpMap: laterite,
        bumpScale: 0.09,
        roughness: 0.92,
        metalness: 0.02,
        envMapIntensity: 0.28,
      }),
      terrainGrass: new THREE.MeshStandardMaterial({ color: 0xffffff, map: terrainGrass, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.25 }),
      terrainSoil: new THREE.MeshStandardMaterial({ color: 0xffffff, map: terrainSoil, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.22 }),
      glassFacade: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: glassFacade,
        emissiveMap: glassFacade,
        emissive: new THREE.Color(0xffe09c),
        emissiveIntensity: 0,
        roughness: 0.14,
        metalness: 0.42,
        envMapIntensity: 1.35,
      }),
      windowWall: new THREE.MeshStandardMaterial({ color: 0xffffff, map: wallPlaster, roughness: 0.84, metalness: 0.02, envMapIntensity: 0.4 }),
      shutter: new THREE.MeshStandardMaterial({ color: 0xffffff, map: shutter, roughness: 0.42, metalness: 0.5, envMapIntensity: 0.85 }),
      streetLampPool: streetLampPoolMat,
    },
  };
}
