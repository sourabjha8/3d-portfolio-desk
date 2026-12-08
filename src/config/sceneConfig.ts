export type QualityTier = 'ultra' | 'high' | 'balanced' | 'low';
export type ShadowFilterMode = 'pcf' | 'vsm';
export type LightingPresetId =
  | 'web03-baseline'
  | 'variant-b-sun-rebalance'
  | 'variant-c-window-shadow-ibl'
  | 'web04a-candidate';

export interface QualityPresetConfig {
  tier: QualityTier;
  label: string;
  pixelRatioCap: number;
  maxRenderPixels: number;
  hdrMsaaSamples: 0 | 2 | 4;
  transmissionResolutionScale: number;
  cacheShadows: boolean;
  sunShadowMapSize: number;
  windowBounceShadowMapSize: number;
  windowBounceCastShadow: boolean;
  deskLampShadowMapSize: number;
  deskLampCastShadow: boolean;
  lightBarCastShadow: boolean;
  usePhysicalTransmission: boolean;
  maxAnisotropyCap: number;
  envIntensityMultiplier: number;
}

export interface LightingPresetConfig {
  id: LightingPresetId;
  label: string;
  description: string;
  exposure: number;
  environmentIntensity: number;
  shadowFilter: ShadowFilterMode;
  sun: {
    color: string;
    intensity: number;
    frustumHalfWidth: number;
    frustumTop: number;
    frustumBottom: number;
    bias: number;
    normalBias: number;
    radius: number;
  };
  windowBounce: {
    enabled: boolean;
    color: string;
    intensity: number;
    angleRad: number;
    penumbra: number;
    distance: number;
    decay: number;
    castShadow: boolean;
    shadowIntensity: number;
    shadowBias: number;
    shadowNormalBias: number;
    shadowRadius: number;
  };
  ambientFill: {
    skyColor: string;
    groundColor: string;
    intensity: number;
  };
  frontLeftSoftFill: {
    color: string;
    intensity: number;
    angleRad: number;
    penumbra: number;
    distance: number;
    decay: number;
  };
  deskBounceFill: {
    color: string;
    intensity: number;
    angleRad: number;
    penumbra: number;
    distance: number;
    decay: number;
  };
  deskLamp: {
    color: string;
    intensity: number;
    angleRad: number;
    penumbra: number;
    distance: number;
    decay: number;
    shadowBias: number;
    shadowNormalBias: number;
    shadowRadius: number;
    shadowIntensity: number;
  };
  pegboardMiniLamp: {
    color: string;
    intensity: number;
    distance: number;
    decay: number;
  };
  upperWallAttenuation: {
    sunStrength: number;
    bounceStrength: number;
  };
}

export const ASSET_URLS = {
  workspaceGlb: '/models/workspace.glb',
  environmentExr: '/environment/workspace-golden-hour.exr',
  windowShadowMaskGlb: '/environment/window-shadow-mask.glb',
  windowShadowProjectionMask: '/environment/window-shadow-projection-mask.png',
  upperWallAttenuationMask: '/environment/upper-wall-attenuation-mask.png',
  basisDecoderPath: '/decoders/basis/',
} as const;

/**
 * Approved Hero Camera — STRICT PRESERVATION from Blender WEB02D/WEB02E.
 * Never modify position, quaternion, FOV, or clipping range of the hero camera.
 */
export const HERO_CAMERA_SPEC = {
  blenderName: 'Camera_R04C_A | Reference Match',
  threejsName: 'Camera_R04C_A_|_Reference_Match',
  focusObjectName: 'Focus_R04C_Monitor_Left_Center',
  positionThreeJs: [-0.525422, 0.835136, 1.20041] as const,
  quaternionXyzwThreeJs: [0.08312, -0.255986, 0.022099, 0.962847] as const,
  vfovDeg16x9: 41.284046,
  hfovDeg16x9: 67.621335,
  aspect16x9: 16 / 9,
  near: 0.025,
  far: 30.0,
  focusTargetThreeJs: [-0.12, 1.025, 0.174] as const,
  opticalAxisFocusDepthM: 1.10861,
  euclideanFocusDistanceM: 1.119791,
  fStop: 4.0,
} as const;

