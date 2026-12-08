import { HERO_CAMERA_SPEC, type QualityTier } from './sceneConfig';

export type DofPresetId =
  | 'web04c-baseline'
  | 'variant-b-very-subtle'
  | 'variant-c-moderate'
  | 'web04d-candidate';

export type DofDebugViewMode = 'final' | 'depth' | 'focus-plane';

export interface DofConfig {
  presetId: DofPresetId;
  enabled: boolean;
  /** Physical aperture f-number (Blender reference = f/4.0). Lower = stronger blur. */
  fStop: number;
  /** Optical focal length in mm (Blender Camera_R04C_A = 26.877253 mm). */
  focalLengthMm: number;
  /** Maximum bokeh blur radius in pixels normalized to 1080p height. */
  maxBlurPx: number;
  /** Independent foreground CoC blur scale. */
  foregroundBlurScale: number;
  /** Independent background CoC blur scale. */
  backgroundBlurScale: number;
  /** In-focus deadzone half-width in meters so angled monitor stays edge-to-edge sharp. */
  focusDeadzoneM: number;
  /** Number of disk samples used for pixels outside the focus band. */
  samples: 12 | 16 | 24;
  /** When true, automatically tracks focusTargetId along the active camera's optical axis. */
  autoFocus: boolean;
  /** Active focus target identifier (object name in scene/registry). */
  focusTargetId: string;
  /** Manual optical-axis focus depth in meters (used when autoFocus = false). */
  manualFocusDistanceM: number;
  /** Smooth focus transition damping rate (1/s). Instant if prefers-reduced-motion is active. */
  focusSmoothRate: number;
  /** Diagnostic visualization mode. */
  debugView: DofDebugViewMode;
}

export interface DofPresetDefinition {
  id: DofPresetId;
  label: string;
  description: string;
  config: Pick<DofConfig, 'enabled' | 'fStop' | 'maxBlurPx' | 'foregroundBlurScale' |
    'backgroundBlurScale' | 'focusDeadzoneM' | 'samples'>;
}

export const FOCUS_TARGET_OPTIONS = [
  { id: HERO_CAMERA_SPEC.focusObjectName, label: 'Hero Focus (Monitor Left-Center)' },
  { id: 'CTRL_UltrawideMonitor', label: 'Ultrawide Monitor' },
  { id: 'CTRL_MechanicalKeyboard', label: 'Mechanical Keyboard (Foreground)' },
  { id: 'CTRL_GokuCollectible', label: 'Goku Collectible' },
  { id: 'CTRL_YellowSportsCar', label: 'Yellow Sports Car' },
  { id: 'CTRL_DeskLamp', label: 'Desk Lamp & Shelf' },
  { id: 'CTRL_Tapestry', label: 'Sukuna Tapestry (Background)' },
] as const;

const candidateOptics = {
  fStop: HERO_CAMERA_SPEC.fStop,
  maxBlurPx: 7.5,
  foregroundBlurScale: 1.7,
  backgroundBlurScale: 1.45,
  focusDeadzoneM: 0.075,
  samples: 24,
} as const;

/**
 * Controlled WEB04D Depth of Field comparison presets (A / B / C / D).
 * Based on reconciled WEB02E optical-axis focus depth = 1.108610 m, focal length = 26.877253 mm, f/4.0.
 */
export const DOF_PRESETS: Record<DofPresetId, DofPresetDefinition> = {
  'web04c-baseline': {
    id: 'web04c-baseline',
    label: 'A — WEB04C Baseline (DOF OFF)',
    description: 'Sharp WEB04C baseline with cinematic depth of field disabled.',
    config: { ...candidateOptics, enabled: false },
  },

  'variant-b-very-subtle': {
    id: 'variant-b-very-subtle',
    label: 'B — Very Subtle Photographic Softness',
    description: 'Delicate f/5.6 optical softness on near keyboard and far wall.',
    config: {
      enabled: true,
      fStop: 5.6,
      maxBlurPx: 4.5,
      foregroundBlurScale: 0.9,
      backgroundBlurScale: 0.8,
      focusDeadzoneM: 0.1,
      samples: 24,
    },
  },

  'variant-c-moderate': {
    id: 'variant-c-moderate',
    label: 'C — Moderate Cinematic Depth of Field',
    description: 'Richer f/2.8 cinematic separation with stronger foreground/background bokeh.',
    config: {
      enabled: true,
      fStop: 2.8,
      maxBlurPx: 10.5,
      foregroundBlurScale: 2.0,
      backgroundBlurScale: 1.65,
      focusDeadzoneM: 0.06,
      samples: 24,
    },
  },

  'web04d-candidate': {
    id: 'web04d-candidate',
    label: 'D — WEB04D Candidate (f/4.0)',
    description: 'Calibrated f/4.0 softness on the foreground and background around the monitor.',
    config: { ...candidateOptics, enabled: true },
  },
};

export const DEFAULT_DOF_CONFIG: DofConfig = {
  presetId: 'web04d-candidate',
  ...DOF_PRESETS['web04d-candidate'].config,
  focalLengthMm: 26.877253,
  autoFocus: true,
  focusTargetId: HERO_CAMERA_SPEC.focusObjectName,
  manualFocusDistanceM: HERO_CAMERA_SPEC.opticalAxisFocusDepthM,
  focusSmoothRate: 8.0,
  debugView: 'final',
};

export interface QualityDofDefaults {
  enabled: boolean;
  samples: DofConfig['samples'];
}

export const QUALITY_DOF_DEFAULTS: Record<QualityTier, QualityDofDefaults> = {
  ultra: {
    enabled: true,
    samples: 24,
  },
  high: {
    enabled: true,
    samples: 16,
  },
  balanced: {
    enabled: true,
    samples: 12,
  },
  low: {
    enabled: false,
    samples: 16,
  },
};
