import * as THREE from 'three';

export type MaterialBatchId = 'batch-a' | 'batch-b' | 'batch-c' | 'batch-d' | 'framed-artwork';
export type MaterialPresetId =
  | 'web04a-baseline'
  | 'batch-a'
  | 'batch-ab'
  | 'batch-abc'
  | 'web04b-candidate'
  | 'web04d-candidate';

export interface MaterialOverrideSpec {
  /** Multiplies the material's WEB04A baseline linear color (never replaces source textures). */
  colorMultiplyHex?: string;
  roughness?: number;
  metalness?: number;
  envMapIntensity?: number;
  normalScale?: number;
  emissiveIntensity?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  sheen?: number;
  sheenRoughness?: number;
  sheenColorHex?: string;
  specularIntensity?: number;
  anisotropy?: number;
  side?: THREE.Side;
  /** Optional per-material texture anisotropy boost (clamped to GPU max). */
  textureAnisotropy?: number;
}

export interface MaterialBatchDefinition {
  id: MaterialBatchId;
  label: string;
  overrides: Record<string, MaterialOverrideSpec>;
}

/**
 * WEB04B Photorealistic Material & Surface Overrides organized in 4 controlled batches.
 * Every override is applied at runtime on top of a captured WEB04A baseline snapshot,
 * preserving all source textures, wallpapers, UVs, and Blender assets untouched.
 */
