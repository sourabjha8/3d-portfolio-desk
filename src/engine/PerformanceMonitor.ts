import * as THREE from 'three';
import type { AssetLoadTimings } from './AssetLoader';

interface DisjointTimerQueryExt {
  TIME_ELAPSED_EXT: number;
  GPU_DISJOINT_EXT: number;
}

export interface MeasuredPerformanceMetrics {
  /** Measured over rolling frame window */
  fps: number;
  /** Smoothed JS frame-to-frame delta in ms (measured) */
  frameTimeMs: number;
  /** Measured GPU render time via EXT_disjoint_timer_query_webgl2 (null if unsupported) */
  gpuFrameTimeMs: number | null;
  gpuTimerSupported: boolean;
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

  private readonly gl2: WebGL2RenderingContext | null;
  private readonly timerExt: DisjointTimerQueryExt | null;
  private readonly pendingQueries: WebGLQuery[] = [];
  private activeQuery: WebGLQuery | null = null;
  private gpuTimeSamplesMs: number[] = [];
  private measuredGpuFrameTimeMs: number | null = null;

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

    const ctx = renderer.getContext();
    if (typeof WebGL2RenderingContext !== 'undefined' && ctx instanceof WebGL2RenderingContext) {
      this.gl2 = ctx;
      this.timerExt = ctx.getExtension(
        'EXT_disjoint_timer_query_webgl2',
      ) as DisjointTimerQueryExt | null;
    } else {
      this.gl2 = null;
      this.timerExt = null;
    }
  }

  public beginGpuFrame(): void {
    if (!this.gl2 || !this.timerExt) return;
    this.pollGpuQueries();
    if (this.pendingQueries.length >= 6 || this.activeQuery) return;
    const query = this.gl2.createQuery();
    if (!query) return;
    this.activeQuery = query;
    this.gl2.beginQuery(this.timerExt.TIME_ELAPSED_EXT, query);
  }

  public endGpuFrame(): void {
    if (!this.gl2 || !this.timerExt || !this.activeQuery) return;
    this.gl2.endQuery(this.timerExt.TIME_ELAPSED_EXT);
    this.pendingQueries.push(this.activeQuery);
    this.activeQuery = null;
  }

  private pollGpuQueries(): void {
    if (!this.gl2 || !this.timerExt || this.pendingQueries.length === 0) return;
    const disjoint = Boolean(this.gl2.getParameter(this.timerExt.GPU_DISJOINT_EXT));

    while (this.pendingQueries.length > 0) {
      const oldest = this.pendingQueries[0];
      const available = Boolean(
        this.gl2.getQueryParameter(oldest, this.gl2.QUERY_RESULT_AVAILABLE),
      );
      if (!available) break;

      this.pendingQueries.shift();
      if (!disjoint) {
        const ns = Number(this.gl2.getQueryParameter(oldest, this.gl2.QUERY_RESULT));
        const ms = ns / 1_000_000;
        if (ms > 0 && ms < 250) {
          this.gpuTimeSamplesMs.push(ms);
          if (this.gpuTimeSamplesMs.length > 30) {
            this.gpuTimeSamplesMs.shift();
          }
          const avg =
            this.gpuTimeSamplesMs.reduce((a, b) => a + b, 0) / this.gpuTimeSamplesMs.length;
          this.measuredGpuFrameTimeMs = Number(avg.toFixed(2));
        }
      }
      this.gl2.deleteQuery(oldest);
    }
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
      gpuFrameTimeMs: this.measuredGpuFrameTimeMs,
      gpuTimerSupported: Boolean(this.timerExt),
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
