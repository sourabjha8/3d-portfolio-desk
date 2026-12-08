import * as THREE from 'three';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';
import {
  ACTIVE_DEFAULT_AO_PRESET,
  AO_PRESETS,
  QUALITY_AO_DEFAULTS,
  type AoConfig,
  type AoDebugViewMode,
  type AoPresetId,
  type AoSamplingQuality,
} from '../config/aoConfig';
import {
  DEFAULT_DOF_CONFIG,
  DOF_PRESETS,
  QUALITY_DOF_DEFAULTS,
  type DofConfig,
  type DofDebugViewMode,
  type DofPresetId,
} from '../config/dofConfig';
import { QUALITY_PRESETS, type QualityTier } from '../config/sceneConfig';
import { DEFAULT_VISUAL_PRESET, VISUAL_PRESETS, type VisualConfig, type VisualPresetId } from '../config/visualConfig';
import { FocusController, type FocusStateSnapshot } from './FocusController';
import type { ObjectRegistry } from './ObjectRegistry';
import type { PerformanceMonitor } from './PerformanceMonitor';
import { WorkspaceDOFPass } from './WorkspaceDOFPass';
import { WorkspaceGTAOPass } from './WorkspaceGTAOPass';
import { WorkspaceOutputPass } from './WorkspaceOutputPass';

/**
 * Composes GTAO and optical blur in linear HDR. The output pass performs edge
 * antialiasing, AgX, the display-linear grade and the final sRGB transfer.
 */
export class PostProcessingManager {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly sceneTarget: THREE.WebGLRenderTarget;
  private readonly aoTarget: THREE.WebGLRenderTarget;
  private readonly dofTarget: THREE.WebGLRenderTarget;
  private readonly renderPass: RenderPass;
  private readonly gtaoPass: WorkspaceGTAOPass;
  private readonly dofPass: WorkspaceDOFPass;
  private readonly outputPass: WorkspaceOutputPass;
  private fxaaPass: ShaderPass | null = null;
  private fxaaTarget: THREE.WebGLRenderTarget | null = null;
  private readonly supportedHdrSamples: number[];

  public readonly focusController: FocusController;