export const MATERIAL_BATCHES: Record<MaterialBatchId, MaterialBatchDefinition> = {
  'framed-artwork': {
    id: 'framed-artwork',
    label: 'WEB04D Framed Artwork',
    overrides: {
      // Reduce the print's broad specular veil. The glazing supplies its own subtle reflection.
      'Forest Guardian | Replaceable printed image': { specularIntensity: 0.08 },
    },
  },
  // Batch A: Mechanical keyboard, mouse, wooden desktop, and green cutting mat
  'batch-a': {
    id: 'batch-a',
    label: 'Batch A — Keyboard, Mouse, Desktop & Cutting Mat',
    overrides: {
      // Mechanical keyboard: soften high-frequency micrograin_pbt_normal (1.0 -> 0.22)
      // to remove specular aliasing while preserving crisp creamy-white vs rich purple PBT contrast
      'Keyboard | Warm off-white PBT': {
        roughness: 0.56,
        normalScale: 0.22,
        specularIntensity: 0.38,
        envMapIntensity: 0.82,
      },
      'Keyboard | Lavender PBT': {
        colorMultiplyHex: '#e2d4ec',
        roughness: 0.54,
        normalScale: 0.22,
        specularIntensity: 0.38,
        envMapIntensity: 0.66,
      },
      'Keyboard | Deep-violet PBT': {
        colorMultiplyHex: '#dec8ec',
        roughness: 0.5,
        normalScale: 0.22,
        specularIntensity: 0.4,
        envMapIntensity: 0.68,
      },
      'Keyboard | Satin violet chassis': {
        colorMultiplyHex: '#d4bee2',
        roughness: 0.48,
        clearcoat: 0.06,
        clearcoatRoughness: 0.36,
        specularIntensity: 0.44,
        envMapIntensity: 0.7,
      },
      'Keyboard | Anodized switch plate': {
        roughness: 0.52,
        metalness: 0.22,
        envMapIntensity: 0.5,
      },
      'Keyboard | Plum chassis seam': {
        roughness: 0.6,
        envMapIntensity: 0.45,
      },
      'Keyboard | Plum legends': {
        roughness: 0.72,
        envMapIntensity: 0.45,
      },
      'Keyboard | Warm white legends': {
        roughness: 0.68,
        envMapIntensity: 0.62,
      },

      // Mouse: sleek satin-matte charcoal polymer
      'Mouse | Matte charcoal polymer': {
        roughness: 0.5,
        normalScale: 0.22,
        clearcoat: 0.04,
        clearcoatRoughness: 0.4,
        specularIntensity: 0.54,
        envMapIntensity: 0.92,
      },
      'Mouse | Satin graphite controls': {
        roughness: 0.34,
        envMapIntensity: 0.95,
      },
      'Mouse | Lower graphite frame': {
        roughness: 0.48,
        envMapIntensity: 0.65,
      },

      // Wooden desktop: warm oiled-oak richness, subtle grain relief, soft directional sheen
      'Desk | Natural oiled oak': {
        colorMultiplyHex: '#dbc5af',
        roughness: 0.82,
        normalScale: 0.6,
        clearcoat: 0.16,
        clearcoatRoughness: 0.35,
        specularIntensity: 0.54,
        envMapIntensity: 1.0,
        textureAnisotropy: 16,
      },

      // Green cutting mat: darker velvety matte PVC, tamed grid normal contrast at oblique angles
      'Desk Mat | Matte self-healing green surface': {
        colorMultiplyHex: '#a4b2a5',
        roughness: 0.84,
        normalScale: 0.16,
        specularIntensity: 0.28,
        envMapIntensity: 0.42,
        textureAnisotropy: 16,
      },
      'Desk Mat | Dark green PVC edge': {
        colorMultiplyHex: '#b2beb3',
        roughness: 0.74,
        envMapIntensity: 0.45,
      },
    },
  },

  // Batch B: Ultrawide monitor and laptop screens (source emissiveMaps untouched)
  'batch-b': {
    id: 'batch-b',
    label: 'Batch B — Monitor & Laptop Displays',
    overrides: {
      // Keep Observatory Terrace wallpaper strictly untouched; sit in AgX's peak blue-sky saturation
      // zone (0.90) while eliminating diffuse/specular front-fill glare veil
      'Display | Ultrawide Monitor Content': {
        colorMultiplyHex: '#000000',
        emissiveIntensity: 0.9,
        roughness: 0.26,
        clearcoat: 0.02,
        clearcoatRoughness: 0.28,
        specularIntensity: 0.06,
        envMapIntensity: 0.06,
        textureAnisotropy: 16,
      },
      'Display | Laptop Content': {
        colorMultiplyHex: '#000000',
        emissiveIntensity: 0.92,
        roughness: 0.26,
        clearcoat: 0.04,
        clearcoatRoughness: 0.26,
        specularIntensity: 0.12,
        envMapIntensity: 0.12,
        textureAnisotropy: 16,
      },
    },
  },

  // Batch C: Goku collectible, miniature cars, and metallic accessories
  'batch-c': {
    id: 'batch-c',
    label: 'Batch C — Goku, Miniature Cars & Metallic Accessories',
    overrides: {
      // Goku collectible: preserve vibrant peach skin & rich orange gi (no muddy darkening);
      // refine PVC skin & gi roughness/specular without plastic shine
      Mat_0: {
        roughness: 0.54,
        specularIntensity: 0.34,
        envMapIntensity: 0.62,
      },
      Mat_7: {
        roughness: 0.54,
        specularIntensity: 0.34,
        envMapIntensity: 0.62,
      },
      Mat_8: {
        roughness: 0.54,
        specularIntensity: 0.34,
        envMapIntensity: 0.62,
      },
      Mat_1: {
        roughness: 0.72,
        specularIntensity: 0.3,
        envMapIntensity: 0.55,
      },
      Mat_2: {
        roughness: 0.72,
        specularIntensity: 0.3,
        envMapIntensity: 0.55,
      },
      Mat_3: {
        roughness: 0.72,
        specularIntensity: 0.3,
        envMapIntensity: 0.55,
      },
      Mat_6: {
        roughness: 0.72,
        specularIntensity: 0.3,
        envMapIntensity: 0.55,
      },
      Mat_12: {
        roughness: 0.72,
        specularIntensity: 0.3,
        envMapIntensity: 0.55,
      },
      Mat_4: { roughness: 0.86, specularIntensity: 0.24, envMapIntensity: 0.45 },
      Mat_5: { roughness: 0.86, specularIntensity: 0.24, envMapIntensity: 0.45 },
      Mat_9: { roughness: 0.86, specularIntensity: 0.24, envMapIntensity: 0.45 },
      Mat_10: { roughness: 0.86, specularIntensity: 0.24, envMapIntensity: 0.45 },
      Mat_11: { roughness: 0.86, specularIntensity: 0.24, envMapIntensity: 0.45 },
      'material.001': {
        roughness: 0.44,
        specularIntensity: 0.55,
        envMapIntensity: 0.95,
      },
      'Goku | Black round display base': {
        roughness: 0.26,
        clearcoat: 0.18,
        clearcoatRoughness: 0.24,
        envMapIntensity: 1.0,
      },

      // Miniature cars: fix clearcoatRoughness=0.0 aliasing & restore vivid automotive paint pop
      'Yellow supercar | Paint_Silver': {
        roughness: 0.2,
        metalness: 0.28,
        clearcoat: 0.65,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.95,
      },
      'Yellow supercar | Carbon': {
        roughness: 0.32,
        metalness: 0.18,
        normalScale: 0.42,
        clearcoat: 0.65,
        clearcoatRoughness: 0.14,
        envMapIntensity: 1.0,
      },
      'Yellow supercar | Glass': {
        roughness: 0.07,
        metalness: 0.1,
        envMapIntensity: 1.25,
      },
      'Yellow supercar | Wheel_Metal_Atlas': {
        envMapIntensity: 1.75,
      },
      'Yellow supercar | Wheel_FR_Tire_Atlas': {
        roughness: 0.92,
        normalScale: 0.5,
        envMapIntensity: 0.45,
      },
      'Yellow supercar | Wheel_RR_Tire_Atlas': {
        roughness: 0.92,
        normalScale: 0.5,
        envMapIntensity: 0.45,
      },
      'Yellow supercar | Opaque_Atlas': {
        normalScale: 0.5,
        envMapIntensity: 0.9,
        textureAnisotropy: 16,
      },

      'Cased sports car | Paint_Racing_Blue': {
        roughness: 0.2,
        metalness: 0.16,
        clearcoat: 0.6,
        clearcoatRoughness: 0.07,
        envMapIntensity: 1.75,
      },
      'Cased sports car | Carbon': {
        roughness: 0.32,
        normalScale: 0.42,
        clearcoat: 0.65,
        clearcoatRoughness: 0.14,
        envMapIntensity: 1.0,
      },
      'Cased sports car | Wheel_Metal_Atlas': {
        envMapIntensity: 1.7,
      },

      'Vintage racer | paint': {
        roughness: 0.2,
        metalness: 0.16,
        clearcoat: 0.6,
        clearcoatRoughness: 0.07,
        envMapIntensity: 1.75,
      },
      'Vintage racer | accent': {
        roughness: 0.24,
        clearcoat: 0.48,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.4,
      },
      'Vintage racer | alloy': {
        roughness: 0.24,
        metalness: 0.82,
        envMapIntensity: 1.6,
      },
      'Vintage racer | rubber': {
        roughness: 0.92,
        envMapIntensity: 0.4,
      },

      // Metallic accessories: light bar, desk lamp, laptop, astronaut visor, shelf helmet
      'Light bar | Brushed warm aluminum': {
        roughness: 0.76,
        metalness: 0.9,
        anisotropy: 0.52,
        clearcoat: 0.12,
        clearcoatRoughness: 0.22,
        envMapIntensity: 1.55,
      },
      'Desk lamp | Matte black coated aluminum': {
        roughness: 0.34,
        metalness: 0.62,
        normalScale: 0.3,
        clearcoat: 0.12,
        clearcoatRoughness: 0.22,
        envMapIntensity: 1.3,
      },
      'Desk lamp | Graphite stem and fittings': {
        roughness: 0.3,
        metalness: 0.72,
        clearcoat: 0.12,
        clearcoatRoughness: 0.2,
        envMapIntensity: 1.3,
      },
      'Laptop | Bead-blasted graphite aluminum': {
        roughness: 0.36,
        metalness: 0.76,
        normalScale: 0.25,
        clearcoat: 0.06,
        clearcoatRoughness: 0.28,
        envMapIntensity: 1.45,
      },
      'Laptop | Machined aluminum edge': {
        roughness: 0.22,
        metalness: 0.84,
        envMapIntensity: 1.55,
      },
      'Astronaut | Polished gold visor': {
        roughness: 0.15,
        metalness: 0.9,
        envMapIntensity: 1.85,
      },
      'Shelf helmet | Smoky olive enamel': {
        metalness: 0.46,
        clearcoat: 0.44,
        clearcoatRoughness: 0.09,
        envMapIntensity: 1.65,
      },
      'Shelf helmet | Smoke-tinted visor': {
        roughness: 0.16,
        metalness: 0.64,
        clearcoat: 0.46,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.7,
      },
      'Shelf charm | Deep red lacquer': {
        roughness: 0.3,
        metalness: 0.36,
        clearcoat: 0.44,
        clearcoatRoughness: 0.09,
        envMapIntensity: 1.45,
      },
      'Over-ear | Brushed aluminium slider': {
        roughness: 0.32,
        normalScale: 0.35,
        anisotropy: 0.3,
        envMapIntensity: 1.4,
      },
      'Over-ear | Protein leather over memory foam': {
        roughness: 0.56,
        normalScale: 0.55,
        sheen: 0.14,
        sheenRoughness: 0.62,
        envMapIntensity: 0.75,
      },
    },
  },

  // Batch D: Pegboard & hole interiors, foliage, tapestry, and transparent materials
  'batch-d': {
    id: 'batch-d',
    label: 'Batch D — Pegboard, Foliage, Tapestry & Transparent Glass',
    overrides: {
      // Deepen drilled birch hole walls; remaining tiny bright wall crescent behind through-holes
      // comes from the 1.5cm unoccluded gap to Room | Continuous main wall (requires WEB04C SSAO).
      'Pegboard | Exposed birch core': {
        colorMultiplyHex: '#30251c',
        roughness: 0.96,
        normalScale: 0.28,
        specularIntensity: 0.08,
        envMapIntensity: 0.12,
      },
      'Pegboard | Warm laminated birch': {
        colorMultiplyHex: '#f2eae2',
        normalScale: 0.55,
        specularIntensity: 0.46,
        envMapIntensity: 0.72,
        textureAnisotropy: 16,
      },
      'Pegboard | Recess and fastener slots': {
        roughness: 0.84,
        envMapIntensity: 0.22,
      },
      'Pegboard accessories | Dark coated steel': {
        roughness: 0.42,
        metalness: 0.45,
        envMapIntensity: 1.0,
      },

      // Foliage: fix clearcoatRoughness=0.0 specular aliasing, add soft botanical sheen
      'Trailing plant | Dark waxy green': {
        clearcoat: 0.14,
        clearcoatRoughness: 0.24,
        sheen: 0.16,
        sheenRoughness: 0.64,
        normalScale: 0.65,
        envMapIntensity: 0.85,
      },
      'Trailing plant | Deep mature green': {
        clearcoat: 0.14,
        clearcoatRoughness: 0.24,
        sheen: 0.16,
        sheenRoughness: 0.64,
        normalScale: 0.65,
        envMapIntensity: 0.85,
      },
      'Trailing plant | Pale golden-green': {
        clearcoat: 0.12,
        clearcoatRoughness: 0.26,
        sheen: 0.18,
        sheenRoughness: 0.62,
        normalScale: 0.65,
        envMapIntensity: 0.85,
      },
      'Trailing plant | Tender lime growth': {
        clearcoat: 0.12,
        clearcoatRoughness: 0.26,
        sheen: 0.18,
        sheenRoughness: 0.62,
        normalScale: 0.65,
        envMapIntensity: 0.85,
      },
      'Trailing plant | Warm olive': {
        clearcoat: 0.12,
        clearcoatRoughness: 0.25,
        sheen: 0.16,
        sheenRoughness: 0.64,
        normalScale: 0.65,
        envMapIntensity: 0.85,
      },

      // Tapestry: conservative refinement preserving Sukuna artwork, UVs, and _pin_weight
      'Tapestry | Printed matte cotton': {
        normalScale: 0.58,
        sheen: 0.14,
        sheenRoughness: 0.74,
        specularIntensity: 0.38,
        envMapIntensity: 0.78,
        textureAnisotropy: 16,
      },

      // Transparent acrylic & TWS charging case: crisp physical glass edges & specular rim gleam
      'Display case | Optically clear PMMA': {
        roughness: 0.014,
        clearcoat: 0.42,
        clearcoatRoughness: 0.02,
        envMapIntensity: 1.15,
      },
      'Display case | Polished clear seams': {
        roughness: 0.03,
        clearcoat: 0.62,
        clearcoatRoughness: 0.025,
        envMapIntensity: 1.4,
      },
      'TWS | Clear molded polycarbonate': {
        roughness: 0.065,
        clearcoat: 0.58,
        clearcoatRoughness: 0.03,
        envMapIntensity: 1.8,
      },
      'TWS | Neutral smoked cap resin': {
        roughness: 0.075,
        clearcoat: 0.64,
        clearcoatRoughness: 0.03,
        envMapIntensity: 1.9,
      },
      'TWS | Transparent stem polymer': {
        roughness: 0.065,
        clearcoat: 0.44,
        clearcoatRoughness: 0.035,
        envMapIntensity: 1.5,
      },
    },
  },
};

export const MATERIAL_PRESET_BATCHES: Record<MaterialPresetId, MaterialBatchId[]> = {
  'web04a-baseline': [],
  'batch-a': ['batch-a'],
  'batch-ab': ['batch-a', 'batch-b'],
  'batch-abc': ['batch-a', 'batch-b', 'batch-c'],
  'web04b-candidate': ['batch-a', 'batch-b', 'batch-c', 'batch-d'],
  'web04d-candidate': ['batch-a', 'batch-b', 'batch-c', 'batch-d', 'framed-artwork'],
};

export const ACTIVE_DEFAULT_MATERIAL_PRESET: MaterialPresetId = 'web04d-candidate';
