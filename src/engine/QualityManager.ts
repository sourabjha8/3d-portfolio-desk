import { QUALITY_PRESETS, type QualityPresetConfig, type QualityTier } from '../config/sceneConfig';
import type { LightingManager } from './LightingManager';
import type { MaterialManager } from './MaterialManager';
import type { PostProcessingManager } from './PostProcessingManager';
import type { RendererManager } from './RendererManager';

export class QualityManager {
  private currentTier: QualityTier = 'balanced';
  private adaptive = false;
  private paused = false;
  private adaptAfter = 0;
  private nextDecision = 0;
  private frameTimes: number[] = [];
  private slowSince: number | null = null;
  private fastSince: number | null = null;
  private fallbackSince: number | null = null;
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
    initialTier: QualityTier = 'balanced',
  ) {
    this.rendererManager = rendererManager;
    this.lightingManager = lightingManager;
    this.materialManager = materialManager;
    this.postProcessingManager = postProcessingManager;
    this.applyTier(initialTier);
  }

  public getTier(): QualityTier {
    return this.currentTier;
  }

  public getPresetConfig(): QualityPresetConfig {
    return QUALITY_PRESETS[this.currentTier];
  }

  public setTier(tier: QualityTier): void {
    this.setAdaptive(false);
    this.applyTier(tier);
  }

  private applyTier(tier: QualityTier): void {
    this.currentTier = tier;
    this.rendererManager.applyQualityTier(tier);
    this.lightingManager.applyQualityTier(tier);
    this.materialManager.applyQualityTier(tier);
    this.postProcessingManager.applyQualityTier(tier);
    this.postProcessingManager.resize();
    this.resetWindow(15_000);
    this.listeners.forEach((cb) => cb(tier));
  }

  public isAdaptive(): boolean { return this.adaptive; }

  public setAdaptive(enabled: boolean): void {
    this.adaptive = enabled;
    this.resetWindow(2_000);
  }

  public setAdaptivePaused(paused: boolean): void {
    this.paused = paused;
    this.resetWindow(2_000);
  }

  public observeFrame(now: number, delta: number): boolean {
    if (!this.adaptive || this.paused) return false;
    if (document.hidden || delta <= 0) {
      this.resetWindow(2_000);
      return false;
    }
    if (now < this.adaptAfter) return false;
    const tiers = ['low', 'balanced', 'high', 'ultra'] as const;
    const index = tiers.indexOf(this.currentTier);
    this.frameTimes.push(Math.min(delta, 1_500));
    if (this.frameTimes.length > 45) this.frameTimes.shift();
    if (this.frameTimes.length < 16 || now < this.nextDecision) return false;
    this.nextDecision = now + 250;
    const samples = [...this.frameTimes].sort((a, b) => a - b);
    const median = samples[Math.floor(samples.length / 2)];
    const p95 = samples[Math.ceil(samples.length * 0.95) - 1];
    this.slowSince = median > 35 ? this.slowSince ?? now : null;
    this.fastSince = median < 14 && p95 < 19 ? this.fastSince ?? now : null;
    this.fallbackSince = index === 0 && median > 100 ? this.fallbackSince ?? now : null;
    if (index > 0 && this.slowSince !== null && now - this.slowSince >= 2_500) {
      this.applyTier(tiers[index - 1]);
    } else if (index < 2 && this.fastSince !== null && now - this.fastSince >= 5_000) {
      this.applyTier(tiers[index + 1]);
    }
    return this.fallbackSince !== null && now - this.fallbackSince >= 7_000;
  }

  private resetWindow(cooldownMs: number): void {
    this.frameTimes.length = 0;
    this.slowSince = this.fastSince = this.fallbackSince = null;
    this.adaptAfter = performance.now() + cooldownMs;
  }

  public onChange(callback: (tier: QualityTier) => void): () => void {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }
}
