import type { CameraManager } from '../engine/CameraManager';
import type { LightingManager } from '../engine/LightingManager';
import type { MaterialManager } from '../engine/MaterialManager';
import type { ObjectRegistry } from '../engine/ObjectRegistry';

export type SequenceId =
  | 'sequence-01-intro-camera'
  | 'sequence-02-hero-rest-typography'
  | 'sequence-03-scroll-dispersal'
  | 'sequence-04-monitor-closeup'
  | 'sequence-05-lightbar-about'
  | 'sequence-06-projects-transition';

export interface AnimationSequenceContext {
  cameraManager: CameraManager;
  objectRegistry: ObjectRegistry;
  lightingManager: LightingManager;
  materialManager: MaterialManager;
}

export interface AnimationSequenceModule {
  readonly id: SequenceId;
  readonly label: string;
  readonly description: string;
  readonly implemented: boolean;
  setup(context: AnimationSequenceContext): void;
  dispose(): void;
}
