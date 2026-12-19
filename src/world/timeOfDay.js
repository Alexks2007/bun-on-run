import * as THREE from 'three';
import { clamp, lerp, nightMats } from './materials.js';

// Complete cycle duration in real seconds (default 18 minutes = 1080s)
export const DAY_CYCLE_SECONDS = 18 * 60;

export const TIME_PRESETS = {
  sunrise: 0.255,
  day: 0.48,
  sunset: 0.755,
  night: 0.94,
};

// Keyframes across [0..1) where 0.00=midnight, 0.25=sunrise, 0.50=noon, 0.75=sunset
const KEYFRAMES = [
  {
    t: 0.0,
    top: 0x0b1026, mid: 0x1c254d, hor: 0x2d3566, fog: 0x222a4d, fogNear: 95, fogFar: 355,
    sunCol: 0x9bb8ff, sunInt: 0.68, hemiSky: 0x3b4d7a, hemiGnd: 0x1c2432, hemiInt: 0.78,
    fillCol: 0x516b9c, fillInt: 0.35, rimInt: 0.2, envInt: 0.24, exp: 1.0, cloudCol: 0x4b587a,
    seaCol: 0x526b8c, seaEmissive: 0x091a30, seaRough: 0.11,
    night: 1.0, stars: 1.0,
  },
  {
    t: 0.20,
    top: 0x151e42, mid: 0x374175, hor: 0x73527d, fog: 0x56466b, fogNear: 100, fogFar: 360,
    sunCol: 0xffa06b, sunInt: 0.88, hemiSky: 0x626c9e, hemiGnd: 0x2f303e, hemiInt: 0.85,
    fillCol: 0x7a88ba, fillInt: 0.4, rimInt: 0.25, envInt: 0.35, exp: 1.04, cloudCol: 0x9685a3,
    seaCol: 0x6c7c94, seaEmissive: 0x101828, seaRough: 0.12,
    night: 0.75, stars: 0.45,
  },
  {
    t: 0.255, // SUNRISE
    top: 0x3c76c4, mid: 0xf09362, hor: 0xffcf8b, fog: 0xf7c58f, fogNear: 105, fogFar: 375,
    sunCol: 0xff9b4a, sunInt: 2.05, hemiSky: 0xffc699, hemiGnd: 0x6e6a4b, hemiInt: 1.0,
    fillCol: 0x9ec0eb, fillInt: 0.5, rimInt: 0.38, envInt: 0.55, exp: 1.08, cloudCol: 0xffe2c2,
    seaCol: 0xd1b8a8, seaEmissive: 0x2e170a, seaRough: 0.12,
    night: 0.22, stars: 0.0,
  },
  {
    t: 0.35, // MORNING
    top: 0x2c8be0, mid: 0x6abdf7, hor: 0xd9f0fc, fog: 0xd6eefb, fogNear: 135, fogFar: 430,
    sunCol: 0xfff0cc, sunInt: 2.45, hemiSky: 0xd6eeff, hemiGnd: 0x618c4d, hemiInt: 1.08,
    fillCol: 0x9bd2ff, fillInt: 0.55, rimInt: 0.35, envInt: 0.65, exp: 1.06, cloudCol: 0xffffff,
    seaCol: 0xffffff, seaEmissive: 0x000000, seaRough: 0.12,
    night: 0.0, stars: 0.0,
  },
  {
    t: 0.52, // DAYTIME
    top: 0x2685dc, mid: 0x60b6f5, hor: 0xdaf0fc, fog: 0xdaf0fc, fogNear: 145, fogFar: 455,
    sunCol: 0xfff2d2, sunInt: 2.6, hemiSky: 0xd9f0ff, hemiGnd: 0x64914f, hemiInt: 1.12,
    fillCol: 0x9bd2ff, fillInt: 0.55, rimInt: 0.35, envInt: 0.68, exp: 1.05, cloudCol: 0xffffff,
    seaCol: 0xffffff, seaEmissive: 0x000000, seaRough: 0.12,
    night: 0.0, stars: 0.0,
  },
  {
    t: 0.69, // LATE AFTERNOON
    top: 0x3578c7, mid: 0x87bce8, hor: 0xf5dcb8, fog: 0xf0d6b4, fogNear: 125, fogFar: 410,
    sunCol: 0xffd28e, sunInt: 2.35, hemiSky: 0xffe1be, hemiGnd: 0x6e7e4c, hemiInt: 1.05,
    fillCol: 0x9ec2eb, fillInt: 0.5, rimInt: 0.36, envInt: 0.6, exp: 1.08, cloudCol: 0xfff0dc,
    seaCol: 0xf0dac8, seaEmissive: 0x1a0d05, seaRough: 0.12,
    night: 0.08, stars: 0.0,
  },
  {
    t: 0.755, // SUNSET
    top: 0x35438a, mid: 0xd9666e, hor: 0xffa863, fog: 0xe8936b, fogNear: 110, fogFar: 385,
    sunCol: 0xff7b3b, sunInt: 1.9, hemiSky: 0xffa27a, hemiGnd: 0x5c463c, hemiInt: 0.95,
    fillCol: 0x937eb8, fillInt: 0.45, rimInt: 0.38, envInt: 0.48, exp: 1.1, cloudCol: 0xffb899,
    seaCol: 0xde9e80, seaEmissive: 0x3b180b, seaRough: 0.11,
    night: 0.48, stars: 0.05,
  },
  {
    t: 0.83, // DUSK
    top: 0x171c47, mid: 0x42386e, hor: 0x7a4769, fog: 0x44355e, fogNear: 100, fogFar: 365,
    sunCol: 0x8ea9f2, sunInt: 0.8, hemiSky: 0x585b91, hemiGnd: 0x262638, hemiInt: 0.82,
    fillCol: 0x636ea6, fillInt: 0.38, rimInt: 0.24, envInt: 0.3, exp: 1.03, cloudCol: 0x705f82,
    seaCol: 0x687296, seaEmissive: 0x0d1529, seaRough: 0.11,
    night: 0.9, stars: 0.75,
  },
  {
    t: 1.0,
    top: 0x0b1026, mid: 0x1c254d, hor: 0x2d3566, fog: 0x222a4d, fogNear: 95, fogFar: 355,
    sunCol: 0x9bb8ff, sunInt: 0.68, hemiSky: 0x3b4d7a, hemiGnd: 0x1c2432, hemiInt: 0.78,
    fillCol: 0x516b9c, fillInt: 0.35, rimInt: 0.2, envInt: 0.24, exp: 1.0, cloudCol: 0x4b587a,
    seaCol: 0x526b8c, seaEmissive: 0x091a30, seaRough: 0.11,
    night: 1.0, stars: 1.0,
  },
];

