import { AnimationDirector } from '../animations/AnimationDirector';
import { AO_PRESETS, type AoPresetId } from '../config/aoConfig';
import { DOF_PRESETS, type DofPresetId } from '../config/dofConfig';
import {
  MATERIAL_PRESET_BATCHES,
  type MaterialPresetId,
} from '../config/materialOverrides';
import {
  LIGHTING_PRESETS,
  type LightingPresetId,
  type QualityTier,
} from '../config/sceneConfig';
import { VISUAL_PRESETS, type VisualPresetId } from '../config/visualConfig';
import { PerformanceMonitor } from '../engine/PerformanceMonitor';
import { PostProcessingManager } from '../engine/PostProcessingManager';
import { QualityManager } from '../engine/QualityManager';
import { RendererManager } from '../engine/RendererManager';
import { SceneLoader, type LoadedWorkspaceRuntime } from '../engine/SceneLoader';
import { DebugPanel } from '../ui/DebugPanel';
import { OverlayUI } from '../ui/OverlayUI';

export interface WorkspaceAppDebugHandle {
  runtime: LoadedWorkspaceRuntime;
  rendererManager: RendererManager;
  postProcessingManager: PostProcessingManager;
  qualityManager: QualityManager;
  performanceMonitor: PerformanceMonitor;
  animationDirector: AnimationDirector;
  setQuality: (tier: QualityTier) => void;
  setAspectLock16x9: (locked: boolean) => void;
  getDiagnostics: () => Record<string, unknown>;
}

declare global {
  interface Window {
    __WORKSPACE_APP__?: WorkspaceAppDebugHandle;
  }
}

export class WorkspaceApp {
  private readonly overlayUI: OverlayUI;
  private rendererManager: RendererManager | null = null;
  private postProcessingManager: PostProcessingManager | null = null;
  private sceneLoader: SceneLoader | null = null;
  private runtime: LoadedWorkspaceRuntime | null = null;
  private qualityManager: QualityManager | null = null;
  private performanceMonitor: PerformanceMonitor | null = null;
  private animationDirector: AnimationDirector | null = null;
  private debugPanel: DebugPanel | null = null;

  private rafId: number | null = null;
  private readonly handleResizeBound: () => void;

  constructor() {
    this.overlayUI = new OverlayUI();
    this.handleResizeBound = this.handleResize.bind(this);
  }

