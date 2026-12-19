import * as THREE from 'three';
import { clamp, damp } from './materials.js';

/*
  Multi-Region Open World Manager
  Supports seamless physical travel across interconnected regions, background mounting/unmounting
  when entering/leaving preload & unload radii, shared state persistence, and region atmosphere.
*/
export const REGIONS = {
  kochi: {
    id: 'kochi',
    name: 'Kochi',
    subtitle: 'The Urban Playground',
    implemented: true,
    bounds: { minX: -330, maxX: 335, minZ: -245, maxZ: 215 },
    center: [0, 0],
    preloadRadius: 260,
    unloadRadius: 340,
    fogTint: 0xdaf0fc,
    fogNear: 145,
    fogFar: 455,
    ambientPitch: 240,
  },
  munnar: {
    id: 'munnar',
    name: 'Munnar',
    subtitle: 'Above the Clouds',
    implemented: true,
    bounds: { minX: 430, maxX: 980, minZ: -320, maxZ: 220 },
    center: [690, -40],
    preloadRadius: 360,
    unloadRadius: 420,
    fogTint: 0xd8ece4,
    fogNear: 95,
    fogFar: 350,
    ambientPitch: 175,
  },
  // Planned future regions in the 5-region master world plan (documented metadata; no fake geometry)
  alappuzha: {
    id: 'alappuzha',
    name: 'Alappuzha',
    subtitle: 'The Backwater Trails (Planned)',
    implemented: false,
    bounds: { minX: 180, maxX: 520, minZ: 220, maxZ: 560 },
    center: [340, 380],
    preloadRadius: 320,
    unloadRadius: 500,
  },
  wayanad: {
    id: 'wayanad',
    name: 'Wayanad',
    subtitle: 'Into the Wild (Planned)',
    implemented: false,
    bounds: { minX: 450, maxX: 880, minZ: -700, maxZ: -330 },
    center: [660, -500],
    preloadRadius: 320,
    unloadRadius: 500,
  },
  lost_valley: {
    id: 'lost_valley',
    name: 'The Lost Valley',
    subtitle: 'Beyond Kerala (Planned)',
    implemented: false,
    bounds: { minX: 920, maxX: 1380, minZ: -640, maxZ: -200 },
    center: [1150, -420],
    preloadRadius: 320,
    unloadRadius: 500,
  },
};

export function detectRegionAt(x, z) {
  if (z >= 278 && x <= -85) {
    return {
      id: 'vypin',
      name: 'Vypin Island',
      subtitle: 'Coastal Village & Puthuvype',
      implemented: true,
      fogTint: 0xdff1f4,
      fogNear: 120,
      fogFar: 420,
    };
  }
  if (x >= 455) return REGIONS.munnar;
  if (x >= 305 && x < 455) {
    return {
      id: 'connector',
      name: 'Periyar Gateway Bridge',
      subtitle: 'Kochi ⇄ Munnar Pass',
      implemented: true,
      fogTint: 0xd9eee9,
      fogNear: 120,
      fogFar: 400,
    };
  }
  return REGIONS.kochi;
}

function distToBounds(x, z, b) {
  const dx = x < b.minX ? b.minX - x : x > b.maxX ? x - b.maxX : 0;
  const dz = z < b.minZ ? b.minZ - z : z > b.maxZ ? z - b.maxZ : 0;
  return Math.hypot(dx, dz);
}

export function createRegionManager(scene) {
  const regions = new Map();
  const listeners = [];

  function register(id, controller) {
    // controller: { build: () => THREE.Group, update?: (dt, ctx) => void, onUnload?: () => void }
    regions.set(id, {
      id,
      meta: REGIONS[id],
      controller,
      group: null,
      loaded: false,
      loading: false,
    });
  }

  function load(id) {
    const rec = regions.get(id);
    if (!rec || rec.loaded) return rec;
    if (!rec.group) {
      rec.group = rec.controller.build();
      rec.group.name = `region_${id}`;
    }
    if (rec.group.parent !== scene) scene.add(rec.group);
    rec.loaded = true;
    rec.controller.onLoad?.();
    return rec;
  }

  function unload(id) {
    const rec = regions.get(id);
    if (!rec || !rec.loaded) return false;
    if (rec.group && rec.group.parent === scene) scene.remove(rec.group);
    rec.loaded = false;
    rec.controller.onUnload?.();
    return true;
  }

  function isLoaded(id) {
    return Boolean(regions.get(id)?.loaded);
  }

  function update(dt, player, state, ctx) {
    const cur = detectRegionAt(player.x, player.z);
    if (state.currentRegion !== cur.id) {
      const prev = state.currentRegion;
      state.currentRegion = cur.id;
      if (cur.id !== 'connector' && state.discoveredRegions && !state.discoveredRegions.includes(cur.id)) {
        state.discoveredRegions.push(cur.id);
        listeners.forEach(fn => fn('discover', cur, prev));
      } else {
        listeners.forEach(fn => fn('enter', cur, prev));
      }
    }

    // Stream implemented regions in/out smoothly based on distance to region bounds
    for (const [id, rec] of regions.entries()) {
      const meta = rec.meta;
      if (!meta || !meta.bounds) continue;
      const d = distToBounds(player.x, player.z, meta.bounds);
      if (!rec.loaded && d <= meta.preloadRadius) {
        load(id);
      } else if (rec.loaded && d > meta.unloadRadius && cur.id !== id) {
        unload(id);
      }
      if (rec.loaded && rec.controller.update) {
        rec.controller.update(dt, { player, state, ...ctx });
      }
    }

    // Blend subtle elevation-aware fog & valley atmosphere when entering Munnar highlands
    if (ctx?.scene?.fog && ctx.nightFactor !== undefined && ctx.nightFactor < 0.7) {
      const munnarFactor = clamp((player.x - 360) / 180, 0, 1);
      if (munnarFactor > 0.01) {
        const targetNear = lerpVal(ctx.scene.fog.near, REGIONS.munnar.fogNear, munnarFactor);
        const targetFar = lerpVal(ctx.scene.fog.far, REGIONS.munnar.fogFar, munnarFactor);
        ctx.scene.fog.near = damp(ctx.scene.fog.near, targetNear, 4, dt);
        ctx.scene.fog.far = damp(ctx.scene.fog.far, targetFar, 4, dt);
      }
    }

    return cur;
  }

  function onChange(fn) {
    listeners.push(fn);
  }

  return {
    register,
    load,
    unload,
    isLoaded,
    update,
    onChange,
    getCurrent: (x, z) => detectRegionAt(x, z),
    regions,
  };
}

function lerpVal(a, b, t) {
  return a + (b - a) * t;
}