/**
 * Verified Blender world-space light coordinates & orientations (Three.js Y-up)
 * from docs/WEB02D_LIGHTING_MANIFEST.json.
 */
export const VERIFIED_LIGHT_GEOMETRY = {
  sun: {
    direction: [-0.309983, -0.419977, -0.852953] as const,
    shadowTarget: [0.42, 1.24, -0.15] as const,
    shadowDistanceBack: 6.2,
    near: 0.5,
    far: 12.5,
  },
  windowBounce: {
    // Blender 'Warm window bounce' (18.2W DISK, 99° spread, castShadow=true)
    position: [1.28, 1.66, 0.52] as const,
    direction: [-0.779952, -0.548074, -0.302143] as const,
    target: [0.188, 0.893, 0.097] as const,
  },
  frontLeftSoftFill: {
    // Blender 'Soft ambient fill' (8.1W DISK)
    position: [-0.76, 1.3, 1.16] as const,
    target: [-0.15, 0.82, 0.25] as const,
  },
  deskBounceFill: {
    // Blender 'Desk-level reflected daylight' (3.65W RECT)
    position: [0.883, 0.892, 0.634] as const,
    target: [-0.12, 0.78, 0.35] as const,
  },
  deskLamp: {
    parentController: 'CTRL_DeskLamp',
    worldPosition: [0.603346, 1.183305, -0.043] as const,
    targetWorldPosition: [0.603346, 0.74, -0.043] as const,
  },
  pegboardMiniLamp: {
    parentController: 'CTRL_PegboardMiniLamp',
    worldPosition: [-0.829, 1.07673, -0.14] as const,
  },
  monitorLightBar: {
    parentController: 'CTRL_MonitorLightBar',
    diffuserMaterialName: 'Light bar | Frosted warm-neutral lens',
    color: '#fff1d9',
    emissiveHex: '#ffebd2',
    restingIntensity: 0.0,
    activeIntensity: 4.5,
    activeEmissiveIntensity: 3.5,
    worldPosition: [0.000933, 1.240798, 0.140833] as const,
    targetWorldPosition: [-0.097379, 0.77667, 0.60678] as const,
    angleRad: 0.9076,
    penumbra: 0.72,
    distance: 1.6,
    decay: 2.0,
  },
  upperWallFlag: {
    // Verified plane from WEB02D_LIGHTING_MANIFEST.json ('Lighting | Upper gallery soft sun flag')
    planeZ: -0.104,
    minX: -0.621841,
    maxX: 0.748159,
    minY: 1.3417,
    maxY: 1.9117,
  },
} as const;

/**
 * Controlled lighting comparison presets for WEB04A (A / B / C / D).
 * Every preset is 100% recoverable at runtime via LightingManager.applyPreset().
 */