  public async start(): Promise<void> {
    // 1. Graceful WebGL fallback check before initializing Three.js
    const webglCheck = RendererManager.checkWebGLSupport();
    if (!webglCheck.supported) {
      this.overlayUI.showError(
        'WebGL Not Supported',
        webglCheck.reason ??
          'This interactive 3D workspace requires WebGL, which is unavailable on this device or browser.',
      );
      return;
    }

    const canvas = document.getElementById('workspace-canvas') as HTMLCanvasElement | null;
    const stageEl = document.getElementById('canvas-stage');
    const debugRoot = document.getElementById('debug-panel-root');

    if (!canvas || !stageEl || !debugRoot) {
      this.overlayUI.showError(
        'Missing Canvas Mount',
        'Required DOM containers (#workspace-canvas, #canvas-stage) were not found.',
      );
      return;
    }

    try {
      this.overlayUI.updateProgress(0.02, 'Initializing WebGL2 renderer…');
      this.rendererManager = new RendererManager(canvas, stageEl);

      // Optional 16:9 exact composition lock via URL query (?aspect=16x9)
      const params = new URLSearchParams(window.location.search);
      if (params.get('aspect') === '16x9') {
        this.rendererManager.setAspectLock16x9(true);
      }

      this.sceneLoader = new SceneLoader(this.rendererManager.renderer);
      this.runtime = await this.sceneLoader.loadWorkspace(
        this.rendererManager,
        ({ progress, stage }) => {
          this.overlayUI.updateProgress(progress, stage);
        },
      );

      // Determine initial quality tier (URL override supported for validation)
      const requestedTier = params.get('quality');
      const initialTier: QualityTier =
        requestedTier === 'low' || requestedTier === 'medium' || requestedTier === 'high'
          ? requestedTier
          : 'high';

      // Optional lighting/material preset overrides via URL query
      const requestedPreset = params.get('preset') as LightingPresetId | null;
      if (requestedPreset && requestedPreset in LIGHTING_PRESETS) {
        this.runtime.lightingManager.applyPreset(requestedPreset);
      }
      const requestedMatPreset = params.get('matPreset') as MaterialPresetId | null;
      if (requestedMatPreset && requestedMatPreset in MATERIAL_PRESET_BATCHES) {
        this.runtime.materialManager.applyMaterialPreset(requestedMatPreset);
      }

      // Initialize maintainable postprocessing manager (HDR MSAA + GTAO + Optical DOF + OutputPass)
      this.postProcessingManager = new PostProcessingManager(
        this.rendererManager.renderer,
        this.runtime.scene,
        this.runtime.workspaceRoot,
        this.runtime.objectRegistry,
        this.runtime.cameraManager.getActiveCamera(),
      );

      this.qualityManager = new QualityManager(
        this.rendererManager,
        this.runtime.lightingManager,
        this.runtime.materialManager,
        this.postProcessingManager,
        initialTier,
      );

      const requestedVisualPreset = params.get('visualPreset') as VisualPresetId | null;
      if (requestedVisualPreset && Object.hasOwn(VISUAL_PRESETS, requestedVisualPreset)) {
        this.postProcessingManager.applyVisualPreset(requestedVisualPreset);
      }

      // Optional AO / DOF preset overrides via URL query
      const requestedAoPreset = params.get('aoPreset') as AoPresetId | null;
      if (requestedAoPreset && requestedAoPreset in AO_PRESETS) {
        this.postProcessingManager.applyPreset(requestedAoPreset);
      }
      const requestedDofPreset = params.get('dofPreset') as DofPresetId | null;
      if (requestedDofPreset && Object.hasOwn(DOF_PRESETS, requestedDofPreset)) {
        this.postProcessingManager.applyDofPreset(requestedDofPreset);
      }

      this.performanceMonitor = new PerformanceMonitor(
        this.rendererManager.renderer,
        this.runtime.timings,
        this.runtime.objectRegistry.verification.foundControllers,
        this.runtime.materialManager.totalUniqueTextures,
      );

      // Initialize future animation director (scaffolds only; no production animations executed)
      this.animationDirector = new AnimationDirector({
        cameraManager: this.runtime.cameraManager,
        objectRegistry: this.runtime.objectRegistry,
        lightingManager: this.runtime.lightingManager,
        materialManager: this.runtime.materialManager,
      });

      // Development-only debug panel (enabled in Vite dev mode or when ?debug=1)
      if (import.meta.env.DEV || params.get('debug') === '1') {
        this.debugPanel = new DebugPanel({
          rootEl: debugRoot,
          rendererManager: this.rendererManager,
          postProcessingManager: this.postProcessingManager,
          cameraManager: this.runtime.cameraManager,
          lightingManager: this.runtime.lightingManager,
          materialManager: this.runtime.materialManager,
          objectRegistry: this.runtime.objectRegistry,
          qualityManager: this.qualityManager,
          performanceMonitor: this.performanceMonitor,
        });
      }

      // Sync initial resize & render first frame (measuring WebGL shader compile time separately)
      this.handleResize();
      const firstCompileStart = performance.now();
      this.renderSingleFrame();
      this.runtime.timings.firstFrameCompileMs = Number(
        (performance.now() - firstCompileStart).toFixed(1),
      );

      window.addEventListener('resize', this.handleResizeBound);
      this.startRenderLoop();
      this.overlayUI.hideLoading();

      // Expose clean diagnostic handle in dev mode for automated browser verification
      if (import.meta.env.DEV || params.get('debug') === '1') {
        window.__WORKSPACE_APP__ = {
          runtime: this.runtime,
          rendererManager: this.rendererManager,
          postProcessingManager: this.postProcessingManager,
          qualityManager: this.qualityManager,
          performanceMonitor: this.performanceMonitor,
          animationDirector: this.animationDirector,
          setQuality: (tier) => this.qualityManager?.setTier(tier),
          setAspectLock16x9: (locked) => {
            this.rendererManager?.setAspectLock16x9(locked);
            this.handleResize();
          },
          getDiagnostics: () => this.collectDiagnostics(),
        };
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unexpected error while loading the 3D scene.';
      console.error('[WorkspaceApp] Initialization failed:', error);
      this.overlayUI.showError('Failed to Load 3D Workspace', message);
    }
  }

  private handleResize(): void {
    if (!this.rendererManager || !this.runtime) return;
    const { aspect } = this.rendererManager.resize();
    this.runtime.cameraManager.updateAspect(aspect);
    this.postProcessingManager?.resize();
  }

  private renderSingleFrame(): void {
    if (!this.rendererManager || !this.runtime) return;
    this.runtime.cameraManager.update();
    const activeCam = this.runtime.cameraManager.getActiveCamera();
    this.rendererManager.renderer.info.reset();
    this.performanceMonitor?.beginGpuFrame();
    if (this.postProcessingManager) {
      this.postProcessingManager.render(activeCam);
    } else {
      this.rendererManager.renderer.render(this.runtime.scene, activeCam);
    }
    this.performanceMonitor?.endGpuFrame();
  }

  private startRenderLoop(): void {
    const tick = (now: number) => {
      this.rafId = window.requestAnimationFrame(tick);
      this.renderSingleFrame();
      this.performanceMonitor?.recordFrame(now);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private collectDiagnostics(): Record<string, unknown> {
    if (!this.runtime || !this.rendererManager || !this.performanceMonitor || !this.qualityManager) {
      return {};
    }
    return {
      camera: this.runtime.cameraManager.verification,
      registry: this.runtime.objectRegistry.verification,
      tapestry: this.runtime.materialManager.tapestryVerification,
      materials: {
        totalUniqueMaterials: this.runtime.materialManager.totalUniqueMaterials,
        totalUniqueTextures: this.runtime.materialManager.totalUniqueTextures,
        ultrawideDisplayAccessible: Boolean(
          this.runtime.materialManager.getDisplayMaterial('ultrawide')?.emissiveMap,
        ),
        laptopDisplayAccessible: Boolean(
          this.runtime.materialManager.getDisplayMaterial('laptop')?.emissiveMap,
        ),
        lightBarDiffuserAccessible: Boolean(
          this.runtime.materialManager.getDiffuserMaterial('monitorLightBar'),
        ),
        deskLampDiffuserAccessible: Boolean(
          this.runtime.materialManager.getDiffuserMaterial('deskLamp'),
        ),
      },
      lighting: this.runtime.lightingManager.getState(),
      ao: this.postProcessingManager?.getConfig() ?? null,
      dof: this.postProcessingManager?.getDofConfig() ?? null,
      visual: this.postProcessingManager?.getVisualConfig() ?? null,
      focus: this.postProcessingManager?.getFocusSnapshot() ?? null,
      qualityTier: this.qualityManager.getTier(),
      renderer: this.rendererManager.getMetrics(),
      performance: this.performanceMonitor.getMetrics(),
      futureSequences: this.animationDirector?.listSequences().map((s) => ({
        id: s.id,
        implemented: s.implemented,
      })),
    };
  }

  public dispose(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleResizeBound);
    this.debugPanel?.dispose();
    this.animationDirector?.dispose();
    this.postProcessingManager?.dispose();
    this.runtime?.cameraManager.dispose();
    this.sceneLoader?.dispose();
    this.rendererManager?.dispose();
  }
}
