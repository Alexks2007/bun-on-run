// Central Kochi District Configuration System
// Defines architectural identity, streetscape, props, vegetation, NPC population, and atmosphere per district.

export const DISTRICTS = {
  fort_kochi: {
    id: 'fort_kochi',
    name: 'Fort Kochi',
    tagline: 'Heritage Coast & Chinese Nets',
    architecture: {
      styles: ['heritage_cafe', 'traditional_kerala'],
      minFloors: 1,
      maxFloors: 2,
      setback: 2.3,
      spacing: 3.2,
      roofStyle: 'mangalore_tile',
    },
    props: {
      lampStyle: 'heritage',
      hasNets: true,
      hasArtBoards: true,
    },
    npc: {
      density: 7,
      archetypeWeights: { touristCam: 0.36, casualMan: 0.16, casualWoman: 0.16, keralaMundu: 0.16, keralaSaree: 0.1, shopkeeper: 0.06 },
      behaviors: ['walk', 'waterfront', 'shop', 'social'],
      timeActivity: { sunrise: 0.65, day: 0.95, sunset: 1.15, night: 0.45 },
    },
    atmosphere: {
      fogTint: 0xffe9cf,
      tintStrength: 0.12,
      ambientPitch: 220,
    },
  },

  broadway: {
    id: 'broadway',
    name: 'Broadway Market',
    tagline: 'Dense Ernakulam Commercial Hub',
    architecture: {
      styles: ['market_shop', 'mixed_commercial'],
      minFloors: 1,
      maxFloors: 3,
      setback: 1.5,
      spacing: 1.1,
      roofStyle: 'flat_parapet',
    },
    props: {
      lampStyle: 'market',
      hasStalls: true,
      hasCables: true,
    },
    npc: {
      density: 14,
      archetypeWeights: { shopkeeper: 0.24, casualMan: 0.24, casualWoman: 0.24, keralaMundu: 0.12, keralaSaree: 0.12, officeMan: 0.04 },
      behaviors: ['walk', 'shop', 'cross', 'social'],
      timeActivity: { sunrise: 0.5, day: 1.05, sunset: 1.25, night: 0.65 },
    },
    atmosphere: {
      fogTint: 0xfff0dd,
      tintStrength: 0.08,
      ambientPitch: 310,
    },
  },

  infopark: {
    id: 'infopark',
    name: 'Kakkanad / Infopark',
    tagline: 'Modern IT & Corporate District',
    architecture: {
      styles: ['glass_tower', 'modern_apartment'],
      minFloors: 3,
      maxFloors: 6,
      setback: 4.5,
      spacing: 5.5,
      roofStyle: 'modern_crown',
    },
    props: {
      lampStyle: 'modern',
      hasMedianPlanters: true,
    },
    npc: {
      density: 8,
      archetypeWeights: { officeMan: 0.42, officeWoman: 0.42, casualMan: 0.08, casualWoman: 0.08 },
      behaviors: ['office', 'walk', 'cross', 'social'],
      timeActivity: { sunrise: 0.4, day: 1.25, sunset: 0.75, night: 0.2 },
    },
    atmosphere: {
      fogTint: 0xdaf0ff,
      tintStrength: 0.1,
      ambientPitch: 260,
    },
  },

  marine_drive: {
    id: 'marine_drive',
    name: 'Marine Drive',
    tagline: 'Backwater Promenade & Towers',
    architecture: {
      styles: ['waterfront_tower', 'waterfront_cafe'],
      minFloors: 4,
      maxFloors: 7,
      setback: 3.4,
      spacing: 3.8,
      roofStyle: 'flat_parapet',
    },
    props: {
      lampStyle: 'promenade',
      hasPromenadeBenches: true,
    },
    npc: {
      density: 9,
      archetypeWeights: { casualMan: 0.24, casualWoman: 0.24, touristCam: 0.24, officeMan: 0.1, officeWoman: 0.1, keralaSaree: 0.08 },
      behaviors: ['waterfront', 'walk', 'social'],
      timeActivity: { sunrise: 0.7, day: 0.85, sunset: 1.35, night: 0.7 },
    },
    atmosphere: {
      fogTint: 0xdff5ff,
      tintStrength: 0.1,
      ambientPitch: 195,
    },
  },

  lulu: {
    id: 'lulu',
    name: 'Lulu Mall District',
    tagline: 'Shopping, Dining & Entertainment',
    architecture: {
      styles: ['mall_complex', 'modern_commercial'],
      minFloors: 2,
      maxFloors: 4,
      setback: 3.2,
      spacing: 3.5,
      roofStyle: 'modern_crown',
    },
    props: {
      lampStyle: 'modern',
      hasDropoffBay: true,
    },
    npc: {
      density: 9,
      archetypeWeights: { casualMan: 0.28, casualWoman: 0.28, touristCam: 0.18, officeMan: 0.12, officeWoman: 0.14 },
      behaviors: ['walk', 'shop', 'social', 'cross'],
      timeActivity: { sunrise: 0.35, day: 1.0, sunset: 1.3, night: 0.8 },
    },
    atmosphere: {
      fogTint: 0xffe8d6,
      tintStrength: 0.08,
      ambientPitch: 290,
    },
  },

  cherai: {
    id: 'cherai',
    name: 'Cherai Coast',
    tagline: 'Palm Groves, Beach & Shacks',
    architecture: {
      styles: ['beach_shack', 'coastal_house'],
      minFloors: 1,
      maxFloors: 1,
      setback: 3.0,
      spacing: 4.8,
      roofStyle: 'mangalore_tile',
    },
    props: {
      lampStyle: 'heritage',
      hasBeachPaths: true,
      hasFishingProps: true,
    },
    npc: {
      density: 5,
      archetypeWeights: { touristCam: 0.35, keralaMundu: 0.3, casualMan: 0.15, casualWoman: 0.12, shopkeeper: 0.08 },
      behaviors: ['waterfront', 'walk', 'shop'],
      timeActivity: { sunrise: 0.8, day: 0.95, sunset: 1.2, night: 0.25 },
    },
    atmosphere: {
      fogTint: 0xffefd4,
      tintStrength: 0.14,
      ambientPitch: 185,
    },
  },

  residential: {
    id: 'residential',
    name: 'Residential Kochi',
    tagline: 'Leafy Homes & Tea Corners',
    architecture: {
      styles: ['traditional_kerala', 'modern_kerala', 'corner_chaya'],
      minFloors: 1,
      maxFloors: 3,
      setback: 3.2,
      spacing: 4.0,
      roofStyle: 'mangalore_tile',
    },
    props: {
      lampStyle: 'market',
      hasCables: true,
    },
    npc: {
      density: 6,
      archetypeWeights: { keralaMundu: 0.32, keralaSaree: 0.28, casualMan: 0.18, casualWoman: 0.16, shopkeeper: 0.06 },
      behaviors: ['walk', 'shop', 'social'],
      timeActivity: { sunrise: 0.75, day: 0.9, sunset: 1.0, night: 0.25 },
    },
    atmosphere: {
      fogTint: 0xe6f5e4,
      tintStrength: 0.08,
      ambientPitch: 205,
    },
  },
};

export function getDistrictAt(x, z) {
  if (z > 105 && x < -75) return DISTRICTS.fort_kochi;
  if (z > 105 && x >= -75 && x <= 175) return DISTRICTS.marine_drive;
  if (x > 240 && z > 10) return DISTRICTS.cherai;
  if (x > 115 && z >= -20 && z <= 105) return DISTRICTS.lulu;
  if (x >= 85 && z < -20) return DISTRICTS.infopark;
  if (x < -75 && z < -20) return DISTRICTS.residential;
  if (z < -30 && x >= -75 && x < 85) return DISTRICTS.residential;
  if (x < -195 && z >= -20) return DISTRICTS.fort_kochi;
  return DISTRICTS.broadway;
}
