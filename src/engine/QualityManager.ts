import { QUALITY_PRESETS, type QualityPresetConfig, type QualityTier } from '../config/sceneConfig';
import type { LightingManager } from './LightingManager';
import type { MaterialManager } from './MaterialManager';
import type { PostProcessingManager } from './PostProcessingManager';
import type { RendererManager } from './RendererManager';

export class QualityManager {
  private currentTier: QualityTier = 'high';
  private readonly rendererManager: RendererManager;
  private readonly lightingManager: LightingManager;
  private readonly materialManager: MaterialManager;
  private readonly postProcessingManager: PostProcessingManager;
  private readonly listeners = new Set<(tier: QualityTier) => void>();

  constructor(
    rendererManager: RendererManager,
    lightingManager: LightingManager,
    materialManager: MaterialManager,
    postProcessingManager: PostProcessingManager,
    initialTier: QualityTier = 'high',
  ) {
    this.rendererManager = rendererManager;
    this.lightingManager = lightingManager;
    this.materialManager = materialManager;
    this.postProcessingManager = postProcessingManager;
    this.setTier(initialTier);
  }

  public getTier(): QualityTier {
    return this.currentTier;
  }

  public getPresetConfig(): QualityPresetConfig {
    return QUALITY_PRESETS[this.currentTier];
  }

  public setTier(tier: QualityTier): void {
    this.currentTier = tier;
    this.rendererManager.applyQualityTier(tier);
    this.lightingManager.applyQualityTier(tier);
    this.materialManager.applyQualityTier(tier);
    this.postProcessingManager.applyQualityTier(tier);
    this.postProcessingManager.resize();
    this.listeners.forEach((cb) => cb(tier));
  }

  public onChange(callback: (tier: QualityTier) => void): () => void {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }
}
