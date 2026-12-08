import type { LoadedWorkspaceRuntime } from './SceneLoader';
import type { PostProcessingManager } from './PostProcessingManager';
import type { PerformanceMonitor } from './PerformanceMonitor';

// These offsets run only during a development benchmark.
const PROPS = [
  ['CTRL_MechanicalKeyboard', 0.065, 10],
  ['CTRL_YellowSportsCar', 0.04, 15],
  ['CTRL_GokuCollectible', 0.025, 10],
  ['CTRL_Mouse', 0.055, 16],
] as const;

export async function measureRendering(
  runtime: LoadedWorkspaceRuntime,
  post: PostProcessingManager,
  monitor: PerformanceMonitor,
  moving: boolean,
  signal: AbortSignal,
) {
  const { cameraManager, objectRegistry, lightingManager } = runtime;
  const path = cameraManager.prepareBenchmarkCamera();
  const origin = path.position.clone();
  const orientation = path.quaternion.clone();
  const forward = path.getWorldDirection(path.position.clone());
  const right = path.position.clone().set(1, 0, 0).applyQuaternion(orientation);
  const saved = PROPS.flatMap(([name]) => {
    const object = objectRegistry.getController(name);
    const transform = objectRegistry.getLocalTransform(name);
    return object && transform ? [{ object, transform }] : [];
  });
  const lightBarOn = lightingManager.getState().monitorLightBarOn;
  const tick = () => new Promise<number>(resolve => requestAnimationFrame(resolve));
  const intervals: number[] = [];
  const gpu: number[] = [];
  let minCalls = Infinity;
  let maxCalls = 0;
  let elapsed = 0;

  try {
    if (moving) {
      cameraManager.setDiagnosticCamera(path);
      lightingManager.setMonitorLightBar(true);
    }
    const warmup = performance.now();
    let warmFrames = 0;
    while (!signal.aborted && !document.hidden && (warmFrames < 12 || performance.now() - warmup < 1_500)) {
      await tick();
      warmFrames++;
    }
    const start = performance.now();
    let previous = await tick();
    while (!signal.aborted && !document.hidden) {
      if (moving) {
        const phase = (previous - start) / 900;
        const amount = 0.5 - 0.5 * Math.cos(phase);
        path.position.copy(origin).addScaledVector(right, amount * 0.10).addScaledVector(forward, amount * 0.13);
        path.updateMatrixWorld(true);
        for (const [name, lift, rotation] of PROPS) {
          objectRegistry.applyTestOffset(name, lift * amount, rotation * amount);
        }
      }
      const now = await tick();
      const delta = now - previous;
      if (delta > 0) {
        intervals.push(delta);
        elapsed += delta;
      }
      const metrics = monitor.getMetrics();
      if (metrics.gpuFrameTimeMs !== null) gpu.push(metrics.gpuFrameTimeMs);
      minCalls = Math.min(minCalls, metrics.drawCalls);
      maxCalls = Math.max(maxCalls, metrics.drawCalls);
      if ((elapsed >= 4_000 && intervals.length >= 20) || now - start > 25_000) break;
      previous = now;
    }
  } finally {
    if (moving) {
      cameraManager.setDiagnosticCamera(null);
      lightingManager.setMonitorLightBar(lightBarOn);
      for (const { object, transform } of saved) {
        object.position.copy(transform.position);
        object.quaternion.copy(transform.quaternion);
        object.scale.copy(transform.scale);
        object.updateMatrixWorld(true);
      }
      post.focusController.snapToCurrentTarget(cameraManager.getActiveCamera());
    }
  }

  if (signal.aborted || document.hidden || !intervals.length) return null;
  const percentile = (values: number[], quantile: number) =>
    values.sort((a, b) => a - b)[Math.ceil(values.length * quantile) - 1] ?? null;
  return {
    fps: intervals.length * 1000 / elapsed,
    medianMs: percentile(intervals, 0.5),
    p95Ms: percentile(intervals, 0.95),
    gpuMs: percentile(gpu, 0.5),
    drawCalls: [minCalls, maxCalls],
    frames: intervals.length,
  };
}

export type RenderingBenchmarkResult = Awaited<ReturnType<typeof measureRendering>>;
