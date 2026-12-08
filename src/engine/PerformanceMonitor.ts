import * as THREE from 'three';
import type { AssetLoadTimings } from './AssetLoader';

export interface MeasuredPerformanceMetrics {
  /** Measured over rolling frame window */
  fps: number;
  /** Smoothed frame delta in ms (measured) */
  frameTimeMs: number;
  /** Directly measured from renderer.info.render.calls */
  drawCalls: number;
  /** Directly measured from renderer.info.render.triangles */
  triangles: number;
  /** Directly measured from renderer.info.memory.textures */
  gpuTextureCount: number;
  /** Directly measured from renderer.info.memory.geometries */
  gpuGeometryCount: number;
  /** Count of unique textures discovered in workspace.glb materials (measured) */
  sceneTextureCount: number;
  /** Measured asset loading timings in ms */
  assetLoadMs: AssetLoadTimings;
  /** Verified controller count in loaded scene (measured) */
  controllerCount: number;
  /** Active drawing buffer resolution (measured) */
  resolutionWidth: number;
  resolutionHeight: number;
  pixelRatio: number;
}

export class PerformanceMonitor {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly assetLoadMs: AssetLoadTimings;
  private readonly controllerCount: number;
  private readonly sceneTextureCount: number;

  private lastTimestamp = 0;
  private accumTimeMs = 0;
  private accumFrames = 0;
  private measuredFps = 0;
  private measuredFrameTimeMs = 0;

  constructor(
    renderer: THREE.WebGLRenderer,
    assetLoadMs: AssetLoadTimings,
    controllerCount: number,
    sceneTextureCount: number,
  ) {
    this.renderer = renderer;
    this.assetLoadMs = assetLoadMs;
    this.controllerCount = controllerCount;
    this.sceneTextureCount = sceneTextureCount;
  }

  public recordFrame(nowMs: number): void {
    if (this.lastTimestamp === 0) {
      this.lastTimestamp = nowMs;
      return;
    }

    const delta = nowMs - this.lastTimestamp;
    this.lastTimestamp = nowMs;

    if (delta > 0 && delta < 2000) {
      this.accumTimeMs += delta;
      this.accumFrames += 1;

      if (this.accumTimeMs >= 350) {
        this.measuredFrameTimeMs = this.accumTimeMs / this.accumFrames;
        this.measuredFps = (this.accumFrames * 1000) / this.accumTimeMs;
        this.accumTimeMs = 0;
        this.accumFrames = 0;
      }
    }
  }

  public getMetrics(): MeasuredPerformanceMetrics {
    const drawingSize = new THREE.Vector2();
    this.renderer.getDrawingBufferSize(drawingSize);

    return {
      fps: Number(this.measuredFps.toFixed(1)),
      frameTimeMs: Number(this.measuredFrameTimeMs.toFixed(2)),
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      gpuTextureCount: this.renderer.info.memory.textures,
      gpuGeometryCount: this.renderer.info.memory.geometries,
      sceneTextureCount: this.sceneTextureCount,
      assetLoadMs: this.assetLoadMs,
      controllerCount: this.controllerCount,
      resolutionWidth: Math.round(drawingSize.x),
      resolutionHeight: Math.round(drawingSize.y),
      pixelRatio: Number(this.renderer.getPixelRatio().toFixed(2)),
    };
  }
}
