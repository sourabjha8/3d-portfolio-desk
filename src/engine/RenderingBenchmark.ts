import type { LoadedWorkspaceRuntime } from './SceneLoader';
import type { PostProcessingManager } from './PostProcessingManager';
import type { PerformanceMonitor } from './PerformanceMonitor';

// These offsets run only during a development benchmark.
const PROPS = [
  ['CTRL_MechanicalKeyboard', 0.065, 10],
  ['CTRL_YellowSportsCar', 0.04, 15],
  ['CTRL_CasedSportsCar', 0.025, 9],
  ['CTRL_VintageRacingCar', 0.035, -12],
  ['CTRL_GokuCollectible', 0.025, 10],
  ['CTRL_Mouse', 0.055, 16],
] as const;

export const MOTION_SCENARIOS = {
  opening: 'A · Opening camera move',
  objects: 'B · Moving desk objects',
  approach: 'C · Monitor approach and focus',
  lightbar: 'D · Monitor light bar',
  combined: 'E · Camera, objects and light',
} as const;

export type RenderingBenchmarkMode = 'static' | keyof typeof MOTION_SCENARIOS;

export async function measureRendering(
  runtime: LoadedWorkspaceRuntime,
  post: PostProcessingManager,
  monitor: PerformanceMonitor,
  mode: RenderingBenchmarkMode,
  signal: AbortSignal,
) {
  const { cameraManager, objectRegistry, lightingManager } = runtime;
  const path = cameraManager.prepareBenchmarkCamera();
  const origin = path.position.clone();
  const orientation = path.quaternion.clone();
  const forward = path.getWorldDirection(path.position.clone());
  const right = path.position.clone().set(1, 0, 0).applyQuaternion(orientation);
  const moveCamera = mode === 'opening' || mode === 'approach' || mode === 'combined';
  const moveProps = mode === 'objects' || mode === 'combined';
  const changeLight = mode === 'lightbar' || mode === 'combined';
  const saved = (moveProps ? PROPS : []).flatMap(([name]) => {
    const object = objectRegistry.getController(name);
    const transform = objectRegistry.getLocalTransform(name);
    return object && transform ? [{ object, transform }] : [];
  });
  const lightBar = lightingManager.getState();
  const tick = () => new Promise<number>(resolve => requestAnimationFrame(resolve));
  const intervals: number[] = [];
  const gpu: number[] = [];
  let minCalls = Infinity;
  let maxCalls = 0;
  let elapsed = 0;
  let shadowStart = 0;
  let shadowUpdates = 0;
  let maxShadowDraws = 0;
  let minFocus = Infinity;
  let maxFocus = 0;
  let lightActive = lightBar.monitorLightBarOn;

  const applyMotion = (amount: number) => {
    if (moveCamera) {
      path.position.copy(origin);
      if (mode === 'opening') {
        path.position.addScaledVector(right, (amount - 1) * 0.16);
        path.position.y += (amount - 1) * 0.10;
      } else {
        path.position.addScaledVector(forward, amount * 0.16);
        if (mode === 'combined') path.position.addScaledVector(right, amount * 0.10);
      }
      path.updateMatrixWorld(true);
    }
    if (moveProps) {
      for (const [name, lift, rotation] of PROPS) {
        objectRegistry.applyTestOffset(name, lift * amount, rotation * amount);
      }
    }
    if (mode === 'combined') {
      lightingManager.setMonitorLightBar(true, lightBar.monitorLightBarIntensity * (0.25 + 0.75 * amount));
    } else if (mode === 'lightbar' && lightActive !== (amount >= 0.5)) {
      lightActive = amount >= 0.5;
      lightingManager.setMonitorLightBar(lightActive);
    }
  };

  try {
    if (moveCamera) cameraManager.setDiagnosticCamera(path);
    const warmup = performance.now();
    let warmFrames = 0;
    while (!signal.aborted && !document.hidden && (warmFrames < 12 || performance.now() - warmup < 1_500)) {
      // Draw both light states and exercise moving casters before counting sustained cadence.
      if (mode !== 'static') applyMotion(0.5 + 0.5 * Math.cos((performance.now() - warmup) / 260));
      await tick();
      warmFrames++;
    }
    const start = performance.now();
    let previous = await tick();
    let lastGpuSequence = monitor.getLatestGpuFrame()?.sequence ?? 0;
    shadowStart = monitor.getMetrics().shadowUpdates;
    while (!signal.aborted && !document.hidden) {
      const amount = 0.5 - 0.5 * Math.cos((previous - start) / 700);
      if (mode !== 'static') applyMotion(amount);
      const now = await tick();
      const delta = now - previous;
      if (delta > 0) {
        intervals.push(delta);
        elapsed += delta;
      }
      const metrics = monitor.getMetrics();
      const gpuFrame = monitor.getLatestGpuFrame();
      if (gpuFrame && lastGpuSequence !== gpuFrame.sequence) {
        lastGpuSequence = gpuFrame.sequence;
        gpu.push(gpuFrame.ms);
      }
      const focus = post.focusController.getSnapshot().opticalAxisFocusDepthM;
      minFocus = Math.min(minFocus, focus);
      maxFocus = Math.max(maxFocus, focus);
      shadowUpdates = metrics.shadowUpdates - shadowStart;
      maxShadowDraws = Math.max(maxShadowDraws, metrics.shadowDraws);
      minCalls = Math.min(minCalls, metrics.drawCalls);
      maxCalls = Math.max(maxCalls, metrics.drawCalls);
      if ((elapsed >= 4_000 && intervals.length >= 20) || now - start > 25_000) break;
      previous = now;
    }
  } finally {
    if (moveCamera) {
      cameraManager.setDiagnosticCamera(null);
      post.focusController.snapToCurrentTarget(cameraManager.getActiveCamera());
    }
    if (changeLight) lightingManager.setMonitorLightBar(lightBar.monitorLightBarOn, lightBar.monitorLightBarIntensity);
    for (const { object, transform } of saved) {
      object.position.copy(transform.position);
      object.quaternion.copy(transform.quaternion);
      object.scale.copy(transform.scale);
      object.updateMatrixWorld(true);
    }
  }

  if (signal.aborted || document.hidden || !intervals.length) return null;
  const percentile = (values: number[], quantile: number) =>
    values.sort((a, b) => a - b)[Math.ceil(values.length * quantile) - 1] ?? null;
  return {
    mode,
    fps: intervals.length * 1000 / elapsed,
    medianMs: percentile(intervals, 0.5),
    p95Ms: percentile(intervals, 0.95),
    gpuMs: percentile(gpu, 0.5),
    gpuSamples: gpu.length,
    shadowUpdates,
    maxShadowDraws,
    focusRangeM: [minFocus, maxFocus],
    drawCalls: [minCalls, maxCalls],
    frames: intervals.length,
  };
}

export type RenderingBenchmarkResult = Awaited<ReturnType<typeof measureRendering>>;
