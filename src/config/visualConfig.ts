import { DEFAULT_DOF_CONFIG } from './dofConfig';

export type VisualPresetId = 'web04d-baseline' | 'web04e-subtle' | 'web04e-final';
export type HdrMsaaSamples = 0 | 2 | 4;

export interface VisualConfig {
  presetId: VisualPresetId;
  gradeEnabled: boolean;
  contrast: number;
  saturation: number;
  warmth: number;
  shadows: number;
  highlights: number;
  msaaSamples: HdrMsaaSamples;
  fxaa: boolean;
  edgeStrength: number;
}

interface VisualPreset {
  label: string;
  config: Omit<VisualConfig, 'presetId'>;
  foregroundBlurScale: number;
}

export const VISUAL_PRESETS: Record<VisualPresetId, VisualPreset> = {
  'web04d-baseline': {
    label: 'A — Approved WEB04D',
    foregroundBlurScale: DEFAULT_DOF_CONFIG.foregroundBlurScale,
    config: {
      gradeEnabled: false,
      contrast: 0,
      saturation: 1,
      warmth: 0,
      shadows: 0,
      highlights: 0,
      msaaSamples: 4,
      fxaa: false,
      edgeStrength: 0,
    },
  },
  'web04e-subtle': {
    label: 'B — Subtle cinematic grade',
    foregroundBlurScale: DEFAULT_DOF_CONFIG.foregroundBlurScale,
    config: {
      gradeEnabled: true,
      contrast: 0.18,
      saturation: 1.055,
      warmth: 0.015,
      shadows: -0.025,
      highlights: 0.01,
      msaaSamples: 4,
      fxaa: false,
      edgeStrength: 0,
    },
  },
  'web04e-final': {
    label: 'C — WEB04E final',
    foregroundBlurScale: 1.44,
    config: {
      gradeEnabled: true,
      contrast: 0.34,
      saturation: 1.12,
      warmth: 0.025,
      shadows: -0.035,
      highlights: -0.018,
      msaaSamples: 4,
      fxaa: false,
      edgeStrength: 0.30,
    },
  },
};

export const DEFAULT_VISUAL_PRESET: VisualPresetId = 'web04e-final';
