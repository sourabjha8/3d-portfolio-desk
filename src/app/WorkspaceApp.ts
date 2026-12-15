import { Mesh } from 'three';
import gsap from 'gsap';
import { AnimationDirector } from '../animations/AnimationDirector';
import { AO_PRESETS, type AoPresetId } from '../config/aoConfig';
import { DOF_PRESETS, type DofPresetId } from '../config/dofConfig';
import {
  MATERIAL_PRESET_BATCHES,
  type MaterialPresetId,
} from '../config/materialOverrides';
import {
  DEFAULT_QUALITY_TIER,
  LIGHTING_PRESETS,
  QUALITY_PRESETS,
  type LightingPresetId,
  type QualityTier,
} from '../config/sceneConfig';
import { VISUAL_PRESETS, type VisualPresetId } from '../config/visualConfig';
import { PerformanceMonitor } from '../engine/PerformanceMonitor';
import { PostProcessingManager } from '../engine/PostProcessingManager';
import { QualityManager } from '../engine/QualityManager';
import { measureRendering, type RenderingBenchmarkMode, type RenderingBenchmarkResult } from '../engine/RenderingBenchmark';
import { RendererManager } from '../engine/RendererManager';
import { RigidMeshInstances } from '../engine/RigidMeshInstances';
import { SceneLoader, type LoadedWorkspaceRuntime } from '../engine/SceneLoader';
import { ShadowCache } from '../engine/ShadowCache';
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
  runBenchmark: (mode: RenderingBenchmarkMode | boolean) => Promise<RenderingBenchmarkResult>;
}

declare global {
  interface Window {
    __WORKSPACE_APP__?: WorkspaceAppDebugHandle;
  }
}

export class WorkspaceApp {
  private readonly overlayUI: OverlayUI;
  private heroExpansion = 0;
  private deskDispersal = 0;
  private rendererManager: RendererManager | null = null;
  private postProcessingManager: PostProcessingManager | null = null;
  private sceneLoader: SceneLoader | null = null;
  private runtime: LoadedWorkspaceRuntime | null = null;
  private qualityManager: QualityManager | null = null;
  private performanceMonitor: PerformanceMonitor | null = null;
  private animationDirector: AnimationDirector | null = null;
  private debugPanel: DebugPanel | null = null;
  private readonly shadowCache = new ShadowCache();
  private benchmark: AbortController | null = null;
  private uniqueSceneTriangles = 0;
  private instances: RigidMeshInstances | null = null;
  private logResolution = false;
  private lastResolutionLog = '';

  private readonly handleResizeBound: () => void;

  constructor() {
    this.overlayUI = new OverlayUI();
    this.handleResizeBound = this.handleResize.bind(this);
  }

  public setHeroScroll(expansion: number, dispersal: number): void {
    this.heroExpansion = expansion;
    this.deskDispersal = dispersal;
  }

