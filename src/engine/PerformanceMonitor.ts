import * as THREE from 'three';
import type { AssetLoadTimings } from './AssetLoader';

interface DisjointTimerQueryExt {
  TIME_ELAPSED_EXT: number;
  GPU_DISJOINT_EXT: number;
}

const GPU_STAGES = ['Scene', 'Shadows', 'Depth', 'AO', 'Contact', 'AO composite', 'DOF', 'Output'] as const;
const CPU_STAGES = ['Scene updates', 'Shadow validation', 'Depth validation', 'Target switches', 'GPU timer polling'] as const;
const STAGES = [...GPU_STAGES, ...CPU_STAGES];
const FRAME_HISTORY_LENGTH = 120;
export type RenderingStage = typeof STAGES[number];
type TimerLabel = typeof GPU_STAGES[number] | 'Frame';
interface GpuQuery { query: WebGLQuery; label: TimerLabel }

export interface MeasuredPerformanceMetrics {
  /** Measured over rolling frame window */
  fps: number;
  /** Smoothed JS frame-to-frame delta in ms (measured) */
  frameTimeMs: number;
  /** Rolling median GPU render time via EXT_disjoint_timer_query_webgl2 (null if unsupported) */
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
  submissionMs: number;
  targetSwitches: number;
  shadowDraws: number;
  shadowUpdates: number;
}

export class PerformanceMonitor {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly assetLoadMs: AssetLoadTimings;
  private readonly controllerCount: number;
  private readonly sceneTextureCount: number;

