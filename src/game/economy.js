// Persistent Wallet, Configurable Rewards, 5 Scooter Upgrade Categories & Cosmetics

export const SAVE_KEY = 'bun_on_the_run_save_v1';

export const REWARDS = {
  normalBase: 30,       // Normal delivery base salary (₹20–₹40 range with bonuses)
  specialBase: 75,      // Special delivery base salary (₹60–₹100 range with bonuses)
  cleanThreshold: 80,   // Food % for clean delivery bonus
  perfectThreshold: 95, // Food % for perfect delivery bonus
  cleanBonus: 10,       // Additional bonus for >= 80%
  perfectBonus: 15,     // Additional bonus for >= 95% (stacks with clean)
  fastPerSec: 0.6,      // Fast delivery time bonus per remaining second
  montyRecovery: 35,    // Successful Monty bag recovery reward
  bigAir: 15,
  cleanJump: 20,
  coin: 5,
  ruinedPenalty: 20,
};

export const UPGRADES = [
  {
    id: 'bag',
    name: 'Delivery Bag',
    icon: '🎒',
    desc: 'Expand capacity for multi-order readiness and higher delivery tips.',
    prices: [150, 350, 600],
    levels: [
      { title: 'Lv 1: Insulated Courier Pack', effect: '+10% delivery tips & 1-order thermal lining' },
      { title: 'Lv 2: Twin-Compartment Pack', effect: '+20% delivery tips & 2-order capacity ready' },
      { title: 'Lv 3: Twinky Multi-Order Vault', effect: '+35% delivery tips & 3-order capacity ready' },
    ],
  },
  {
    id: 'insulation',
    name: 'Thermal Insulation',
    icon: '🧊',
    desc: 'Cushion & insulate food against potholes and bump impacts.',
    prices: [150, 350, 600],
    levels: [
      { title: 'Lv 1: Foam Liner', effect: 'Hazard food damage reduced to 4%' },
      { title: 'Lv 2: Foil Thermo-Shield', effect: 'Hazard food damage reduced to 3%' },
      { title: 'Lv 3: Cryo-Lock Suspension Box', effect: 'Hazard food damage reduced to 2%' },
    ],
  },
  {
    id: 'tyres',
    name: 'Monsoon-Grip Tyres',
    icon: '🛞',
    desc: 'Deep Kerala monsoon treads for sharper steering and wet-road grip.',
    prices: [150, 350, 600],
    levels: [
      { title: 'Lv 1: All-Weather Tread', effect: '+18% corner grip & +8% turn authority' },
      { title: 'Lv 2: Monsoon Silica Compound', effect: '+36% corner grip & +16% turn authority' },
      { title: 'Lv 3: Pro Kochi Rain Slicks', effect: '+55% corner grip & +24% turn authority' },
    ],
  },
  {
    id: 'suspension',
    name: 'High-Torque Suspension',
    icon: '🔩',
    desc: 'Absorb potholes, smooth jump landings, and boost hop height.',
    prices: [150, 350, 600],
    levels: [
      { title: 'Lv 1: Hydraulic Forks', effect: 'Less pothole slowdown & +7% jump impulse' },
      { title: 'Lv 2: Twin Gas Shocks', effect: '95% landing speed kept & +14% jump impulse' },
      { title: 'Lv 3: Pro Rally Dampers', effect: 'Minimal bump shake & +20% jump impulse' },
    ],
  },
  {
    id: 'turbo',
    name: 'Turbo Boost',
    icon: '⚡',
    desc: 'Tune engine torque for punchy acceleration and faster boost runs.',
    prices: [150, 350, 600],
    levels: [
      { title: 'Lv 1: Sport Variator', effect: '+3 km/h top boost & +14% boost accel' },
      { title: 'Lv 2: Ceramic Exhaust Tune', effect: '+6 km/h top boost & +27% boost accel' },
      { title: 'Lv 3: Twinky Nitro Map', effect: '+9 km/h top boost & +40% boost accel' },
    ],
  },
];