  public async start(): Promise<void> {
    const startTime = performance.now();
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
      canvas.addEventListener('webglcontextlost', this.handleContextLost);

      // Optional 16:9 exact composition lock via URL query (?aspect=16x9)
      const params = new URLSearchParams(window.location.search);
      const debug = import.meta.env.DEV || params.get('debug') === '1';
      this.logResolution = debug;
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
      const countedGeometry = new Set<number>();
      this.runtime.workspaceRoot.traverse(object => {
        if (!(object instanceof Mesh) || countedGeometry.has(object.geometry.id)) return;
        countedGeometry.add(object.geometry.id);
        this.uniqueSceneTriangles += Math.floor((object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3);
      });

      // Determine initial quality tier (URL override supported for validation)
      const requestedTier = params.get('quality') === 'medium' ? 'balanced' : params.get('quality');
      const initialTier: QualityTier =
        requestedTier && Object.hasOwn(QUALITY_PRESETS, requestedTier) ? requestedTier as QualityTier : DEFAULT_QUALITY_TIER;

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
      if (params.get('reference') === 'web05') this.qualityManager.useWeb05Reference();
      this.instances = new RigidMeshInstances(this.runtime.scene, this.runtime.workspaceRoot);
      this.instances.setEnabled(this.qualityManager.getTier() !== 'ultra');
      this.qualityManager.onChange(tier => this.instances?.setEnabled(tier !== 'ultra'));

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
        debug,
      );

      // Initialize future animation director (scaffolds only; no production animations executed)
      this.animationDirector = new AnimationDirector({
        cameraManager: this.runtime.cameraManager,
        objectRegistry: this.runtime.objectRegistry,
        lightingManager: this.runtime.lightingManager,
        materialManager: this.runtime.materialManager,
      });

      // Development-only debug panel (enabled in Vite dev mode or when ?debug=1)
      if (debug) {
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
          runBenchmark: moving => this.runBenchmark(moving),
          getInstancingStats: () => this.instances?.getStats(),
          uniqueSceneTriangles: this.uniqueSceneTriangles,
        });
      }

      // Sync initial resize & render first frame (measuring WebGL shader compile time separately)
      this.handleResize();
      const firstCompileStart = performance.now();
      this.renderSingleFrame();
      this.runtime.timings.firstFrameCompileMs = Number(
        (performance.now() - firstCompileStart).toFixed(1),
      );
      this.runtime.timings.timeToFirstFrameMs = Number((performance.now() - startTime).toFixed(1));

      window.addEventListener('resize', this.handleResizeBound);
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
      this.rendererManager.observeResolution(this.handleResizeBound);
      this.startRenderLoop();
      this.overlayUI.hideLoading();
      this.runtime.timings.timeToInteractiveMs = Number((performance.now() - startTime).toFixed(1));

      // Expose clean diagnostic handle in dev mode for automated browser verification
      if (debug) {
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
          runBenchmark: moving => this.runBenchmark(moving),
        };
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unexpected error while loading the 3D scene.';
      this.showFallback('3D workspace unavailable', message);
    }
  }

  private handleResize(): void {
    if (!this.rendererManager || !this.runtime) return;
    const { aspect } = this.rendererManager.resize();
    this.runtime.cameraManager.updateAspect(aspect);
    this.postProcessingManager?.resize();
    if (this.logResolution && this.postProcessingManager) {
      const resolution = this.rendererManager.getMetrics();
      const buffers = this.postProcessingManager.getBufferSizes();
      const signature = JSON.stringify([resolution.windowSize, resolution.canvasCssSize, resolution.pixelRatio, buffers]);
      if (signature !== this.lastResolutionLog) {
        this.lastResolutionLog = signature;
        console.info('[WEB05C native resolution]', { ...resolution, buffers, adaptiveResolution: false });
      }
    }
  }

  private renderSingleFrame(): void {
    if (!this.rendererManager || !this.runtime) return;
    const monitor = this.performanceMonitor;
    this.rendererManager.renderer.info.reset();
    monitor?.beginGpuFrame();
    monitor?.beginStage('Scene updates');
    this.runtime.cameraManager.setHeroExpansion(this.heroExpansion);
    this.runtime.cameraManager.update();
    if (!this.benchmark) this.animationDirector?.setDeskDispersal(this.deskDispersal);
    const activeCam = this.runtime.cameraManager.getActiveCamera();
    this.instances?.update();
    monitor?.endStage('Scene updates');
    monitor?.beginStage('Shadow validation');
    this.shadowCache.update(this.rendererManager.renderer, this.runtime.scene, activeCam);
    monitor?.endStage('Shadow validation');
    if (this.postProcessingManager) {
      this.postProcessingManager.render(activeCam, monitor ?? undefined);
    } else {
      this.rendererManager.renderer.render(this.runtime.scene, activeCam);
    }
    monitor?.endGpuFrame();
  }

  private startRenderLoop(): void {
    gsap.ticker.add(this.renderTick);
  }

  private readonly renderTick = () => {
    const now = performance.now();
    try {
      this.renderSingleFrame();
      if (!document.hidden) this.performanceMonitor?.recordFrame(now);
    } catch (error) {
      if (this.logResolution) console.error('[WEB05C rendering]', error);
      this.showFallback('3D workspace unavailable', error instanceof Error ? error.message : 'Rendering stopped.');
    }
  };

  private readonly handleContextLost = () => {
    this.showFallback('3D workspace unavailable', 'The browser lost the graphics context.');
  };

  private readonly handleVisibilityChange = () => {
    this.performanceMonitor?.resetFrameCadence();
    if (document.hidden) this.benchmark?.abort();
  };

  private showFallback(title: string, message: string): void {
    gsap.ticker.remove(this.renderTick);
    this.benchmark?.abort();
    this.debugPanel?.dispose();
    this.overlayUI.showError(title, message);
  }

  private async runBenchmark(mode: RenderingBenchmarkMode | boolean): Promise<RenderingBenchmarkResult> {
    if (this.benchmark || !this.runtime || !this.postProcessingManager || !this.performanceMonitor) return null;
    const controller = new AbortController();
    this.benchmark = controller;
    try {
      const scenario = typeof mode === 'boolean' ? (mode ? 'combined' : 'static') : mode;
      return await measureRendering(this.runtime, this.postProcessingManager, this.performanceMonitor, scenario, controller.signal);
    } finally {
      this.benchmark = null;
    }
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
      adaptiveQuality: false,
      renderBuffers: this.postProcessingManager?.getBufferSizes(),
      web05Reference: this.qualityManager.isWeb05Reference(),
      uniqueSceneTriangles: this.uniqueSceneTriangles,
      instancing: this.instances?.getStats(),
      activeTransmissionMaterials: this.runtime.materialManager.getActiveTransmissionMaterials(),
      stageMetrics: this.performanceMonitor.getStageMetrics(),
      frameTiming: this.performanceMonitor.getFrameTiming(),
      renderer: this.rendererManager.getMetrics(),
      performance: this.performanceMonitor.getMetrics(),
      futureSequences: this.animationDirector?.listSequences().map((s) => ({
        id: s.id,
        implemented: s.implemented,
      })),
    };
  }

  public dispose(): void {
    gsap.ticker.remove(this.renderTick);
    window.removeEventListener('resize', this.handleResizeBound);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.rendererManager?.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.benchmark?.abort();
    this.debugPanel?.dispose();
    this.animationDirector?.dispose();
    this.postProcessingManager?.dispose();
    this.performanceMonitor?.dispose();
    this.runtime?.cameraManager.dispose();
    this.instances?.dispose();
    this.sceneLoader?.dispose();
    this.rendererManager?.dispose();
  }
}