  private readonly gl2: WebGL2RenderingContext | null;
  private readonly timerExt: DisjointTimerQueryExt | null;
  private readonly pendingQueries: GpuQuery[] = [];
  private activeQuery: GpuQuery | null = null;
  private readonly gpuSamples = new Map<TimerLabel, number[]>();
  private selectedTimer: TimerLabel = 'Frame';
  private profileStages = false;
  private enableGpu: boolean;
  private profileFrame = 0;
  private readonly stageStarts = new Map<RenderingStage, number>();
  private readonly stageTimeStarts = new Map<RenderingStage, number>();
  private readonly stageCpu = new Map<RenderingStage, number>();
  private readonly stageCalls = new Map<RenderingStage, number>();
  private readonly drawingSize = new THREE.Vector2();
  private restoreShadowProfiler: (() => void) | null = null;
  private restoreTargetProfiler: (() => void) | null = null;
  private submissionStart = 0;
  private submissionMs = 0;
  private targetSwitches = 0;
  private shadowDraws = 0;
  private shadowUpdates = 0;
  private latestGpuFrame: { sequence: number; ms: number } | null = null;
  private gpuFrameSequence = 0;
  private readonly frameHistory = new Float64Array(FRAME_HISTORY_LENGTH);
  private historyCursor = 0;
  private historyLength = 0;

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
    enableGpu = true,
  ) {
    this.renderer = renderer;
    this.assetLoadMs = assetLoadMs;
    this.controllerCount = controllerCount;
    this.sceneTextureCount = sceneTextureCount;
    this.enableGpu = enableGpu;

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
    if (enableGpu) this.observeShadowUpdates();
  }

  public beginGpuFrame(): void {
    this.submissionStart = performance.now();
    this.stageCalls.clear();
    this.stageCpu.clear();
    this.targetSwitches = 0;
    this.shadowDraws = 0;
    this.beginStage('GPU timer polling');
    this.pollGpuQueries();
    this.endStage('GPU timer polling');
    if (this.profileStages) this.stageCalls.set('Shadows', 0);
    this.selectedTimer = this.profileStages && ++this.profileFrame % 2 === 0
      ? GPU_STAGES[(this.profileFrame / 2 - 1) % GPU_STAGES.length] : 'Frame';
    if (this.selectedTimer === 'Frame') this.startQuery('Frame');
  }

  public endGpuFrame(): void {
    this.finishQuery('Frame');
    this.submissionMs = performance.now() - this.submissionStart;
  }

  public setGpuTiming(enabled: boolean): void {
    this.enableGpu = enabled;
    this.discardPendingGpuQueries();
    this.gpuSamples.clear();
    this.latestGpuFrame = null;
  }

  public setStageProfiling(enabled: boolean): void {
    this.profileStages = enabled;
    if (!enabled) {
      this.restoreTargetProfiler?.();
      this.restoreTargetProfiler = null;
      this.stageCalls.clear();
      return;
    }
    if (this.restoreTargetProfiler) return;
    this.observeShadowUpdates();
    const setTarget = this.renderer.setRenderTarget;
    this.renderer.setRenderTarget = (...args) => {
      this.targetSwitches++;
      this.beginStage('Target switches');
      try {
        setTarget.apply(this.renderer, args);
      } finally {
        this.endStage('Target switches');
      }
    };
    this.restoreTargetProfiler = () => { this.renderer.setRenderTarget = setTarget; };
  }

  private observeShadowUpdates(): void {
    if (this.restoreShadowProfiler) return;
    const shadowMap = this.renderer.shadowMap;
    const original = shadowMap.render;
    shadowMap.render = (...args) => {
      if (!shadowMap.enabled || (!shadowMap.autoUpdate && !shadowMap.needsUpdate) || args[0].length === 0) {
        original.apply(shadowMap, args);
        return;
      }
      const before = this.renderer.info.render.calls;
      this.beginStage('Shadows');
      try {
        original.apply(shadowMap, args);
      } finally {
        this.endStage('Shadows');
        const draws = this.renderer.info.render.calls - before;
        this.shadowDraws += draws;
        if (draws > 0) this.shadowUpdates++;
      }
    };
    this.restoreShadowProfiler = () => { shadowMap.render = original; };
  }

  public beginStage(stage: RenderingStage): void {
    if (!this.profileStages) return;
    this.stageStarts.set(stage, this.renderer.info.render.calls);
    this.stageTimeStarts.set(stage, performance.now());
    if (stage === this.selectedTimer) this.startQuery(stage);
  }

  public endStage(stage: RenderingStage): void {
    if (!this.profileStages) return;
    if (stage === this.selectedTimer) this.finishQuery(stage);
    const start = this.stageTimeStarts.get(stage);
    if (start !== undefined) this.stageCpu.set(stage, (this.stageCpu.get(stage) ?? 0) + performance.now() - start);
    const calls = this.renderer.info.render.calls - (this.stageStarts.get(stage) ?? 0);
    this.stageCalls.set(stage, (this.stageCalls.get(stage) ?? 0) + calls);
  }

  public getStageMetrics(): { stage: RenderingStage; drawCalls: number; gpuMs: number | null; cpuMs: number }[] {
    return STAGES.filter(stage => this.stageCalls.has(stage)).map(stage => {
      const drawCalls = this.stageCalls.get(stage) ?? 0;
      const gpuStage = GPU_STAGES.find(item => item === stage);
      return { stage, drawCalls, gpuMs: drawCalls > 0 && gpuStage ? this.getGpuTime(gpuStage) : null,
        cpuMs: Number((this.stageCpu.get(stage) ?? 0).toFixed(2)) };
    });
  }

  private startQuery(label: TimerLabel): void {
    if (!this.enableGpu || !this.gl2 || !this.timerExt) return;
    if (this.pendingQueries.length >= 6 || this.activeQuery) return;
    const query = this.gl2.createQuery();
    if (!query) return;
    this.activeQuery = { query, label };
    this.gl2.beginQuery(this.timerExt.TIME_ELAPSED_EXT, query);
  }

  private finishQuery(label: TimerLabel): void {
    if (!this.gl2 || !this.timerExt || this.activeQuery?.label !== label) return;
    this.gl2.endQuery(this.timerExt.TIME_ELAPSED_EXT);
    this.pendingQueries.push(this.activeQuery);
    this.activeQuery = null;
  }

  private pollGpuQueries(): void {
    if (!this.gl2 || !this.timerExt || this.pendingQueries.length === 0) return;
    if (this.gl2.getParameter(this.timerExt.GPU_DISJOINT_EXT)) {
      // The entire pending batch may cross the disjoint event, including results not ready yet.
      this.discardPendingGpuQueries();
      this.latestGpuFrame = null;
      this.gpuSamples.clear();
      return;
    }

    while (this.pendingQueries.length > 0) {
      const { query, label } = this.pendingQueries[0];
      const available = Boolean(
        this.gl2.getQueryParameter(query, this.gl2.QUERY_RESULT_AVAILABLE),
      );
      if (!available) break;

      this.pendingQueries.shift();
      if (this.enableGpu) {
        const ns = Number(this.gl2.getQueryParameter(query, this.gl2.QUERY_RESULT));
        const ms = ns / 1_000_000;
        if (ms > 0 && Number.isFinite(ms)) {
          const samples = this.gpuSamples.get(label) ?? [];
          samples.push(ms);
          if (samples.length > 30) samples.shift();
          this.gpuSamples.set(label, samples);
          if (label === 'Frame') this.latestGpuFrame = { sequence: ++this.gpuFrameSequence, ms };
        }
      }
      this.gl2.deleteQuery(query);
    }
  }

  private getGpuTime(label: TimerLabel): number | null {
    const samples = this.gpuSamples.get(label);
    if (!samples?.length) return null;
    const sorted = [...samples].sort((a, b) => a - b);
    return Number(sorted[Math.floor(sorted.length / 2)].toFixed(2));
  }

  public dispose(): void {
    this.setStageProfiling(false);
    this.restoreShadowProfiler?.();
    this.restoreShadowProfiler = null;
    this.discardPendingGpuQueries();
  }

  private discardPendingGpuQueries(): void {
    for (const { query } of this.pendingQueries) this.gl2?.deleteQuery(query);
    this.pendingQueries.length = 0;
  }

  public getLatestGpuFrame(): Readonly<{ sequence: number; ms: number }> | null {
    return this.latestGpuFrame;
  }

  public getFrameTiming() {
    const history = Array.from({ length: this.historyLength }, (_, i) =>
      this.frameHistory[(this.historyCursor - this.historyLength + i + FRAME_HISTORY_LENGTH) % FRAME_HISTORY_LENGTH]);
    const sorted = [...history].sort((a, b) => a - b);
    return {
      history,
      medianMs: sorted[Math.ceil(sorted.length * 0.5) - 1] ?? null,
      p95Ms: sorted[Math.ceil(sorted.length * 0.95) - 1] ?? null,
    };
  }

  public resetFrameCadence(): void {
    this.lastTimestamp = 0;
    this.accumTimeMs = 0;
    this.accumFrames = 0;
    this.measuredFps = 0;
    this.measuredFrameTimeMs = 0;
    this.historyCursor = 0;
    this.historyLength = 0;
  }

  public recordFrame(nowMs: number): void {
    if (this.lastTimestamp === 0) {
      this.lastTimestamp = nowMs;
      return;
    }

    const delta = nowMs - this.lastTimestamp;
    this.lastTimestamp = nowMs;

    if (delta > 0 && Number.isFinite(delta)) {
      this.frameHistory[this.historyCursor] = delta;
      this.historyCursor = (this.historyCursor + 1) % FRAME_HISTORY_LENGTH;
      this.historyLength = Math.min(this.historyLength + 1, FRAME_HISTORY_LENGTH);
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
    this.renderer.getDrawingBufferSize(this.drawingSize);

    return {
      fps: Number(this.measuredFps.toFixed(1)),
      frameTimeMs: Number(this.measuredFrameTimeMs.toFixed(2)),
      gpuFrameTimeMs: this.getGpuTime('Frame'),
      gpuTimerSupported: Boolean(this.timerExt),
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      gpuTextureCount: this.renderer.info.memory.textures,
      gpuGeometryCount: this.renderer.info.memory.geometries,
      sceneTextureCount: this.sceneTextureCount,
      assetLoadMs: this.assetLoadMs,
      controllerCount: this.controllerCount,
      resolutionWidth: Math.round(this.drawingSize.x),
      resolutionHeight: Math.round(this.drawingSize.y),
      pixelRatio: Number(this.renderer.getPixelRatio().toFixed(2)),
      submissionMs: Number(this.submissionMs.toFixed(2)),
      targetSwitches: this.targetSwitches,
      shadowDraws: this.shadowDraws,
      shadowUpdates: this.shadowUpdates,
    };
  }
}
