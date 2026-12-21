import { FrameCache } from '../../experiments/rnd01/frame-cache.mjs';
import type { WorkspacePreloader } from './preloader';

export type WorkspaceMotion =
  | { kind: 'video'; src: string; type: string; frames?: { count: number; rate: number };
      preloader?: WorkspacePreloader;
      onMount?: (video: HTMLVideoElement, signal: AbortSignal) => void | Promise<void> }
  | { kind: 'sequence'; directory: string; width: number; height: number; count: number };

export interface WorkspaceMediaVariant {
  media: string;
  motion: WorkspaceMotion;
}

interface Playback {
  seek(progress: number): void;
  close(): void;
}

function addLayer<T extends HTMLVideoElement | HTMLCanvasElement>(visual: HTMLElement, layer: T): T {
  layer.className = 'workspace-media hidden';
  layer.setAttribute('aria-hidden', 'true');
  visual.append(layer);
  return layer;
}

function mountVideo(visual: HTMLElement, source: Extract<WorkspaceMotion, { kind: 'video' }>): Playback | undefined {
  const video = document.createElement('video');
  if (!video.canPlayType(source.type)) {
    source.preloader?.finish();
    return;
  }
  const events = new AbortController();
  const options = { signal: events.signal };
  video.muted = true;
  video.playsInline = true;
  video.preload = source.frames ? 'auto' : 'metadata';
  addLayer(visual, video);
  const overlays = Promise.resolve().then(() => {
    if (!events.signal.aborted) return source.onMount?.(video, events.signal);
  }).catch(error => console.warn('Workspace overlays unavailable', error));
  let progress = 0;
  let bufferRetry = 0;
  let bufferedEnd = 0;
  let localMovie: string | undefined;

  // A nearby forward seek outside the buffer can cancel an almost-complete
  // range request. Follow the download briefly, but let navigation jumps and
  // stalled downloads seek directly.
  function bufferedTarget(target: number, rate: number) {
    const ranges = video.buffered;
    for (let i = 0; i < ranges.length; i++) {
      if (target >= ranges.start(i) && target < ranges.end(i)) return target;
    }
    for (let i = 0; i < ranges.length; i++) {
      const end = ranges.end(i);
      if (video.currentTime < ranges.start(i) || video.currentTime > end) continue;
      if (target <= end || target - end > 2) break;
      if (!bufferRetry || end > bufferedEnd) {
        bufferedEnd = end;
        clearTimeout(bufferRetry);
        bufferRetry = window.setTimeout(() => {
          bufferRetry = 0;
          sync(true);
        }, 450);
      }
      const lastFrame = Math.floor(end * rate) - 1;
      return Math.max(video.currentTime, (lastFrame + .5) / rate);
    }
    return target;
  }

  function sync(force = false) {
    if (!Number.isFinite(video.duration) || video.duration <= 0 || video.seeking) return;
    const { frames } = source;
    // Seek each distinct rendered frame once, including when Lenis produces subpixel updates.
    const frame = frames && progress > 0 ? Math.max(1, Math.round(progress * (frames.count - 1))) : 0;
    const time = frames ? (frame + .5) / frames.rate : progress * video.duration;
    const target = Math.min(time, Math.max(0, video.duration - .001));
    if (progress > 0 && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      video.classList.remove('hidden');
    }
    const next = frames && !localMovie && !force && target > video.currentTime
      ? bufferedTarget(target, frames.rate) : target;
    if (next === target && bufferRetry) {
      clearTimeout(bufferRetry);
      bufferRetry = 0;
    }
    if (Math.abs(video.currentTime - next) > .001) video.currentTime = next;
  }

  function close() {
    events.abort();
    clearTimeout(bufferRetry);
    video.removeAttribute('src');
    video.load();
    video.remove();
    if (localMovie) URL.revokeObjectURL(localMovie);
    source.preloader?.finish();
  }

  // Let every overlay consume the completed frame before starting the next seek.
  // Only the latest scroll target survives while the decoder is busy.
  video.addEventListener('loadeddata', () => {
    sync();
    void overlays.then(() => {
      if (!events.signal.aborted) source.preloader?.finish();
    });
  }, options);
  video.addEventListener('progress', () => {
    if (bufferRetry) sync();
  }, options);
  video.addEventListener('seeked', () => {
    requestAnimationFrame(() => {
      if (!events.signal.aborted) sync();
    });
  }, options);
  video.addEventListener('error', close, { ...options, once: true });
  if (source.preloader) {
    void source.preloader.movie.then(blob => {
      if (events.signal.aborted) return;
      if (blob) localMovie = URL.createObjectURL(blob);
      video.src = localMovie ?? source.src;
    });
  } else {
    video.src = source.src;
  }
  return {
    seek(next) {
      if (events.signal.aborted || next === progress) return;
      progress = next;
      if (progress === 0) video.classList.add('hidden');
      // GSAP already runs on the display clock.
      sync();
    },
    close,
  };
}