export const COSMETICS = {
  paint: [
    { id: 'classic_orange', name: 'Classic Twinky Orange', price: 0, color: 0xff7a18, trim: 0xf7efe4, swatch: '#ff7a18' },
    { id: 'sunset_tangerine', name: 'Sunset Tangerine', price: 80, color: 0xff4d00, trim: 0xffe8d6, swatch: '#ff4d00' },
    { id: 'saffron_gold', name: 'Kochi Saffron Gold', price: 140, color: 0xf59e0b, trim: 0xfffbeb, swatch: '#f59e0b' },
    { id: 'terracotta_flame', name: 'Malabar Terracotta', price: 200, color: 0xd9481f, trim: 0xf5e6d3, swatch: '#d9481f' },
  ],
  helmet: [
    { id: 'std_orange', name: 'Twinky Classic Shell', price: 0, shell: 0xff7a18, stripe: null, visor: 0x22262e, swatch: '#ff7a18' },
    { id: 'racing_stripe', name: 'Kochi Racing Stripe', price: 100, shell: 0xff7a18, stripe: 0xfff8ef, visor: 0x1e293b, swatch: '#ffffff' },
    { id: 'gold_visor', name: 'Saffron Gold Visor', price: 180, shell: 0xf59e0b, stripe: 0x7c2d12, visor: 0xfbbf24, swatch: '#fbbf24' },
    { id: 'aero_carbon', name: 'Midnight Carbon Aero', price: 260, shell: 0x262b36, stripe: 0xff7a18, visor: 0x38bdf8, swatch: '#262b36' },
  ],
  backpack: [
    { id: 'twinky_std', name: 'Twinky Thermal Pack', price: 0, body: 0xff7a18, accent: 0xffd23f, strap: 0x23232b, swatch: '#ff7a18' },
    { id: 'kochi_teal', name: 'Metro Teal Express', price: 120, body: 0x0d9488, accent: 0xfef08a, strap: 0x1e293b, swatch: '#0d9488' },
    { id: 'masala_gold', name: 'Golden Masala Vault', price: 220, body: 0xd97706, accent: 0x7f1d1d, strap: 0x451a03, swatch: '#d97706' },
  ],
  decal: [
    { id: 'none', name: 'Clean Bodywork', price: 0, color: null, style: 'none', swatch: '#d1d5db' },
    { id: 'lightning', name: 'Twinky Lightning', price: 90, color: 0xffd23f, style: 'stripe', swatch: '#ffd23f' },
    { id: 'checkered', name: 'Broadway Checkers', price: 150, color: 0x1d1b26, style: 'checker', swatch: '#1d1b26' },
    { id: 'backwater', name: 'Backwater Teal Wave', price: 200, color: 0x14b8a6, style: 'wave', swatch: '#14b8a6' },
  ],
  outfit: [
    { id: 'twinky_jacket', name: 'Twinky Rider Jacket', price: 0, color: 0xff7a18, swatch: '#ff7a18' },
    { id: 'teal_vest', name: 'Kochi Breeze Teal', price: 110, color: 0x0f766e, swatch: '#0f766e' },
    { id: 'midnight_rider', name: 'Midnight Rider', price: 170, color: 0x27303f, swatch: '#27303f' },
    { id: 'onam_kasavu', name: 'Onam Kasavu Cream', price: 240, color: 0xf4ead2, swatch: '#f4ead2' },
  ],
  accessory: [
    { id: 'none', name: 'Standard Trim', price: 0, type: 'none', swatch: '#cbd5e1' },
    { id: 'windscreen', name: 'Retro Windscreen', price: 120, type: 'windscreen', swatch: '#7dd3fc' },
    { id: 'carrier', name: 'Front Chrome Rack', price: 160, type: 'carrier', swatch: '#94a3b8' },
    { id: 'guard', name: 'Chrome Crash Guard', price: 220, type: 'guard', swatch: '#e2e8f0' },
  ],
};

