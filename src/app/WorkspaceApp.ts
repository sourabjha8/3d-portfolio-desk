import { AnimationDirector } from '../animations/AnimationDirector';
import type { QualityTier } from '../config/sceneConfig';
import { PerformanceMonitor } from '../engine/PerformanceMonitor';
import { QualityManager } from '../engine/QualityManager';
import { RendererManager } from '../engine/RendererManager';
import { SceneLoader, type LoadedWorkspaceRuntime } from '../engine/SceneLoader';
import { DebugPanel } from '../ui/DebugPanel';
import { OverlayUI } from '../ui/OverlayUI';

export interface WorkspaceAppDebugHandle {
  runtime: LoadedWorkspaceRuntime;
  rendererManager: RendererManager;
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

      this.qualityManager = new QualityManager(
        this.rendererManager,
        this.runtime.lightingManager,
        this.runtime.materialManager,
        initialTier,
      );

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
          cameraManager: this.runtime.cameraManager,
          lightingManager: this.runtime.lightingManager,
          materialManager: this.runtime.materialManager,
          objectRegistry: this.runtime.objectRegistry,
          qualityManager: this.qualityManager,
          performanceMonitor: this.performanceMonitor,
        });
      }

      // Sync initial resize & render first frame before fading out loading overlay
      this.handleResize();
      this.renderSingleFrame();

      window.addEventListener('resize', this.handleResizeBound);
      this.startRenderLoop();
      this.overlayUI.hideLoading();

      // Expose clean diagnostic handle in dev mode for automated browser verification
      if (import.meta.env.DEV || params.get('debug') === '1') {
        window.__WORKSPACE_APP__ = {
          runtime: this.runtime,
          rendererManager: this.rendererManager,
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
  }

  private renderSingleFrame(): void {
    if (!this.rendererManager || !this.runtime) return;
    this.runtime.cameraManager.update();
    const activeCam = this.runtime.cameraManager.getActiveCamera();
    this.rendererManager.renderer.render(this.runtime.scene, activeCam);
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
    this.runtime?.cameraManager.dispose();
    this.sceneLoader?.dispose();
    this.rendererManager?.dispose();
  }
}
