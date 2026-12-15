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
  windowSize: [number, number];
  canvasClientSize: [number, number];
  canvasCssSize: [number, number];
  canvasBackingSize: [number, number];
  nativeDeviceSize: [number, number];
  nativeOutput: boolean;
  viewportScale: number;
  pixelRatio: number;
  devicePixelRatio: number;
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

  private deviceBox: { cssWidth: number; cssHeight: number; width: number; height: number; dpr: number } | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private ratioQuery: MediaQueryList | null = null;
  private lock16x9 = false;
  private exposure: number = LIGHTING_PRESETS[ACTIVE_DEFAULT_PRESET_ID].exposure;
  private shadowFilterMode: ShadowFilterMode = LIGHTING_PRESETS[ACTIVE_DEFAULT_PRESET_ID].shadowFilter;

  constructor(canvas: HTMLCanvasElement, stageEl: HTMLElement) {
    this.canvas = canvas;
    this.stageEl = stageEl;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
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
    // Keep the draw count across the scene and all postprocessing passes.
    this.renderer.info.autoReset = false;

    this.resize();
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

  public applyQualityTier(tier: QualityTier): void {
    this.renderer.transmissionResolutionScale = QUALITY_PRESETS[tier].transmissionResolutionScale;
  }

  public resize(): { width: number; height: number; aspect: number } {
    // The stage stays at layout size while the hero animates the visual layer inside it.
    const rect = this.stageEl.getBoundingClientRect();
    const width = Math.max(1, rect.width || window.innerWidth);
    const height = Math.max(1, rect.height || window.innerHeight);
    const aspect = this.lock16x9 ? 16 / 9 : width / height;
    if (!rect.width || !rect.height || this.renderer.getContext().isContextLost()) return { width, height, aspect };
    const dpr = window.devicePixelRatio || 1;
    const [physicalWidth, physicalHeight] = this.getNativeDeviceSize(rect, dpr);
    if (this.canvas.width !== physicalWidth || this.canvas.height !== physicalHeight ||
        this.renderer.getPixelRatio() !== dpr) {
      // Three.js floors CSS size × DPR. Keep the browser's snapped device box
      // when the canvas or its centered letterbox spans fractional CSS pixels.
      const cssUnits = (pixels: number) => (pixels + 1e-7) / dpr;
      this.renderer.setDrawingBufferSize(cssUnits(physicalWidth), cssUnits(physicalHeight), dpr);
      this.stageEl.style.setProperty('--device-pixel', `${1 / dpr}px`);
    }

    return { width, height, aspect };
  }

  private getNativeDeviceSize(rect: DOMRect, dpr: number): [number, number] {
    const box = this.deviceBox;
    if (box?.dpr === dpr && Math.abs(rect.width - box.cssWidth) < 0.02 &&
        Math.abs(rect.height - box.cssHeight) < 0.02 &&
        Math.abs(rect.width * dpr - box.width) <= 1 &&
        Math.abs(rect.height * dpr - box.height) <= 1) {
      return [box.width, box.height];
    }
    return [
      Math.max(1, Math.round(rect.right * dpr) - Math.round(rect.left * dpr)),
      Math.max(1, Math.round(rect.bottom * dpr) - Math.round(rect.top * dpr)),
    ];
  }

  public observeResolution(onResize: () => void): void {
    this.resizeObserver = new ResizeObserver(([entry]) => {
      const box = entry?.devicePixelContentBoxSize?.[0];
      this.deviceBox = box && box.inlineSize > 0 && box.blockSize > 0 ? {
        cssWidth: entry.contentRect.width, cssHeight: entry.contentRect.height,
        width: box.inlineSize, height: box.blockSize, dpr: window.devicePixelRatio || 1,
      } : null;
      onResize();
    });
    try {
      this.resizeObserver.observe(this.canvas, { box: 'device-pixel-content-box' });
    } catch {
      this.resizeObserver.observe(this.canvas);
    }
    const watchRatio = () => {
      this.ratioQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
      this.ratioQuery.addEventListener('change', this.handleRatioChange, { once: true });
    };
    this.handleRatioChange = () => {
      this.deviceBox = null;
      watchRatio();
      onResize();
    };
    watchRatio();
  }

  private handleRatioChange = () => {};

  public getMetrics(): RendererMetrics {
    const rect = this.stageEl.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const nativeDeviceSize = this.getNativeDeviceSize(rect, dpr);
    const gl = this.renderer.getContext();
    let rendererLabel = 'WebGL';
    try {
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
      width: this.canvas.clientWidth,
      height: this.canvas.clientHeight,
      windowSize: [window.innerWidth, window.innerHeight],
      canvasClientSize: [this.canvas.clientWidth, this.canvas.clientHeight],
      canvasCssSize: [rect.width, rect.height],
      canvasBackingSize: [this.canvas.width, this.canvas.height],
      nativeDeviceSize,
      nativeOutput: rect.width > 0 && rect.height > 0 && !gl.isContextLost() &&
        gl.drawingBufferWidth === nativeDeviceSize[0] && gl.drawingBufferHeight === nativeDeviceSize[1] &&
        this.renderer.getPixelRatio() === dpr,
      viewportScale: window.visualViewport?.scale ?? 1,
      pixelRatio: this.renderer.getPixelRatio(),
      devicePixelRatio: dpr,
      drawingBufferWidth: gl.drawingBufferWidth,
      drawingBufferHeight: gl.drawingBufferHeight,
      maxAnisotropy: this.renderer.capabilities.getMaxAnisotropy(),
      rendererLabel,
      shadowFilterMode: this.shadowFilterMode,
    };
  }

  public dispose(): void {
    this.resizeObserver?.disconnect();
    this.ratioQuery?.removeEventListener('change', this.handleRatioChange);
    this.renderer.dispose();
  }
}