export const LIGHTING_PRESETS: Record<LightingPresetId, LightingPresetConfig> = {
  'web03-baseline': {
    id: 'web03-baseline',
    label: 'A — WEB03 Baseline',
    description: 'Original WEB03 runtime lighting prior to WEB04A reconstruction.',
    exposure: 0.8,
    environmentIntensity: 0.48,
    shadowFilter: 'pcf',
    sun: {
      color: '#ffcca0',
      intensity: 4.6,
      frustumHalfWidth: 2.55,
      frustumTop: 2.35,
      frustumBottom: -1.95,
      bias: -0.00035,
      normalBias: 0.015,
      radius: 3.4,
    },
    windowBounce: {
      enabled: false,
      color: '#ffdabc',
      intensity: 0.0,
      angleRad: 0.9,
      penumbra: 0.88,
      distance: 4.6,
      decay: 1.65,
      castShadow: false,
      shadowIntensity: 0.85,
      shadowBias: -0.0003,
      shadowNormalBias: 0.014,
      shadowRadius: 5.0,
    },
    ambientFill: {
      skyColor: '#d0dce8',
      groundColor: '#875c3c',
      intensity: 0.1,
    },
    frontLeftSoftFill: {
      color: '#fff4ea',
      intensity: 1.15,
      angleRad: 1.15,
      penumbra: 0.92,
      distance: 3.1,
      decay: 1.8,
    },
    deskBounceFill: {
      color: '#ffdcb6',
      intensity: 0.65,
      angleRad: 1.1,
      penumbra: 0.9,
      distance: 2.4,
      decay: 1.8,
    },
    deskLamp: {
      color: '#ffab5e',
      intensity: 6.4,
      angleRad: 0.82,
      penumbra: 0.72,
      distance: 2.5,
      decay: 2.0,
      shadowBias: -0.0004,
      shadowNormalBias: 0.012,
      shadowRadius: 2.6,
      shadowIntensity: 1.0,
    },
    pegboardMiniLamp: {
      color: '#ffbf85',
      intensity: 0.35,
      distance: 0.95,
      decay: 2.0,
    },
    upperWallAttenuation: {
      sunStrength: 1.0,
      bounceStrength: 0.0,
    },
  },

  'variant-b-sun-rebalance': {
    id: 'variant-b-sun-rebalance',
    label: 'B — Sun Rebalance & Reduced Fill',
    description:
      'Stronger golden-hour sunlight with reduced uniform ambient/IBL fill to restore light-dark separation.',
    exposure: 0.78,
    environmentIntensity: 0.28,
    shadowFilter: 'pcf',
    sun: {
      color: '#ffd2a6',
      intensity: 7.4,
      frustumHalfWidth: 2.55,
      frustumTop: 2.35,
      frustumBottom: -1.95,
      bias: -0.0003,
      normalBias: 0.013,
      radius: 2.8,
    },
    windowBounce: {
      enabled: false,
      color: '#ffdabc',
      intensity: 0.0,
      angleRad: 0.9,
      penumbra: 0.88,
      distance: 4.6,
      decay: 1.65,
      castShadow: false,
      shadowIntensity: 0.85,
      shadowBias: -0.0003,
      shadowNormalBias: 0.014,
      shadowRadius: 5.0,
    },
    ambientFill: {
      skyColor: '#cad8e8',
      groundColor: '#6f4b32',
      intensity: 0.05,
    },
    frontLeftSoftFill: {
      color: '#f8f2eb',
      intensity: 0.75,
      angleRad: 1.15,
      penumbra: 0.94,
      distance: 3.1,
      decay: 1.85,
    },
    deskBounceFill: {
      color: '#ffe0be',
      intensity: 0.45,
      angleRad: 1.1,
      penumbra: 0.92,
      distance: 2.4,
      decay: 1.8,
    },
    deskLamp: {
      color: '#ffab5e',
      intensity: 6.4,
      angleRad: 0.82,
      penumbra: 0.72,
      distance: 2.5,
      decay: 2.0,
      shadowBias: -0.0004,
      shadowNormalBias: 0.012,
      shadowRadius: 2.6,
      shadowIntensity: 1.0,
    },
    pegboardMiniLamp: {
      color: '#ffbf85',
      intensity: 0.32,
      distance: 0.95,
      decay: 2.0,
    },
    upperWallAttenuation: {
      sunStrength: 1.0,
      bounceStrength: 0.0,
    },
  },

  'variant-c-window-shadow-ibl': {
    id: 'variant-c-window-shadow-ibl',
    label: 'C — Window Shadow + Warm Bounce + IBL',
    description:
      'Tighter sun shadow frustum, shadow-casting Warm Window Bounce key light, ray-projected upper-wall flag, and balanced EXR IBL.',
    exposure: 0.81,
    environmentIntensity: 0.25,
    shadowFilter: 'pcf',
    sun: {
      color: '#ffd4ab',
      intensity: 8.2,
      frustumHalfWidth: 2.15,
      frustumTop: 1.95,
      frustumBottom: -1.65,
      bias: -0.00025,
      normalBias: 0.011,
      radius: 2.4,
    },
    windowBounce: {
      enabled: true,
      color: '#ffddb9',
      intensity: 5.8,
      angleRad: 0.94,
      penumbra: 0.88,
      distance: 4.8,
      decay: 1.65,
      castShadow: true,
      shadowIntensity: 0.88,
      shadowBias: -0.0003,
      shadowNormalBias: 0.014,
      shadowRadius: 5.2,
    },
    ambientFill: {
      skyColor: '#c6d6e8',
      groundColor: '#66432a',
      intensity: 0.05,
    },
    frontLeftSoftFill: {
      color: '#f5f2ee',
      intensity: 0.55,
      angleRad: 1.15,
      penumbra: 0.95,
      distance: 3.1,
      decay: 1.9,
    },
    deskBounceFill: {
      color: '#ffe0be',
      intensity: 0.35,
      angleRad: 1.1,
      penumbra: 0.92,
      distance: 2.4,
      decay: 1.8,
    },
    deskLamp: {
      color: '#ffab5e',
      intensity: 6.4,
      angleRad: 0.82,
      penumbra: 0.72,
      distance: 2.5,
      decay: 2.0,
      shadowBias: -0.0004,
      shadowNormalBias: 0.012,
      shadowRadius: 2.6,
      shadowIntensity: 1.0,
    },
    pegboardMiniLamp: {
      color: '#ffbf85',
      intensity: 0.32,
      distance: 0.95,
      decay: 2.0,
    },
    upperWallAttenuation: {
      sunStrength: 1.0,
      bounceStrength: 0.85,
    },
  },

  'web04a-candidate': {
    id: 'web04a-candidate',
    label: 'D — WEB04A Candidate',
    description:
      'Refined golden-hour sunlight, soft shadow-casting Warm Window Bounce, soft localized Desk Lamp pool, and grounded neutral-warm desk fill.',
    exposure: 0.83,
    environmentIntensity: 0.27,
    shadowFilter: 'pcf',
    sun: {
      color: '#ffd6b0',
      intensity: 8.8,
      frustumHalfWidth: 2.1,
      frustumTop: 1.95,
      frustumBottom: -1.6,
      bias: -0.00024,
      normalBias: 0.011,
      radius: 2.3,
    },
    windowBounce: {
      enabled: true,
      color: '#ffe0be',
      intensity: 7.4,
      angleRad: 1.06,
      penumbra: 0.96,
      distance: 5.2,
      decay: 1.5,
      castShadow: true,
      shadowIntensity: 0.9,
      shadowBias: -0.00028,
      shadowNormalBias: 0.014,
      shadowRadius: 5.8,
    },
    ambientFill: {
      skyColor: '#c8d7e8',
      groundColor: '#66432b',
      intensity: 0.055,
    },
    frontLeftSoftFill: {
      color: '#f7f4f0',
      intensity: 0.82,
      angleRad: 1.22,
      penumbra: 0.96,
      distance: 3.2,
      decay: 1.9,
    },
    deskBounceFill: {
      color: '#ffe3c4',
      intensity: 1.15,
      angleRad: 1.18,
      penumbra: 0.95,
      distance: 2.4,
      decay: 1.75,
    },
    deskLamp: {
      color: '#ffa959',
      intensity: 7.4,
      angleRad: 0.94,
      penumbra: 0.93,
      distance: 2.3,
      decay: 2.0,
      shadowBias: -0.00035,
      shadowNormalBias: 0.012,
      shadowRadius: 4.8,
      shadowIntensity: 0.82,
    },
    pegboardMiniLamp: {
      color: '#ffbf85',
      intensity: 0.3,
      distance: 0.95,
      decay: 2.0,
    },
    upperWallAttenuation: {
      sunStrength: 1.0,
      bounceStrength: 0.65,
    },
  },
};

