import * as THREE from 'three';
import { box, add, cyl, rod, toon, shadows, V, nightMats } from './materials.js';

// Build a curved, keeled, pointed-bow 3D boat hull using lofted parametric cross-sections
function makeCurvedHullGeo(len = 8, beam = 2.6, depth = 1.1, sternBeam = 0.65, bowLift = 0.35) {
  const nLen = 12;
  const nProf = 7; // port gunwale -> port chine -> keel -> stbd chine -> stbd gunwale
  const pos = [];
  const idx = [];

  for (let i = 0; i <= nLen; i++) {
    const t = i / nLen; // 0 = bow (-Z), 1 = stern (+Z)
    const z = (t - 0.5) * len;
    // Smooth teardrop beam profile: sharp 0 at bow, widest around t=0.55, tapered at stern
    const wFactor = Math.sin(Math.pow(t, 0.65) * Math.PI * 0.85) * (1 - t * (1 - sternBeam) * 0.35);
    const halfW = Math.max(0.03, (beam * 0.5) * wFactor);
    const rocker = Math.pow(Math.max(0, 0.4 - t) / 0.4, 2) * bowLift;
    const keelY = -depth * 0.45 * (0.45 + 0.55 * Math.sin(t * Math.PI * 0.9)) + rocker * 0.5;
    const gunY = depth * 0.5 + rocker;

    const ring = [
      [-halfW, gunY],
      [-halfW * 0.82, keelY * 0.35 + gunY * 0.25],
      [-halfW * 0.38, keelY * 0.85],
      [0, keelY],
      [halfW * 0.38, keelY * 0.85],
      [halfW * 0.82, keelY * 0.35 + gunY * 0.25],
      [halfW, gunY],
    ];
    for (const [px, py] of ring) pos.push(px, py, z);
    if (i > 0) {
      const a0 = (i - 1) * nProf;
      const b0 = i * nProf;
      for (let j = 0; j < nProf - 1; j++) {
        idx.push(a0 + j, b0 + j, a0 + j + 1, a0 + j + 1, b0 + j, b0 + j + 1);
      }
    }
  }
  // Deck cap (flat curved top closing the gunwales so hull reads solid from above too)
  const deckBase = pos.length / 3;
  for (let i = 0; i <= nLen; i++) {
    const t = i / nLen;
    const z = (t - 0.5) * len;
    const wFactor = Math.sin(Math.pow(t, 0.65) * Math.PI * 0.85) * (1 - t * (1 - sternBeam) * 0.35);
    const halfW = Math.max(0.02, (beam * 0.48) * wFactor);
    const rocker = Math.pow(Math.max(0, 0.4 - t) / 0.4, 2) * bowLift;
    const gunY = depth * 0.42 + rocker;
    pos.push(-halfW, gunY, z, halfW, gunY, z);
    if (i > 0) {
      const a = deckBase + (i - 1) * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// A. Small Kerala Fishing Boat (curved tapered bow, seating thwarts, outboard motor, mast/net)
export function makeFishingBoat(hullColor = 0xd62828) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(
    makeCurvedHullGeo(8.2, 2.5, 1.05, 0.65, 0.42),
    toon(hullColor, { roughness: 0.6, side: THREE.DoubleSide })
  );
  g.add(hull);
  // White gunwale trim & raised foredeck
  const gun = new THREE.Mesh(
    makeCurvedHullGeo(8.3, 2.6, 0.22, 0.68, 0.42),
    toon(0xf8f9fa, { roughness: 0.5 })
  );
  gun.position.y = 0.44;
  g.add(gun);

  // Wooden seating thwarts
  for (const tz of [-1.2, 0.2, 1.6]) {
    box(1.65, 0.1, 0.42, 0x8b5a2b, 0, 0.55, tz, g);
  }
  // Small cabin shelter + outboard motor + fishing pole
  box(1.35, 1.0, 1.7, 0xf5c518, 0, 1.0, 1.1, g);
  box(1.48, 0.12, 1.85, 0xffffff, 0, 1.54, 1.1, g);
  box(0.36, 0.55, 0.42, 0x262b36, 0, 0.6, 4.05, g); // outboard engine head
  rod(V(0, 0.4, 4.1), V(0, -0.3, 4.25), 0.05, 0x4b5563, g);
  rod(V(0.5, 0.5, -1.8), V(0.7, 2.8, -1.5), 0.04, 0x7c4a2b, g); // mast pole
  return shadows(g);
}

// B. Traditional Kerala Country Boat (slender double-ended wooden thoni)
export function makeKeralaCountryBoat() {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(
    makeCurvedHullGeo(9.6, 1.65, 0.85, 0.12, 0.55),
    toon(0x6b3e1f, { roughness: 0.78, side: THREE.DoubleSide })
  );
  g.add(hull);
  for (const tz of [-1.6, 0, 1.6]) {
    box(1.15, 0.08, 0.35, 0x9c6638, 0, 0.42, tz, g);
  }
  // Coiled fishing net & bamboo punting pole
  add(new THREE.TorusGeometry(0.32, 0.12, 7, 12), 0x4f7755, 0, 0.52, -0.7, g).rotation.x = Math.PI / 2;
  rod(V(-0.35, 0.5, -2.5), V(0.35, 0.55, 3.0), 0.035, 0xc2a36b, g);
  return shadows(g);
}

// C. Passenger Ferry (tapered monohull, upper cabin, windows, perimeter deck railings)
export function makePassengerFerry() {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(
    makeCurvedHullGeo(15.5, 4.4, 1.55, 0.72, 0.45),
    toon(0x1d4e89, { roughness: 0.5, side: THREE.DoubleSide })
  );
  g.add(hull);
  // White cabin superstructure with wrap-around glass windows (glow at night)
  box(3.2, 1.65, 8.2, 0xf8fafc, 0, 1.45, 0.5, g);
  const ferryGlass = box(3.28, 0.72, 7.6, 0x1e3a5f, 0, 1.6, 0.4, g);
  ferryGlass.material = nightMats.buildingWindow;
  box(3.55, 0.18, 9.0, 0x0ea5e9, 0, 2.34, 0.45, g); // sun roof
  // Fore & aft deck railings + red/green nav lights
  for (const sx of [-1.85, 1.85]) {
    rod(V(sx, 0.75, -5.2), V(sx, 1.35, -5.2), 0.04, 0xe2e8f0, g);
    rod(V(sx, 0.75, 5.6), V(sx, 1.35, 5.6), 0.04, 0xe2e8f0, g);
    rod(V(sx, 1.32, -5.2), V(sx, 1.32, 5.6), 0.035, 0xe2e8f0, g);
  }
  add(new THREE.SphereGeometry(0.16, 8, 6), nightMats.navRed, -1.6, 2.45, -3.5, g);
  add(new THREE.SphereGeometry(0.16, 8, 6), nightMats.navGreen, 1.6, 2.45, -3.5, g);
  add(new THREE.SphereGeometry(0.16, 8, 6), nightMats.headlight, 0, 2.55, 4.4, g);
  return shadows(g);
}

// D. Kochi Water Metro Catamaran Ferry (twin streamlined hulls, modern white & teal-blue cabin)
export function makeWaterMetroCatamaran() {
  const g = new THREE.Group();
  // Twin catamaran demi-hulls
  for (const hx of [-1.85, 1.85]) {
    const demi = new THREE.Mesh(
      makeCurvedHullGeo(21, 1.75, 1.5, 0.75, 0.42),
      toon(0x0f766e, { roughness: 0.38, metalness: 0.18, side: THREE.DoubleSide })
    );
    demi.position.set(hx, 0, 0);
    g.add(demi);
  }
  // Bridging deck platform + bow/stern safety railings
  box(5.4, 0.42, 18.2, 0xf1f5f9, 0, 0.85, 0.2, g);
  box(5.5, 0.16, 18.4, 0x0284c7, 0, 0.68, 0.2, g);
  // Modern swept-back passenger cabin with large panoramic windows
  box(4.5, 2.05, 12.6, 0xffffff, 0, 2.05, 0.6, g);
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(4.58, 1.05, 11.4),
    nightMats.buildingWindow
  );
  glass.position.set(0, 2.15, 0.45);
  g.add(glass);
  // Sloped front bridge window + roof canopy & AC pods + navigation lights
  const bridge = new THREE.Mesh(
    new THREE.BoxGeometry(3.9, 1.05, 0.12),
    nightMats.buildingWindow
  );
  bridge.position.set(0, 2.15, -5.75);
  bridge.rotation.x = 0.26;
  g.add(bridge);
  add(new THREE.SphereGeometry(0.18, 8, 6), nightMats.navRed, -2.15, 3.3, -5.4, g);
  add(new THREE.SphereGeometry(0.18, 8, 6), nightMats.navGreen, 2.15, 3.3, -5.4, g);
  add(new THREE.SphereGeometry(0.18, 8, 6), nightMats.headlight, 0, 3.35, -6.1, g);
  box(4.9, 0.24, 13.6, 0x0ea5e9, 0, 3.16, 0.55, g);
  for (const rz of [-2.4, 2.2]) {
    box(2.2, 0.28, 1.8, 0xdbeafe, 0, 3.4, rz, g);
  }
  // Fore & aft stainless railings
  for (const sx of [-2.45, 2.45]) {
    rod(V(sx, 1.05, -8.5), V(sx, 1.75, -8.5), 0.045, 0xcbd5e1, g);
    rod(V(sx, 1.05, 8.9), V(sx, 1.75, 8.9), 0.045, 0xcbd5e1, g);
    rod(V(sx, 1.72, -8.5), V(sx, 1.72, -5.6), 0.04, 0xcbd5e1, g);
    rod(V(sx, 1.72, 6.8), V(sx, 1.72, 8.9), 0.04, 0xcbd5e1, g);
  }
  rod(V(-2.45, 1.72, -8.5), V(2.45, 1.72, -8.5), 0.04, 0xcbd5e1, g);
  rod(V(-2.45, 1.72, 8.9), V(2.45, 1.72, 8.9), 0.04, 0xcbd5e1, g);
  return shadows(g);
}