let memoryStore = null;

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const k = '__bun_test__';
      window.localStorage.setItem(k, '1');
      window.localStorage.removeItem(k);
      return window.localStorage;
    }
  } catch (e) {
    // Opaque origin (e.g. JSDOM default) or disabled storage falls back to in-memory store
  }
  return {
    getItem: () => memoryStore,
    setItem: (_k, v) => { memoryStore = v; },
    removeItem: () => { memoryStore = null; },
  };
}

export function defaultSave() {
  return {
    wallet: 0,
    totalEarned: 0,
    timeOfDay: 0.46,
    timeAuto: true,
    upgrades: { bag: 0, insulation: 0, tyres: 0, suspension: 0, turbo: 0 },
    unlockedCosmetics: {
      paint: ['classic_orange'],
      helmet: ['std_orange'],
      backpack: ['twinky_std'],
      decal: ['none'],
      outfit: ['twinky_jacket'],
      accessory: ['none'],
    },
    equippedCosmetics: {
      paint: 'classic_orange',
      helmet: 'std_orange',
      backpack: 'twinky_std',
      decal: 'none',
      outfit: 'twinky_jacket',
      accessory: 'none',
    },
    discoveredRegions: ['kochi'],
    collectedIds: [],
    discoveredSecretOrders: [],
    completedSecretOrders: [],
    chayaVisits: 0,
    guideCompleted: false,
  };
}