export const ACTIVE_DEFAULT_PRESET_ID: LightingPresetId = 'web04a-candidate';

export const QUALITY_PRESETS: Record<QualityTier, QualityPresetConfig> = {
  ultra: {
    tier: 'ultra',
    label: 'Ultra',
    pixelRatioCap: 2.0,
    maxRenderPixels: Infinity,
    hdrMsaaSamples: 4,
    transmissionResolutionScale: 1,
    cacheShadows: false,
    sunShadowMapSize: 2048,
    windowBounceShadowMapSize: 1024,
    windowBounceCastShadow: true,
    deskLampShadowMapSize: 1024,
    deskLampCastShadow: true,
    lightBarCastShadow: true,
    usePhysicalTransmission: true,
    maxAnisotropyCap: 8,
    envIntensityMultiplier: 1.0,
  },
  high: {
    tier: 'high',
    label: 'High',
    pixelRatioCap: 1,
    maxRenderPixels: 1920 * 1080,
    hdrMsaaSamples: 2,
    transmissionResolutionScale: 0.5,
    cacheShadows: true,
    sunShadowMapSize: 1024,
    windowBounceShadowMapSize: 512,
    windowBounceCastShadow: true,
    deskLampShadowMapSize: 512,
    deskLampCastShadow: true,
    lightBarCastShadow: false,
    usePhysicalTransmission: true,
    maxAnisotropyCap: 4,
    envIntensityMultiplier: 1.0,
  },
  balanced: {
    tier: 'balanced',
    label: 'Balanced',
    pixelRatioCap: 0.75,
    maxRenderPixels: 1440 * 810,
    hdrMsaaSamples: 2,
    transmissionResolutionScale: 0.5,
    cacheShadows: true,
    sunShadowMapSize: 1024,
    windowBounceShadowMapSize: 512,
    windowBounceCastShadow: true,
    deskLampShadowMapSize: 512,
    deskLampCastShadow: true,
    lightBarCastShadow: false,
    usePhysicalTransmission: false,
    maxAnisotropyCap: 4,
    envIntensityMultiplier: 1.0,
  },
  low: {
    tier: 'low',
    label: 'Low',
    pixelRatioCap: 0.55,
    maxRenderPixels: 1024 * 576,
    hdrMsaaSamples: 0,
    transmissionResolutionScale: 0.5,
    cacheShadows: true,
    sunShadowMapSize: 512,
    windowBounceShadowMapSize: 512,
    windowBounceCastShadow: false,
    deskLampShadowMapSize: 512,
    deskLampCastShadow: false,
    lightBarCastShadow: false,
    usePhysicalTransmission: false,
    maxAnisotropyCap: 2,
    envIntensityMultiplier: 0.95,
  },
};

