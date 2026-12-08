import * as THREE from 'three';
import {
  ACTIVE_DEFAULT_PRESET_ID,
  LIGHTING_PRESETS,
  QUALITY_PRESETS,
  type QualityTier,
  type ShadowFilterMode,
} from '../config/sceneConfig';

export interface RendererMetrics {
  width: number;
  height: number;
  pixelRatio: number;
  drawingBufferWidth: number;
  drawingBufferHeight: number;
  maxAnisotropy: number;
  rendererLabel: string;
  shadowFilterMode: ShadowFilterMode;
}

export class RendererManager {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly canvas: HTMLCanvasElement;
  public readonly stageEl: HTMLElement;

  private pixelRatioCap: number = QUALITY_PRESETS.high.pixelRatioCap;
  private lock16x9 = false;
  private exposure: number = LIGHTING_PRESETS[ACTIVE_DEFAULT_PRESET_ID].exposure;
  private shadowFilterMode: ShadowFilterMode = LIGHTING_PRESETS[ACTIVE_DEFAULT_PRESET_ID].shadowFilter;

  constructor(canvas: HTMLCanvasElement, stageEl: HTMLElement) {
    this.canvas = canvas;
    this.stageEl = stageEl;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
      preserveDrawingBuffer: false,
    });

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = this.exposure;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = true;
    // Manual per-frame reset so multi-pass EffectComposer telemetry reports true total draw calls
    this.renderer.info.autoReset = false;

    this.resize();
  }

  public static checkWebGLSupport(): { supported: boolean; reason?: string } {
    try {
      const testCanvas = document.createElement('canvas');
      const gl2 = testCanvas.getContext('webgl2');
      if (gl2) {
        return { supported: true };
      }
      const gl1 =
        testCanvas.getContext('webgl') || testCanvas.getContext('experimental-webgl');
      if (gl1) {
        return { supported: true };
      }
      return {
        supported: false,
        reason: 'Your browser or GPU does not support WebGL rendering.',
      };
    } catch (error) {
      return {
        supported: false,
        reason: error instanceof Error ? error.message : 'WebGL context creation failed.',
      };
    }
  }

  public setAspectLock16x9(locked: boolean): void {
    this.lock16x9 = locked;
    this.stageEl.classList.toggle('aspect-16x9', locked);
    this.resize();
  }

  public isAspectLocked16x9(): boolean {
    return this.lock16x9;
  }

  public setExposure(exposure: number): void {
    this.exposure = exposure;
    this.renderer.toneMappingExposure = exposure;
  }

  public getExposure(): number {
    return this.exposure;
  }

  public setShadowFilterMode(mode: ShadowFilterMode, scene?: THREE.Scene): void {
    if (this.shadowFilterMode === mode) return;
    this.shadowFilterMode = mode;
    this.renderer.shadowMap.type =
      mode === 'vsm' ? THREE.VSMShadowMap : THREE.PCFShadowMap;
    this.renderer.shadowMap.needsUpdate = true;

    // Trigger shader recompile on materials when shadow map type switches
    if (scene) {
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m) m.needsUpdate = true;
          });
        }
      });
    }
  }

  public getShadowFilterMode(): ShadowFilterMode {
    return this.shadowFilterMode;
  }

  public setPixelRatioCap(cap: number): void {
    this.pixelRatioCap = cap;
    this.resize();
  }

  public applyQualityTier(tier: QualityTier): void {
    const preset = QUALITY_PRESETS[tier];
    this.pixelRatioCap = preset.pixelRatioCap;
    this.resize();
  }

  public resize(): { width: number; height: number; aspect: number } {
    const rect = this.stageEl.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width || window.innerWidth));
    const height = Math.max(1, Math.round(rect.height || window.innerHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, this.pixelRatioCap);

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);

    return { width, height, aspect: width / height };
  }

  public getMetrics(): RendererMetrics {
    const size = new THREE.Vector2();
    const drawingSize = new THREE.Vector2();
    this.renderer.getSize(size);
    this.renderer.getDrawingBufferSize(drawingSize);

    let rendererLabel = 'WebGL';
    try {
      const gl = this.renderer.getContext();
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      if (debugInfo) {
        rendererLabel = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL));
      } else {
        rendererLabel = String(gl.getParameter(gl.RENDERER));
      }
    } catch {
      // Ignore restricted context info
    }

    return {
      width: Math.round(size.x),
      height: Math.round(size.y),
      pixelRatio: this.renderer.getPixelRatio(),
      drawingBufferWidth: Math.round(drawingSize.x),
      drawingBufferHeight: Math.round(drawingSize.y),
      maxAnisotropy: this.renderer.capabilities.getMaxAnisotropy(),
      rendererLabel,
      shadowFilterMode: this.shadowFilterMode,
    };
  }

  public dispose(): void {
    this.renderer.dispose();
  }
}
