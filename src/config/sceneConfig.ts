export type QualityTier = 'high' | 'medium' | 'low';

export interface QualityPresetConfig {
  tier: QualityTier;
  label: string;
  pixelRatioCap: number;
  sunShadowMapSize: number;
  deskLampShadowMapSize: number;
  deskLampCastShadow: boolean;
  lightBarCastShadow: boolean;
  usePhysicalTransmission: boolean;
  maxAnisotropyCap: number;
  envIntensityMultiplier: number;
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
 * Initial lighting & renderer calibration derived from WEB02D_RUNTIME_RENDERING_SPEC.json
 * and reconciled WEB02E metadata.
 * Note: Sun light position is projected backward along -sunDirection so the Three.js
 * orthographic shadow camera sits behind public/environment/window-shadow-mask.glb (z = +2.04m).
 */
export const INITIAL_RENDER_CONFIG = {
  exposure: 0.80, // Calibrated around Blender -0.27 EV (0.82932) for Three.js AgX Base contrast
  environmentIntensity: 0.48,
  sun: {
    color: '#ffcca0',
    intensity: 4.6,
    direction: [-0.309983, -0.419977, -0.852953] as const,
    shadowTarget: [0.42, 1.24, -0.15] as const,
    shadowDistanceBack: 6.2,
    frustum: {
      left: -2.55,
      right: 2.55,
      top: 2.35,
      bottom: -1.95,
      near: 0.5,
      far: 12.5,
    },
    bias: -0.00035,
    normalBias: 0.015,
    radius: 3.4,
  },
  ambientFill: {
    skyColor: '#d0dce8',
    groundColor: '#875c3c',
    intensity: 0.1,
  },
  frontLeftSoftFill: {
    color: '#fff4ea',
    intensity: 1.15,
    position: [-0.76, 1.3, 1.16] as const,
    target: [-0.15, 0.82, 0.25] as const,
    distance: 3.1,
    angleRad: 1.15,
    penumbra: 0.92,
    decay: 1.8,
  },
  deskBounceFill: {
    color: '#ffdcb6',
    intensity: 0.65,
    position: [0.883, 0.92, 0.634] as const,
    target: [-0.1, 0.78, 0.35] as const,
    distance: 2.4,
    angleRad: 1.1,
    penumbra: 0.9,
    decay: 1.8,
  },
  deskLamp: {
    parentController: 'CTRL_DeskLamp',
    color: '#ffab5e',
    intensity: 6.4,
    worldPosition: [0.603346, 1.183305, -0.043] as const,
    targetWorldPosition: [0.603346, 0.74, -0.043] as const,
    angleRad: 0.82,
    penumbra: 0.72,
    distance: 2.5,
    decay: 2.0,
    shadowBias: -0.0004,
    shadowNormalBias: 0.012,
    shadowRadius: 2.6,
  },
  pegboardMiniLamp: {
    parentController: 'CTRL_PegboardMiniLamp',
    color: '#ffbf85',
    intensity: 0.35,
    worldPosition: [-0.829, 1.07673, -0.14] as const,
    distance: 0.95,
    decay: 2.0,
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
  upperWallAttenuation: {
    enabled: true,
    strength: 1.0,
    // Verified world-space plane bounds from WEB02D_LIGHTING_MANIFEST.json
    minX: -0.621841,
    maxX: 0.748159,
    minY: 1.3417,
    maxY: 1.9117,
  },
} as const;

export const QUALITY_PRESETS: Record<QualityTier, QualityPresetConfig> = {
  high: {
    tier: 'high',
    label: 'High',
    pixelRatioCap: 2.0,
    sunShadowMapSize: 2048,
    deskLampShadowMapSize: 1024,
    deskLampCastShadow: true,
    lightBarCastShadow: true,
    usePhysicalTransmission: true,
    maxAnisotropyCap: 8,
    envIntensityMultiplier: 1.0,
  },
  medium: {
    tier: 'medium',
    label: 'Medium',
    pixelRatioCap: 1.5,
    sunShadowMapSize: 1024,
    deskLampShadowMapSize: 512,
    deskLampCastShadow: true,
    lightBarCastShadow: false,
    usePhysicalTransmission: true,
    maxAnisotropyCap: 4,
    envIntensityMultiplier: 1.0,
  },
  low: {
    tier: 'low',
    label: 'Low',
    pixelRatioCap: 1.0,
    sunShadowMapSize: 1024,
    deskLampShadowMapSize: 512,
    deskLampCastShadow: false,
    lightBarCastShadow: false,
    usePhysicalTransmission: false,
    maxAnisotropyCap: 2,
    envIntensityMultiplier: 0.93,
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
    lightweightOpacity: 0.16,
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
    lightweightOpacity: 0.32,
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
    lightweightOpacity: 0.1,
    lightweightRoughness: 0.14,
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