export const ROOM_SHADOW_OVERRIDES: Record<string, { castShadow: boolean; receiveShadow: boolean }> = {
  'Room | Right return wall': { castShadow: false, receiveShadow: true },
  'Room_|_Right_return_wall': { castShadow: false, receiveShadow: true },
  'Room | Ceiling slab': { castShadow: false, receiveShadow: true },
  'Room_|_Ceiling_slab': { castShadow: false, receiveShadow: true },
  'Room | Continuous main wall': { castShadow: true, receiveShadow: true },
  'Room_|_Continuous_main_wall': { castShadow: true, receiveShadow: true },
  'Room | Floor slab': { castShadow: true, receiveShadow: true },
  'Room_|_Floor_slab': { castShadow: true, receiveShadow: true },
};

export const DYNAMIC_MATERIAL_NAMES = {
  ultrawideDisplay: 'Display | Ultrawide Monitor Content',
  laptopDisplay: 'Display | Laptop Content',
  monitorLightBarDiffuser: 'Light bar | Frosted warm-neutral lens',
  deskLampDiffuser: 'Phase 2 | Lamp diffuser glow',
  tapestryCloth: 'Tapestry | Printed matte cotton',
  mainWall: 'Wall | Warm neutral mineral paint',
} as const;

export interface TransmissiveMaterialSpec {
  name: string;
  transmission: number;
  ior: number;
  roughness: number;
  thickness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  attenuationColor: string;
  attenuationDistance: number;
  opacity: number;
  preferLightweightOverlay?: boolean;
  lightweightOpacity: number;
  lightweightRoughness: number;
}

/**
 * All 8 documented glTF transmissive materials from WEB02D_RUNTIME_RENDERING_SPEC.json.
 */
