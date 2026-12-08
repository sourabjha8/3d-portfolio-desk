import type { QualityTier } from './sceneConfig';

export type AoPresetId =
  | 'web04b-baseline'
  | 'variant-b-subtle-ao'
  | 'variant-c-medium-ao'
  | 'web04c-candidate';

export type AoSamplingQuality = 8 | 12 | 16 | 24;
export type AoDebugViewMode = 'final' | 'ao-only';

export interface AoConfig {
  presetId: AoPresetId;
  enabled: boolean;
  intensity: number;
  radius: number;
  distanceExponent: number;
  thickness: number;
  distanceFallOff: number;
  samples: AoSamplingQuality;
  halfResolution: boolean;
  denoiseSamples: number;
  denoiseRadius: number;
  contactShadowsEnabled: boolean;
  contactStrength: number;
  contactRadius: number;
  contactThickness: number;
  directLightProtection: number;
  debugView: AoDebugViewMode;
}

export interface AoPresetDefinition {
  id: AoPresetId;
  label: string;
  description: string;
  config: Omit<AoConfig, 'presetId' | 'debugView'>;
}

/**
 * Controlled WEB04C Ambient Occlusion comparison presets (A / B / C / D).
 * Every preset preserves exact WEB04A lighting, WEB04B materials, and AgX tone mapping.
 */
export const AO_PRESETS: Record<AoPresetId, AoPresetDefinition> = {
  'web04b-baseline': {
    id: 'web04b-baseline',
    label: 'A — WEB04B Baseline (AO OFF)',
    description: 'Clean WEB04B baseline with postprocessing AO completely bypassed.',
    config: {
      enabled: false,
      intensity: 0.0,
      radius: 0.16,
      distanceExponent: 1.4,
      thickness: 0.85,
      distanceFallOff: 0.95,
      samples: 16,
      halfResolution: false,
      denoiseSamples: 12,
      denoiseRadius: 4.5,
      contactShadowsEnabled: false,
      contactStrength: 0.0,
      contactRadius: 0.036,
      contactThickness: 0.045,
      directLightProtection: 0.55,
    },
  },

  'variant-b-subtle-ao': {
    id: 'variant-b-subtle-ao',
    label: 'B — Subtle Ambient Occlusion',
    description: 'Gentle physical GTAO for light indirect grounding without contact pass.',
    config: {
      enabled: true,
      intensity: 0.44,
      radius: 0.14,
      distanceExponent: 1.5,
      thickness: 0.75,
      distanceFallOff: 1.0,
      samples: 12,
      halfResolution: false,
      denoiseSamples: 12,
      denoiseRadius: 4.5,
      contactShadowsEnabled: false,
      contactStrength: 0.0,
      contactRadius: 0.036,
      contactThickness: 0.045,
      directLightProtection: 0.58,
    },
  },

  'variant-c-medium-ao': {
    id: 'variant-c-medium-ao',
    label: 'C — Medium Ambient Occlusion',
    description: 'Balanced medium-strength GTAO across desk crevices, shelves, and wall corners.',
    config: {
      enabled: true,
      intensity: 0.72,
      radius: 0.19,
      distanceExponent: 1.35,
      thickness: 0.9,
      distanceFallOff: 0.9,
      samples: 16,
      halfResolution: false,
      denoiseSamples: 16,
      denoiseRadius: 5.0,
      contactShadowsEnabled: false,
      contactStrength: 0.0,
      contactRadius: 0.036,
      contactThickness: 0.045,
      directLightProtection: 0.55,
    },
  },

  'web04c-candidate': {
    id: 'web04c-candidate',
    label: 'D — WEB04C Candidate (GTAO + Dynamic Contact)',
    description:
      'Refined natural GTAO paired with tight-radius screen-space contact grounding for keycaps, tires, Goku, pegboard holes, and desk accessories.',
    config: {
      enabled: true,
      intensity: 0.72,
      radius: 0.18,
      distanceExponent: 1.35,
      thickness: 0.88,
      distanceFallOff: 0.92,
      samples: 16,
      halfResolution: false,
      denoiseSamples: 12,
      denoiseRadius: 4.0,
      contactShadowsEnabled: true,
      contactStrength: 0.62,
      contactRadius: 0.032,
      contactThickness: 0.046,
      directLightProtection: 0.5,
    },
  },
};

export const ACTIVE_DEFAULT_AO_PRESET: AoPresetId = 'web04c-candidate';

export interface QualityAoOverrides {
  enabled: boolean;
  halfResolution: boolean;
  samples: AoSamplingQuality;
  denoiseSamples: number;
  contactShadowsEnabled: boolean;
}

export const QUALITY_AO_DEFAULTS: Record<QualityTier, QualityAoOverrides> = {
  ultra: {
    enabled: true,
    halfResolution: false,
    samples: 16,
    denoiseSamples: 12,
    contactShadowsEnabled: true,
  },
  high: {
    enabled: true,
    halfResolution: true,
    samples: 8,
    denoiseSamples: 8,
    contactShadowsEnabled: true,
  },
  balanced: {
    enabled: true,
    halfResolution: true,
    samples: 8,
    denoiseSamples: 8,
    contactShadowsEnabled: false,
  },
  low: {
    enabled: false,
    halfResolution: true,
    samples: 8,
    denoiseSamples: 8,
    contactShadowsEnabled: false,
  },
};