const _cA = new THREE.Color();
const _cB = new THREE.Color();
function lerpColor(out, hexA, hexB, f) {
  _cA.setHex(hexA);
  _cB.setHex(hexB);
  out.copy(_cA).lerp(_cB, f);
}

export function getTimePeriodName(tod) {
  const t = ((tod % 1) + 1) % 1;
  if (t >= 0.21 && t < 0.32) return 'sunrise';
  if (t >= 0.32 && t < 0.70) return 'day';
  if (t >= 0.70 && t < 0.82) return 'sunset';
  return 'night';
}

export function formatClock(tod) {
  const minsTotal = Math.floor((((tod % 1) + 1) % 1) * 24 * 60);
  const hh = Math.floor(minsTotal / 60);
  const mm = minsTotal % 60;
  return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
}

export function createSkyDome() {
  const uniforms = {
    uTop: { value: new THREE.Color(0x2685dc) },
    uMid: { value: new THREE.Color(0x60b6f5) },
    uHor: { value: new THREE.Color(0xdaf0fc) },
    uStarAlpha: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHor;
      uniform float uStarAlpha;
      varying vec3 vDir;
      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(uHor, uMid, smoothstep(0.0, 0.26, h));
        col = mix(col, uTop, smoothstep(0.22, 0.85, h));
        if (uStarAlpha > 0.01 && h > 0.12) {
          vec3 grid = floor(vDir * 190.0);
          float n = hash(grid);
          if (n > 0.993) {
            col += vec3(0.95, 0.97, 1.0) * uStarAlpha * smoothstep(0.12, 0.4, h) * 0.85;
          }
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(620, 24, 16), mat);
  return { mesh, uniforms };
}

export function applyTimeOfDay(tod, ctx) {
  const t = ((tod % 1) + 1) % 1;
  let k0 = KEYFRAMES[0];
  let k1 = KEYFRAMES[1];
  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    if (t >= KEYFRAMES[i].t && t <= KEYFRAMES[i + 1].t) {
      k0 = KEYFRAMES[i];
      k1 = KEYFRAMES[i + 1];
      break;
    }
  }
  const span = Math.max(0.0001, k1.t - k0.t);
  const rawF = clamp((t - k0.t) / span, 0, 1);
  // Smoothstep easing for seamless transitions
  const f = rawF * rawF * (3 - 2 * rawF);

  const {
    renderer, scene, sun, hemi, fillLight, rimLight, skyUniforms, sunDisc, halo, moonDisc,
    cloudMat, sea, tex, bunjiLight, garageLight,
  } = ctx;

  // 1. Sky Dome, Aerial Fog Depth & Exposure
  lerpColor(skyUniforms.uTop.value, k0.top, k1.top, f);
  lerpColor(skyUniforms.uMid.value, k0.mid, k1.mid, f);
  lerpColor(skyUniforms.uHor.value, k0.hor, k1.hor, f);
  skyUniforms.uStarAlpha.value = lerp(k0.stars, k1.stars, f);

  lerpColor(scene.fog.color, k0.fog, k1.fog, f);
  scene.fog.near = lerp(k0.fogNear, k1.fogNear, f);
  scene.fog.far = lerp(k0.fogFar, k1.fogFar, f);
  scene.background.copy(scene.fog.color);
  scene.environmentIntensity = lerp(k0.envInt, k1.envInt, f);
  if (renderer) renderer.toneMappingExposure = lerp(k0.exp, k1.exp, f);
  if (rimLight) rimLight.intensity = lerp(k0.rimInt, k1.rimInt, f);

  // 2. Sunlight / Moonlight Arc & Shadows (East +X at sunrise -> high noon -> West -X at sunset)
  const nightFactor = lerp(k0.night, k1.night, f);
  const dayAngle = (t - 0.25) * Math.PI * 2; // 0 at 6am sunrise (+X), PI/2 at noon (+Y), PI at 6pm (-X)
  const isDay = t >= 0.21 && t <= 0.80;
  const sunElev = Math.sin(dayAngle);
  const sunHoriz = Math.cos(dayAngle);

  // Sun disc & moon disc visual positions on sky sphere
  const skyR = 380;
  sunDisc.position.set(sunHoriz * skyR, Math.max(-45, sunElev * skyR), -130);
  halo.position.copy(sunDisc.position);
  sunDisc.visible = sunElev > -0.14;
  halo.visible = sunDisc.visible;
  lerpColor(sunDisc.material.color, k0.sunCol, k1.sunCol, f);
  halo.material.color.copy(sunDisc.material.color);

  const moonElev = -sunElev;
  const moonHoriz = -sunHoriz;
  moonDisc.position.set(moonHoriz * skyR, Math.max(-45, moonElev * skyR), -160);
  moonDisc.visible = moonElev > -0.1;

  // Directional light follows sun during day, smoothly hands over to elevated moonlight at night
  const dirX = isDay ? sunHoriz * 56 : clamp(moonHoriz, -0.8, 0.8) * 44;
  const dirY = isDay ? Math.max(16, sunElev * 72) : Math.max(28, moonElev * 64);
  const dirZ = 28;
  ctx.sunOffset.set(dirX, dirY, dirZ);

  lerpColor(sun.color, k0.sunCol, k1.sunCol, f);
  sun.intensity = lerp(k0.sunInt, k1.sunInt, f);

  lerpColor(hemi.color, k0.hemiSky, k1.hemiSky, f);
  lerpColor(hemi.groundColor, k0.hemiGnd, k1.hemiGnd, f);
  hemi.intensity = lerp(k0.hemiInt, k1.hemiInt, f);

  lerpColor(fillLight.color, k0.fillCol, k1.fillCol, f);
  fillLight.intensity = lerp(k0.fillInt, k1.fillInt, f);

  lerpColor(cloudMat.color, k0.cloudCol, k1.cloudCol, f);

  // 3. Water reflections & dusk/night tint
  lerpColor(sea.material.color, k0.seaCol, k1.seaCol, f);
  lerpColor(sea.material.emissive, k0.seaEmissive, k1.seaEmissive, f);
  sea.material.roughness = lerp(k0.seaRough, k1.seaRough, f);

  // 4. Streetlights, Building Windows, Shop Signs, Garage, Vehicles & Boats
  const lampOn = clamp((nightFactor - 0.18) / 0.55, 0, 1);
  nightMats.buildingWindow.emissiveIntensity = lampOn * 1.15;
  tex.mats.glassFacade.emissiveIntensity = lampOn * 0.65;
  nightMats.streetLampBulb.emissiveIntensity = 0.1 + lampOn * 1.9;
  tex.mats.streetLampPool.opacity = lampOn * 0.68;

  nightMats.headlight.emissiveIntensity = 0.25 + lampOn * 1.8;
  nightMats.headlightBeam.opacity = lampOn * 0.14;
  nightMats.taillight.emissiveIntensity = 0.2 + lampOn * 1.65;
  nightMats.navRed.emissiveIntensity = 0.2 + lampOn * 1.8;
  nightMats.navGreen.emissiveIntensity = 0.2 + lampOn * 1.8;
  nightMats.garageLed.emissiveIntensity = 0.35 + lampOn * 1.6;

  const signEmissive = 0.16 + lampOn * 0.72;
  for (const sm of nightMats.signMats) {
    sm.emissiveIntensity = signEmissive;
  }

  if (bunjiLight) bunjiLight.intensity = lampOn * 2.2;
  if (garageLight) garageLight.intensity = 0.35 + lampOn * 2.4;

  return { period: getTimePeriodName(t), nightFactor, lampOn };
}