export const TRANSMISSIVE_MATERIAL_SPECS: TransmissiveMaterialSpec[] = [
  {
    name: 'Display case | Optically clear PMMA',
    transmission: 1.0,
    ior: 1.49,
    roughness: 0.016,
    thickness: 0.004,
    clearcoat: 0.25,
    clearcoatRoughness: 0.02,
    attenuationColor: '#f8feff',
    attenuationDistance: 0.5,
    opacity: 1.0,
    lightweightOpacity: 0.065,
    lightweightRoughness: 0.05,
  },
  {
    name: 'Display case | Polished clear seams',
    transmission: 0.87,
    ior: 1.49,
    roughness: 0.039,
    thickness: 0.006,
    clearcoat: 0.35,
    clearcoatRoughness: 0.03,
    attenuationColor: '#ddf0f5',
    attenuationDistance: 0.2,
    opacity: 1.0,
    lightweightOpacity: 0.18,
    lightweightRoughness: 0.08,
  },
  {
    name: 'Forest Guardian | Anti-reflective glazing',
    transmission: 0.95,
    ior: 1.46,
    roughness: 0.18,
    thickness: 0.002,
    clearcoat: 0.15,
    clearcoatRoughness: 0.1,
    attenuationColor: '#e5e7e0',
    attenuationDistance: 0.4,
    opacity: 1.0,
    preferLightweightOverlay: true,
    // Matches Blender Cycles mix_shader_opacity_factor = 0.005 so linear HDR EffectComposer
    // doesn't add milky diffuse glare over the sunlit artwork
    lightweightOpacity: 0.006,
    lightweightRoughness: 0.16,
  },
  {
    name: 'Shelf bottle | Honey brown glass',
    transmission: 1.0,
    ior: 1.46,
    roughness: 0.11,
    thickness: 0.008,
    clearcoat: 0.4,
    clearcoatRoughness: 0.06,
    attenuationColor: '#884311',
    attenuationDistance: 0.04,
    opacity: 1.0,
    lightweightOpacity: 0.52,
    lightweightRoughness: 0.12,
  },
  {
    name: 'Shelf bottle | Amber liquid tint',
    transmission: 0.28,
    ior: 1.5,
    roughness: 0.25,
    thickness: 0.025,
    clearcoat: 0.0,
    clearcoatRoughness: 0.2,
    attenuationColor: '#4b1f05',
    attenuationDistance: 0.03,
    opacity: 0.88,
    lightweightOpacity: 0.78,
    lightweightRoughness: 0.22,
  },
  {
    name: 'TWS | Clear molded polycarbonate',
    transmission: 1.0,
    ior: 1.49,
    roughness: 0.095,
    thickness: 0.003,
    clearcoat: 0.3,
    clearcoatRoughness: 0.05,
    attenuationColor: '#f2f8ff',
    attenuationDistance: 0.25,
    opacity: 1.0,
    lightweightOpacity: 0.22,
    lightweightRoughness: 0.1,
  },
  {
    name: 'TWS | Neutral smoked cap resin',
    transmission: 1.0,
    ior: 1.49,
    roughness: 0.112,
    thickness: 0.003,
    clearcoat: 0.3,
    clearcoatRoughness: 0.06,
    attenuationColor: '#c6dae2',
    attenuationDistance: 0.12,
    opacity: 1.0,
    lightweightOpacity: 0.28,
    lightweightRoughness: 0.12,
  },
  {
    name: 'TWS | Transparent stem polymer',
    transmission: 1.0,
    ior: 1.49,
    roughness: 0.082,
    thickness: 0.002,
    clearcoat: 0.25,
    clearcoatRoughness: 0.05,
    attenuationColor: '#e0ebf0',
    attenuationDistance: 0.18,
    opacity: 1.0,
    lightweightOpacity: 0.22,
    lightweightRoughness: 0.09,
  },
];

export const TEST_OBJECT_CONTROLLERS = [
  { id: 'CTRL_MechanicalKeyboard', label: 'Keyboard', defaultLift: 0.08, defaultRotDeg: 8, rotAxis: 'y' as const },
  { id: 'CTRL_Mouse', label: 'Mouse', defaultLift: 0.07, defaultRotDeg: 18, rotAxis: 'y' as const },
  { id: 'CTRL_YellowSportsCar', label: 'Yellow Car', defaultLift: 0.08, defaultRotDeg: 24, rotAxis: 'y' as const },
  { id: 'CTRL_GokuCollectible', label: 'Goku', defaultLift: 0.09, defaultRotDeg: 25, rotAxis: 'y' as const },
  { id: 'CTRL_UltrawideMonitor', label: 'Monitor', defaultLift: 0.07, defaultRotDeg: 6, rotAxis: 'y' as const },
  { id: 'CTRL_LaptopHinge', label: 'Laptop Hinge', defaultLift: 0.0, defaultRotDeg: 22, rotAxis: 'x' as const },
] as const;