export function loadSave() {
  const st = getStorage();
  const base = defaultSave();
  try {
    const raw = st.getItem(SAVE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    return {
      wallet: Math.max(0, Number(parsed.wallet) || 0),
      totalEarned: Math.max(0, Number(parsed.totalEarned) || 0),
      timeOfDay: typeof parsed.timeOfDay === 'number' && Number.isFinite(parsed.timeOfDay) ? ((parsed.timeOfDay % 1) + 1) % 1 : base.timeOfDay,
      timeAuto: parsed.timeAuto !== undefined ? Boolean(parsed.timeAuto) : true,
      upgrades: { ...base.upgrades, ...(parsed.upgrades || {}) },
      unlockedCosmetics: {
        paint: Array.isArray(parsed.unlockedCosmetics?.paint) ? parsed.unlockedCosmetics.paint : base.unlockedCosmetics.paint,
        helmet: Array.isArray(parsed.unlockedCosmetics?.helmet) ? parsed.unlockedCosmetics.helmet : base.unlockedCosmetics.helmet,
        backpack: Array.isArray(parsed.unlockedCosmetics?.backpack) ? parsed.unlockedCosmetics.backpack : base.unlockedCosmetics.backpack,
        decal: Array.isArray(parsed.unlockedCosmetics?.decal) ? parsed.unlockedCosmetics.decal : base.unlockedCosmetics.decal,
        outfit: Array.isArray(parsed.unlockedCosmetics?.outfit) ? parsed.unlockedCosmetics.outfit : base.unlockedCosmetics.outfit,
        accessory: Array.isArray(parsed.unlockedCosmetics?.accessory) ? parsed.unlockedCosmetics.accessory : base.unlockedCosmetics.accessory,
      },
      equippedCosmetics: { ...base.equippedCosmetics, ...(parsed.equippedCosmetics || {}) },
      discoveredRegions: Array.isArray(parsed.discoveredRegions) && parsed.discoveredRegions.length
        ? parsed.discoveredRegions
        : base.discoveredRegions,
      collectedIds: Array.isArray(parsed.collectedIds) ? parsed.collectedIds : base.collectedIds,
      discoveredSecretOrders: Array.isArray(parsed.discoveredSecretOrders) ? parsed.discoveredSecretOrders : [],
      completedSecretOrders: Array.isArray(parsed.completedSecretOrders) ? parsed.completedSecretOrders : [],
      chayaVisits: Math.max(0, Number(parsed.chayaVisits) || 0),
      guideCompleted: Boolean(parsed.guideCompleted),
    };
  } catch (e) {
    return base;
  }
}

export function writeSave(save) {
  const st = getStorage();
  try {
    st.setItem(SAVE_KEY, JSON.stringify({
      wallet: Math.max(0, Math.round(save.wallet)),
      totalEarned: Math.max(0, Math.round(save.totalEarned || 0)),
      timeOfDay: save.timeOfDay ?? 0.46,
      timeAuto: save.timeAuto ?? true,
      upgrades: save.upgrades,
      unlockedCosmetics: save.unlockedCosmetics,
      equippedCosmetics: save.equippedCosmetics,
      discoveredRegions: Array.isArray(save.discoveredRegions) ? save.discoveredRegions : ['kochi'],
      collectedIds: Array.isArray(save.collectedIds) ? save.collectedIds : [],
      discoveredSecretOrders: Array.isArray(save.discoveredSecretOrders) ? save.discoveredSecretOrders : [],
      completedSecretOrders: Array.isArray(save.completedSecretOrders) ? save.completedSecretOrders : [],
      chayaVisits: Math.max(0, Number(save.chayaVisits) || 0),
      guideCompleted: Boolean(save.guideCompleted),
    }));
  } catch (e) { /* ignore quota issues */ }
}

export function clearSave() {
  const st = getStorage();
  try { st.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
  memoryStore = null;
}

export function getScooterStats(upgrades) {
  const u = upgrades || {};
  const bagLv = u.bag || 0;
  const insLv = u.insulation || 0;
  const tyreLv = u.tyres || 0;
  const suspLv = u.suspension || 0;
  const turboLv = u.turbo || 0;

  return {
    bagCapacity: bagLv >= 3 ? 3 : bagLv >= 2 ? 2 : 1,
    tipMult: [1.0, 1.1, 1.2, 1.35][bagLv] || 1.0,
    hazardDamage: [5, 4, 3, 2][insLv] || 5,
    gripMult: [1.0, 1.18, 1.36, 1.55][tyreLv] || 1.0,
    steerAuthBoost: [1.0, 1.08, 1.16, 1.24][tyreLv] || 1.0,
    potholeSlowTime: [0.45, 0.3, 0.18, 0.08][suspLv] || 0.45,
    landingKeep: [0.85, 0.9, 0.95, 0.99][suspLv] || 0.85,
    jumpImpulse: [9.5, 10.15, 10.8, 11.4][suspLv] || 9.5,
    shakeMult: [1.0, 0.8, 0.6, 0.4][suspLv] || 1.0,
    normalMaxV: [30, 31.5, 33, 34.5][turboLv] || 30,
    boostMaxV: [40, 43, 46, 49][turboLv] || 40,
    boostAccel: [22, 25, 28, 31][turboLv] || 22,
  };
}

export function computeDeliveryReward({ special, foodPct, timeLeft, upgrades }) {
  const stats = getScooterStats(upgrades);
  const f = Math.round(foodPct);
  const pristine = f >= REWARDS.cleanThreshold;
  const perfect = f >= REWARDS.perfectThreshold;

  const base = special ? REWARDS.specialBase : REWARDS.normalBase;
  const cleanBonus = pristine ? REWARDS.cleanBonus : 0;
  const perfectBonus = perfect ? REWARDS.perfectBonus : 0;
  const pay = Math.round((pristine ? base : base * 0.65) + cleanBonus + perfectBonus);

  const rawTimeBonus = Math.max(0, timeLeft) * REWARDS.fastPerSec;
  const rawTip = pristine ? f * 0.22 + rawTimeBonus : f * 0.1;
  const tip = Math.round(rawTip * stats.tipMult);
  const stars = f >= 92 ? 5 : f >= 80 ? 4 : f >= 55 ? 3 : 2;
  return { pay, tip, total: pay + tip, stars, pristine, perfect };
}