  private activeCamera: THREE.PerspectiveCamera;
  private aoConfig: AoConfig;
  private dofConfig: DofConfig;
  private visualConfig: VisualConfig = {
    presetId: DEFAULT_VISUAL_PRESET,
    ...VISUAL_PRESETS[DEFAULT_VISUAL_PRESET].config,
  };
  private qualityTier: QualityTier = 'ultra';
  private web05Reference = false;
  private lastFrameTimeMs = 0;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    workspaceRoot: THREE.Object3D,
    registry: ObjectRegistry,
    initialCamera: THREE.PerspectiveCamera,
  ) {
    this.renderer = renderer;
    this.activeCamera = initialCamera;
    const gl = renderer.getContext() as WebGL2RenderingContext;
    this.supportedHdrSamples = Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES));

    const width = Math.max(1, gl.drawingBufferWidth);
    const height = Math.max(1, gl.drawingBufferHeight);

    this.sceneTarget = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      samples: this.getActiveMsaaSamples(),
      resolveDepthBuffer: false,
    });
    this.aoTarget = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, depthBuffer: false });
    this.dofTarget = this.aoTarget.clone();

    this.renderPass = new RenderPass(scene, initialCamera);

    this.gtaoPass = new WorkspaceGTAOPass(scene, initialCamera, width, height);

    this.dofPass = new WorkspaceDOFPass(this.gtaoPass.getSceneDepthTexture());

    this.outputPass = new WorkspaceOutputPass(this.gtaoPass.getSceneDepthTexture());
    this.outputPass.renderToScreen = true;

    this.focusController = new FocusController(workspaceRoot, registry);

    // Initialize WEB04C AO configuration (preserved)
    const defaultAoDef = AO_PRESETS[ACTIVE_DEFAULT_AO_PRESET];
    this.aoConfig = {
      presetId: ACTIVE_DEFAULT_AO_PRESET,
      debugView: 'final',
      ...defaultAoDef.config,
    };

    // Initialize WEB04D DOF configuration
    this.dofConfig = {
      ...DEFAULT_DOF_CONFIG,
      foregroundBlurScale: VISUAL_PRESETS[DEFAULT_VISUAL_PRESET].foregroundBlurScale,
    };
    this.focusController.snapToCurrentTarget(initialCamera);

    this.syncAoPassFromConfig();
    this.resize();
  }

  public setCamera(camera: THREE.PerspectiveCamera): void {
    if (this.activeCamera === camera) return;
    this.activeCamera = camera;
    this.renderPass.camera = camera;
    this.gtaoPass.camera = camera;
  }

  public resize(): void {
    const gl = this.renderer.getContext();
    const width = Math.max(1, gl.drawingBufferWidth);
    const height = Math.max(1, gl.drawingBufferHeight);
    this.sceneTarget.setSize(width, height);
    this.aoTarget.setSize(width, height);
    this.dofTarget.setSize(width, height);
    this.gtaoPass.setSize(width, height);
    this.dofPass.setSize(width, height);
    this.outputPass.setSize(width, height);
    if (this.fxaaPass && this.fxaaTarget) {
      this.fxaaTarget.setSize(width, height);
      this.fxaaPass.uniforms.resolution.value.set(1 / width, 1 / height);
    }
  }

  private ensureFxaa(): void {
    if (this.fxaaPass && this.fxaaTarget) return;
    const { width, height } = this.sceneTarget;
    this.fxaaTarget = new THREE.WebGLRenderTarget(width, height, { depthBuffer: false });
    if (!this.fxaaPass) {
      // The SDR buffer has no mipmaps. Explicit LOD keeps the FXAA edge
      // search independent of derivatives inside its variable-length loops.
      const fragmentShader = FXAAShader.fragmentShader
        .replace('texture( tex2D, uv )', 'textureLod( tex2D, uv, 0.0 )')
        .replace(/if \( ShouldSkipPixel\( luminance \) \) \{\s*return Sample\( tex2D, uv \);\s*\}/,
          'if ( !ShouldSkipPixel( luminance ) ) {')
        .replace(/(return Sample\( tex2D, uv \);)(\s*}\s*void main\(\))/, '}\n\t\t\t$1$2');
      this.fxaaPass = new ShaderPass({ ...FXAAShader, fragmentShader });
    }
    this.fxaaPass.renderToScreen = true;
    this.fxaaPass.uniforms.resolution.value.set(1 / width, 1 / height);
  }

  public render(camera: THREE.PerspectiveCamera, monitor?: PerformanceMonitor): void {
    this.setCamera(camera);

    const now = performance.now();
    const dt = this.lastFrameTimeMs > 0 ? Math.min((now - this.lastFrameTimeMs) * 0.001, 0.1) : 0;
    this.lastFrameTimeMs = now;

    // Update dynamic optical-axis focus depth every frame
    const focusDepthM = this.focusController.update(camera, dt);

    const needsAo = this.aoConfig.enabled;
    const needsDof = this.dofConfig.debugView !== 'final' || (
      this.dofConfig.enabled && this.dofConfig.maxBlurPx > 0 &&
      (!needsAo || this.aoConfig.debugView === 'final')
    );

    const isDiagnostic = this.dofConfig.debugView !== 'final' || (needsAo && this.aoConfig.debugView !== 'final');
    const displayGrade = this.visualConfig.gradeEnabled && !isDiagnostic;
    const edgeStrength = this.getActiveEdgeStrength();
    const needsDepth = needsDof || edgeStrength > 0;
    this.gtaoPass.setFullResolutionDepth(needsDepth && !this.web05Reference);

    monitor?.beginStage('Scene');
    this.renderPass.render(this.renderer, this.aoTarget, this.sceneTarget, dt, false);
    monitor?.endStage('Scene');

    let input = this.sceneTarget;
    if (needsAo) {
      this.gtaoPass.render(this.renderer, this.aoTarget, input, dt, false, monitor);
      input = this.aoTarget;
    } else if (needsDepth) {
      this.gtaoPass.renderDepthOnly(this.renderer, monitor);
    }

    if (needsDof) {
      this.dofPass.update(camera, focusDepthM, this.dofConfig);
      monitor?.beginStage('DOF');
      this.dofPass.render(this.renderer, this.dofTarget, input);
      monitor?.endStage('DOF');
      input = this.dofTarget;
    }
    this.outputPass.update(camera, this.visualConfig, displayGrade, edgeStrength);
    const fxaa = this.visualConfig.fxaa && !isDiagnostic;
    monitor?.beginStage('Output');
    if (fxaa) this.ensureFxaa();
    this.outputPass.renderToScreen = !fxaa;
    this.outputPass.render(this.renderer, fxaa && this.fxaaTarget ? this.fxaaTarget : this.aoTarget, input, dt, false);
    if (fxaa && this.fxaaPass && this.fxaaTarget) {
      this.fxaaPass.render(this.renderer, this.aoTarget, this.fxaaTarget, dt, false);
    }
    monitor?.endStage('Output');
  }

  // --- AO Controls (WEB04C preserved) ---
  public applyPreset(presetId: AoPresetId): void {
    const def = AO_PRESETS[presetId];
    if (!def) return;
    this.aoConfig = {
      ...this.aoConfig,
      presetId,
      ...def.config,
    };
    this.syncAoPassFromConfig();
  }

  public applyQualityTier(tier: QualityTier, web05Reference = false): void {
    this.qualityTier = tier;
    this.web05Reference = web05Reference;
    this.gtaoPass.setDepthReuse(tier !== 'ultra' && !web05Reference);
    const aoTier = QUALITY_AO_DEFAULTS[tier];
    this.aoConfig.enabled = aoTier.enabled;
    this.aoConfig.halfResolution = aoTier.halfResolution;
    this.aoConfig.samples = aoTier.samples;
    this.aoConfig.denoiseSamples = aoTier.denoiseSamples;
    this.aoConfig.contactShadowsEnabled = aoTier.contactShadowsEnabled;
    this.syncAoPassFromConfig();

    const dofTier = QUALITY_DOF_DEFAULTS[tier];
    this.dofConfig.enabled = !web05Reference && dofTier.enabled && this.dofConfig.presetId !== 'web04c-baseline';
    this.dofConfig.samples = web05Reference ? 16 : dofTier.samples;
    this.dofConfig.foregroundBlurScale = this.getForegroundBlurScale(this.visualConfig.presetId);
    this.dofConfig.debugView = 'final';
    this.visualConfig.msaaSamples = QUALITY_PRESETS[tier].hdrMsaaSamples;
    this.updateVisualConfig({ fxaa: false });
  }

  public applyVisualPreset(presetId: VisualPresetId): void {
    const preset = VISUAL_PRESETS[presetId];
    this.updateVisualConfig({ presetId, ...preset.config, msaaSamples: QUALITY_PRESETS[this.qualityTier].hdrMsaaSamples });
    this.setDofForegroundScale(this.getForegroundBlurScale(presetId));
  }

  private getForegroundBlurScale(presetId: VisualPresetId): number {
    if (this.qualityTier === 'balanced' && !this.web05Reference && presetId === DEFAULT_VISUAL_PRESET) return 0.9;
    return VISUAL_PRESETS[presetId].foregroundBlurScale;
  }

  public resetVisualPreset(presetId: VisualPresetId): void {
    this.resetPostProcessing('web04d-candidate');
    this.applyVisualPreset(presetId);
  }

  public updateVisualConfig(values: Partial<VisualConfig>): void {
    this.visualConfig = { ...this.visualConfig, ...values };
    if (values.fxaa === false && this.fxaaTarget) {
      this.fxaaTarget.dispose();
      this.fxaaTarget = null;
    }
    if (values.msaaSamples !== undefined || values.fxaa !== undefined) this.syncMsaaSamples();
  }

  public getVisualConfig() {
    return {
      ...this.visualConfig,
      activeMsaaSamples: this.getActiveMsaaSamples(),
      activeEdgeStrength: this.getActiveEdgeStrength(),
    };
  }

  private getActiveMsaaSamples(): number {
    if (this.visualConfig.fxaa) return 0;
    return Math.max(0, ...this.supportedHdrSamples.filter(count => count >= 2 && count <= this.visualConfig.msaaSamples));
  }

  private syncMsaaSamples(): void {
    const samples = this.getActiveMsaaSamples();
    if (this.sceneTarget.samples === samples) return;
    this.sceneTarget.samples = samples;
    this.sceneTarget.dispose();
  }

  private getActiveEdgeStrength(): number {
    if (this.visualConfig.fxaa) return 0;
    const eligible = this.qualityTier === 'ultra'
      ? this.sceneTarget.samples > 0 && this.aoConfig.enabled && !this.aoConfig.halfResolution
      : this.qualityTier !== 'low' && !this.web05Reference && this.sceneTarget.samples === 0;
    return eligible && this.aoConfig.debugView === 'final' && this.dofConfig.debugView === 'final'
      ? this.visualConfig.edgeStrength : 0;
  }

  public updateConfig(partial: Partial<AoConfig>): void {
    this.aoConfig = { ...this.aoConfig, ...partial };
    this.syncAoPassFromConfig();
  }

  public setEnabled(enabled: boolean): void {
    this.updateConfig({ enabled });
  }

  public setIntensity(intensity: number): void {
    this.updateConfig({ intensity });
  }

  public setRadius(radius: number): void {
    this.updateConfig({ radius });
  }

  public setDistanceFallOff(distanceFallOff: number): void {
    this.updateConfig({ distanceFallOff });
  }

  public setSamples(samples: AoSamplingQuality): void {
    this.updateConfig({ samples });
  }

  public setHalfResolution(halfResolution: boolean): void {
    this.updateConfig({ halfResolution });
  }

  public setContactShadowsEnabled(contactShadowsEnabled: boolean): void {
    this.updateConfig({ contactShadowsEnabled });
  }

  public setContactStrength(contactStrength: number): void {
    this.updateConfig({ contactStrength });
  }

  public setDebugView(debugView: AoDebugViewMode): void {
    this.updateConfig({ debugView });
  }

  public getConfig(): AoConfig {
    return { ...this.aoConfig };
  }

  // --- DOF & Focus Controls (WEB04D) ---
  public applyDofPreset(presetId: DofPresetId): void {
    const def = DOF_PRESETS[presetId];
    if (!def) return;
    this.updateDofConfig({
      ...DEFAULT_DOF_CONFIG,
      presetId,
      ...def.config,
    });
  }

  public resetPostProcessing(presetId: 'web04c-baseline' | 'web04d-candidate'): void {
    this.applyPreset(ACTIVE_DEFAULT_AO_PRESET);
    this.setDebugView('final');
    this.applyQualityTier(this.qualityTier, this.web05Reference);
    this.applyDofPreset(presetId);
    this.dofConfig.enabled = this.dofConfig.enabled && !this.web05Reference && QUALITY_DOF_DEFAULTS[this.qualityTier].enabled;
    this.dofConfig.samples = this.web05Reference ? 16 : QUALITY_DOF_DEFAULTS[this.qualityTier].samples;
    this.focusController.snapToCurrentTarget(this.activeCamera);
  }

  public updateDofConfig(partial: Partial<DofConfig>): void {
    this.dofConfig = { ...this.dofConfig, ...partial };
    if (this.qualityTier === 'low') this.dofConfig.enabled = false;
    if (partial.autoFocus !== undefined) {
      this.focusController.setAutoFocus(partial.autoFocus);
    }
    if (partial.focusTargetId !== undefined) {
      this.focusController.setFocusTarget(partial.focusTargetId, false);
    }
    if (partial.manualFocusDistanceM !== undefined) {
      this.focusController.setManualFocusDistance(partial.manualFocusDistanceM);
    }
    if (partial.focusSmoothRate !== undefined) {
      this.focusController.setSmoothRate(partial.focusSmoothRate);
    }
  }

  public setDofEnabled(enabled: boolean): void {
    this.updateDofConfig({ enabled });
  }

  public setDofFStop(fStop: number): void {
    this.updateDofConfig({ fStop });
  }

  public setDofMaxBlurPx(maxBlurPx: number): void {
    this.updateDofConfig({ maxBlurPx });
  }

  public setDofForegroundScale(foregroundBlurScale: number): void {
    this.updateDofConfig({ foregroundBlurScale });
  }

  public setDofBackgroundScale(backgroundBlurScale: number): void {
    this.updateDofConfig({ backgroundBlurScale });
  }

  public setDofAutoFocus(autoFocus: boolean): void {
    this.updateDofConfig({ autoFocus });
  }

  public setDofFocusTarget(focusTargetId: string, snap = false): void {
    this.dofConfig.focusTargetId = focusTargetId;
    this.focusController.setFocusTarget(focusTargetId, snap);
    if (snap) {
      this.focusController.snapToCurrentTarget(this.activeCamera);
    }
  }

  public setDofManualFocusDistance(distanceM: number): void {
    this.updateDofConfig({ manualFocusDistanceM: distanceM, autoFocus: false });
  }

  public setDofDebugView(debugView: DofDebugViewMode): void {
    this.updateDofConfig({ debugView });
  }

  public getDofConfig(): DofConfig {
    return { ...this.dofConfig };
  }

  public getFocusSnapshot(): FocusStateSnapshot {
    return this.focusController.getSnapshot();
  }

  public getBufferSizes() {
    const gl = this.renderer.getContext();
    return {
      hdrColor: [this.sceneTarget.width, this.sceneTarget.height],
      aoComposite: [this.aoTarget.width, this.aoTarget.height],
      dofColor: [this.dofTarget.width, this.dofTarget.height],
      fxaaInput: this.visualConfig.fxaa && this.fxaaTarget ? [this.fxaaTarget.width, this.fxaaTarget.height] : null,
      finalOutput: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      ...this.gtaoPass.getBufferSizes(),
    };
  }

  public exportConfig(): Record<string, unknown> {
    const ao = this.getConfig();
    const dof = this.getDofConfig();
    const focus = this.getFocusSnapshot();

    return {
      schema_version: '1.2',
      phase: 'WEB05C',
      web05Reference: this.web05Reference,
      exported_at: new Date().toISOString(),
      qualityTier: this.qualityTier,
      postprocessing: {
        hdrRenderTarget: 'WebGLRenderTarget(HalfFloatType)',
        order: ['RenderPass', 'WorkspaceGTAOPass', 'WorkspaceDOFPass', 'WorkspaceOutputPass', 'FXAA (optional)'],
        outputPassOrder: ['HDR edge AA', 'AgX tone mapping', 'display-linear grade', 'sRGB output transfer'],
        toneMapping: 'OutputPass -> THREE.AgXToneMapping (single pass)',
        outputColorSpace: 'THREE.SRGBColorSpace',
        exposure: this.renderer.toneMappingExposure,
        buffers: this.getBufferSizes(),
        depthSource: 'GTAO opaque perspective depth; transparent shells use the opaque scene behind them',
      },
      visual: this.getVisualConfig(),
      ao: {
        presetId: ao.presetId,
        enabled: ao.enabled,
        intensity: Number(ao.intensity.toFixed(3)),
        radius: Number(ao.radius.toFixed(3)),
        distanceExponent: Number(ao.distanceExponent.toFixed(3)),
        thickness: Number(ao.thickness.toFixed(3)),
        distanceFallOff: Number(ao.distanceFallOff.toFixed(3)),
        samples: ao.samples,
        halfResolution: ao.halfResolution,
        denoiseSamples: ao.denoiseSamples,
        denoiseRadius: ao.denoiseRadius,
        directLightProtection: Number(ao.directLightProtection.toFixed(3)),
        contactShadowsEnabled: ao.contactShadowsEnabled,
        contactStrength: Number(ao.contactStrength.toFixed(3)),
        contactRadius: Number(ao.contactRadius.toFixed(4)),
        contactThickness: Number(ao.contactThickness.toFixed(4)),
      },
      depthOfField: {
        presetId: dof.presetId,
        enabled: dof.enabled,
        fStop: Number(dof.fStop.toFixed(2)),
        focalLengthMm: dof.focalLengthMm,
        effectiveSensorHeightMm: Number((2 * dof.focalLengthMm / this.activeCamera.projectionMatrix.elements[5]).toFixed(4)),
        maxBlurPx: Number(dof.maxBlurPx.toFixed(2)),
        foregroundBlurScale: Number(dof.foregroundBlurScale.toFixed(2)),
        backgroundBlurScale: Number(dof.backgroundBlurScale.toFixed(2)),
        focusDeadzoneM: Number(dof.focusDeadzoneM.toFixed(3)),
        samples: dof.samples,
        focusSmoothRate: dof.focusSmoothRate,
        debugView: dof.debugView,
        focus,
      },
    };
  }

  private syncAoPassFromConfig(): void {
    this.gtaoPass.invalidateOcclusion();
    this.gtaoPass.enabled = this.aoConfig.enabled;
    this.gtaoPass.setHalfResolution(this.aoConfig.halfResolution);
    this.gtaoPass.updateGtaoMaterial({
      radius: this.aoConfig.radius,
      distanceExponent: this.aoConfig.distanceExponent,
      thickness: this.aoConfig.thickness,
      distanceFallOff: this.aoConfig.distanceFallOff,
      scale: 1.0,
      samples: this.aoConfig.samples,
      screenSpaceRadius: false,
    });
    this.gtaoPass.updatePdMaterial({
      lumaPhi: 10,
      depthPhi: 2.2,
      normalPhi: 3.0,
      radius: this.aoConfig.denoiseRadius,
      radiusExponent: 1.8,
      rings: 2,
      samples: this.aoConfig.denoiseSamples,
    });
    this.gtaoPass.setContactParams(
      this.aoConfig.contactShadowsEnabled,
      this.aoConfig.contactStrength,
      this.aoConfig.contactRadius,
      this.aoConfig.contactThickness,
    );
    this.gtaoPass.setCompositeParams(
      this.aoConfig.intensity,
      this.aoConfig.directLightProtection,
      this.aoConfig.debugView === 'ao-only',
    );
  }

  public dispose(): void {
    this.gtaoPass.dispose();
    this.dofPass.dispose();
    this.outputPass.dispose();
    this.sceneTarget.dispose();
    this.aoTarget.dispose();
    this.dofTarget.dispose();
    this.fxaaTarget?.dispose();
    this.fxaaPass?.dispose();
  }
}