function mountSequence(visual: HTMLElement, source: Extract<WorkspaceMotion, { kind: 'sequence' }>): Playback | undefined {
  const canvas = document.createElement('canvas');
  const drawingContext = canvas.getContext('2d', { alpha: false });
  if (!drawingContext || typeof createImageBitmap !== 'function') return;
  const context = drawingContext;
  const { directory, width, height, count } = source;
  canvas.width = width;
  canvas.height = height;
  addLayer(visual, canvas);
  let target = -1;
  let displayed = -1;
  let closed = false;

  function display(index: number) {
    if (index !== target || index === displayed) return;
    const bitmap = cache.get(index);
    if (!bitmap || bitmap.width !== width || bitmap.height !== height) return;
    context.drawImage(bitmap, 0, 0);
    displayed = index;
    canvas.classList.remove('hidden');
  }

  const cache = new FrameCache({
    directory, width, height, count, openEnd: 0,
    budget: (matchMedia('(max-width: 680px)').matches ? 34 : 96) * 1024 ** 2,
    onFrame: display,
    onError(index, failures) {
      if (failures >= 4 || (index === target && displayed < 0)) close();
    },
  });

  function close() {
    if (closed) return;
    closed = true;
    cache.close();
    canvas.remove();
  }

  return {
    seek(progress) {
      const index = Math.round(progress * (count - 1));
      if (closed || target === index) return;
      const direction = index >= target ? 1 : -1;
      target = index;
      cache.plan(index, direction, displayed);
      display(index);
    },
    close,
  };
}

/**
 * The picture is the eager, accessible baseline. Optional motion sits over it
 * when an authored source matches. The hero owns the mask and the scroll clock.
 */
export function mountWorkspaceMedia(
  visual: HTMLElement,
  hero: HTMLElement,
  variants: readonly WorkspaceMediaVariant[] = [],
  preloader?: WorkspacePreloader,
): Pick<Playback, 'seek'> {
  const poster = visual.querySelector<HTMLImageElement>('#workspace-poster img');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  const queries = variants.map(({ media, motion }) => ({ query: matchMedia(media), motion }));
  let progress = 0;
  let posterSettled = false;
  let motion: WorkspaceMotion | undefined;
  let playback: Playback | undefined;

  function pickSource() {
    const selected = !reduced.matches && !connection?.saveData && posterSettled
      ? queries.find(({ query }) => query.matches)?.motion
      : undefined;
    if (posterSettled && !selected) preloader?.finish();
    if (selected === motion) return;
    playback?.close();
    motion = selected;
    playback = selected?.kind === 'video' ? mountVideo(visual, selected)
      : selected ? mountSequence(visual, selected) : undefined;
    playback?.seek(progress);
  }

  // Zoom and monitor changes can update DPR without changing the hero’s box.
  function setPixelSize() {
    const dpr = window.devicePixelRatio || 1;
    visual.style.setProperty('--device-pixel', `${1 / dpr}px`);
    matchMedia(`(resolution: ${dpr}dppx)`).addEventListener('change', setPixelSize, { once: true });
  }
  setPixelSize();
  reduced.addEventListener('change', pickSource);
  for (const { query } of queries) query.addEventListener('change', pickSource);

  async function settlePoster() {
    try {
      await poster?.decode();
    } catch {
      // Keep the title available when the image fails to decode.
    }
    posterSettled = true;
    pickSource();
    await preloader?.released;
    if (hero.dataset.intro === 'pending') hero.dataset.intro = poster?.naturalWidth ? 'ready' : 'complete';
  }
  void settlePoster();

  return {
    seek(next) {
      progress = Math.min(1, Math.max(0, next));
      playback?.seek(progress);
    },
  };
}
