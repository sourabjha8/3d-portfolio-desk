import { FrameCache } from './frame-cache.mjs';

const select = selector => document.querySelector(selector);
const stage = select('.stage');
const section = select('.sequence');
const canvas = select('#scene');
const video = select('#plate');
const poster = select('#poster');
const context = canvas.getContext('2d', { alpha: false });
const replay = select('#replay');
const track = select('#track-fill');
const controls = matchMedia('(max-width: 680px) and (orientation: portrait)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const params = new URLSearchParams(location.search);
const inspect = params.has('inspect');
const watch = params.get('media') === 'video';
const still = params.get('motion') === 'off';
const pinFirstFrame = inspect && params.has('first') && !watch;
const measure = { requests: [], draws: [], animationReady: null, posterPaint: null };
const clamp = value => Math.min(1, Math.max(0, value));

if (inspect) document.documentElement.dataset.inspect = '';

if (inspect && PerformanceObserver.supportedEntryTypes.includes('element')) {
  new PerformanceObserver(list => {
    for (const entry of list.getEntries()) {
      if (entry.identifier === 'workspace-poster') measure.posterPaint = entry.startTime;
    }
  }).observe({ type: 'element', buffered: true });
}

let catalog;
let active;
let restart = 0;

function markReady() {
  measure.animationReady ??= performance.now();
}

function pushEvent(list, index) {
  if (!inspect) return;
  list.push([performance.now(), index]);
  if (list.length > 1800) list.shift();
}

function useStatic() {
  document.documentElement.classList.add('is-static');
  stage.classList.remove('is-scrubbing');
  select('#scroll-copy').textContent = 'Explore the work below.';
  canvas.hidden = video.hidden = replay.hidden = true;
}

function mount(media, signal) {
  const { fps, openEnd, count, size, directory, movie } = media;
  const useVideo = watch && movie && video.canPlayType('video/mp4') !== '';
  const [width, height] = size;
  let cache;
  let intro = true;
  let nextOpeningFrameAt;
  let desired = -1;
  let displayed = -1;
  let direction = 1;
  let jump = false;
  let scheduled = 0;
  let dirty = true;
  let extent = 0;
  let top = 0;
  let videoCallback = 0;
  let startupDeadline;

  function schedule() {
    if (!scheduled && !signal.aborted) scheduled = requestAnimationFrame(update);
  }

  function resize() {
    const box = stage.getBoundingClientRect();
    extent = Math.max(0, section.clientHeight - stage.clientHeight);
    top = section.getBoundingClientRect().top + scrollY;
    const dpr = Math.min(devicePixelRatio, width / box.width, height / box.height);
    const targetWidth = Math.max(1, Math.round(box.width * dpr));
    const targetHeight = Math.max(1, Math.round(box.height * dpr));
    if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      dirty = true;
      canvas.hidden = true;
    }
    schedule();
  }

  function display(index, image) {
    if (index === displayed && !dirty) return;
    const scale = Math.max(canvas.width / image.width, canvas.height / image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    if (index !== displayed) pushEvent(measure.draws, index);
    displayed = index;
    canvas.hidden = false;
    dirty = false;
  }

  function requireFrame(index) {
    if (index === desired) return;
    jump = !intro && Math.abs(index - desired) > 3;
    direction = index >= desired ? 1 : -1;
    desired = index;
    pushEvent(measure.requests, index);
    cache?.plan(desired, direction, displayed);
  }

  function drawBestAvailable() {
    const exact = cache.get(desired);
    if (exact) {
      display(desired, exact);
      return;
    }
    if (jump && displayed >= openEnd) {
      const waypoint = cache.between(displayed, desired);
      if (waypoint !== undefined) {
        display(waypoint, cache.get(waypoint));
        return;
      }
    }
    // Only use an intermediate frame if it travels toward the new target.
    for (let delta = 1; delta <= 3; delta++) {
      const index = desired - delta * direction;
      if ((index - displayed) * direction <= 0) break;
      const image = cache.get(index);
      if (image) {
        display(index, image);
        return;
      }
    }
    const previous = dirty && cache.get(displayed);
    if (previous) display(displayed, previous);
  }

  function seek() {
    if (intro || video.readyState < 1 || video.seeking || desired < 0) return;
    const target = Math.min(desired / fps + .001, video.duration - .006);
    if (Math.abs(target - video.currentTime) > .35 / fps) video.currentTime = target;
  }

  function videoFrame(_, metadata) {
    const index = Math.min(count - 1, Math.round(metadata.mediaTime * fps));
    if (index !== displayed) pushEvent(measure.draws, index);
    displayed = index;
    video.hidden = false;
    if (intro) {
      requireFrame(index);
      if (index >= openEnd) {
        video.pause();
        intro = false;
        schedule();
      }
    }
    if (!signal.aborted && 'requestVideoFrameCallback' in video) {
      videoCallback = video.requestVideoFrameCallback(videoFrame);
    }
  }

  function update(now) {
    scheduled = 0;
    const progress = extent ? clamp((scrollY - top) / extent) : 0;
    if (progress > .002 && intro) {
      intro = false;
      video.pause();
    }
    track.style.transform = 'scaleX(' + progress + ')';
    stage.classList.toggle('is-scrubbing', progress > .09);
    if (pinFirstFrame) {
      requireFrame(0);
      drawBestAvailable();
      return;
    }
    if (intro && useVideo) return;
    if (intro) {
      const buffer = Array.from({ length: Math.min(7, cache.slots) }, (_, index) => cache.get(index));
      if (nextOpeningFrameAt === undefined && (buffer.every(Boolean) || (now >= startupDeadline && buffer[0]))) {
        markReady();
        nextOpeningFrameAt = now;
      }
      if (nextOpeningFrameAt === undefined) {
        requireFrame(0);
        drawBestAvailable();
        return;
      }
      if (now >= nextOpeningFrameAt) {
        requireFrame(Math.min(openEnd, displayed + 1));
        const ready = cache.get(desired);
        if (!ready) return;
        display(desired, ready);
        nextOpeningFrameAt = Math.max(now + 750 / fps, nextOpeningFrameAt + 1000 / fps);
        if (displayed === openEnd) intro = false;
      }
      if (intro) schedule();
      return;
    }
    requireFrame(openEnd + Math.round(progress * (count - 1 - openEnd)));
    if (useVideo) seek();
    else drawBestAvailable();
  }

  function repeat() {
    scrollTo(0, top);
    intro = true;
    nextOpeningFrameAt = undefined;
    startupDeadline = performance.now() + 2500;
    displayed = -1;
    if (useVideo) {
      video.currentTime = 0;
      video.play().catch(() => { intro = false; schedule(); });
    }
    schedule();
  }

  if (useVideo) {
    video.src = movie;
    video.preload = 'auto';
    video.addEventListener('loadeddata', () => {
      markReady();
      if (intro) video.play().catch(() => { intro = false; schedule(); });
      else schedule();
    }, { once: true, signal });
    video.addEventListener('play', () => { video.hidden = false; }, { signal });
    video.addEventListener('seeked', seek, { signal });
    video.addEventListener('error', () => {
      active.abort();
      status = () => ({ mode: 'static' });
      useStatic();
    }, { once: true, signal });
    if ('requestVideoFrameCallback' in video) videoCallback = video.requestVideoFrameCallback(videoFrame);
    else video.addEventListener('timeupdate', () => videoFrame(0, { mediaTime: video.currentTime }), { signal });
  } else {
    cache = new FrameCache({
      directory, width, height, count, openEnd, budget: (controls.matches ? 34 : 96) * 1024 ** 2,
      onFrame(index) {
        if (index === desired && !intro) markReady();
        schedule();
      },
      onError(index, count) {
        if (intro || count >= 4) {
          active.abort();
          status = () => ({ mode: 'static' });
          useStatic();
        }
      },
    });
  }

  addEventListener('scroll', schedule, { passive: true, signal });
  addEventListener('resize', resize, { signal });
  replay.addEventListener('click', repeat, { signal });
  replay.hidden = false;
  startupDeadline = performance.now() + 2500;
  const retry = setTimeout(schedule, 2500);
  const startupTimeout = setTimeout(() => {
    if (intro && displayed <= 0 && !measure.animationReady && !pinFirstFrame) {
      active.abort();
      status = () => ({ mode: 'static' });
      useStatic();
    }
  }, 8000);
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(scheduled);
    clearTimeout(retry);
    clearTimeout(startupTimeout);
    cache?.close();
    if (useVideo) {
      video.pause();
      if (videoCallback) video.cancelVideoFrameCallback(videoCallback);
      video.removeAttribute('src');
      video.load();
    }
  }, { once: true });
  resize();
  return () => ({
    mode: useVideo ? 'video' : 'sequence', desired, displayed, intro, fps, openEnd, count,
    cache: cache?.snapshot(), canvas: [canvas.width, canvas.height],
    video: useVideo ? { time: video.currentTime, seeking: video.seeking,
      playback: video.getVideoPlaybackQuality().toJSON?.() ??
        { droppedVideoFrames: video.getVideoPlaybackQuality().droppedVideoFrames,
          totalVideoFrames: video.getVideoPlaybackQuality().totalVideoFrames } } : undefined,
  });
}

let status = () => ({ mode: 'static' });
if (inspect) window.rnd01 = () => ({ ...status(), ...measure, focused: document.hasFocus(), hidden: document.hidden, dpr: devicePixelRatio });

async function boot() {
  const id = ++restart;
  active?.abort();
  if (reduced.matches || still || navigator.connection?.saveData || !context || !window.createImageBitmap) {
    status = () => ({ mode: 'static' });
    useStatic();
    return;
  }
  document.documentElement.classList.remove('is-static');
  canvas.hidden = video.hidden = true;
  select('#scroll-copy').textContent = 'Scroll to explore the studio.';
  active = new AbortController();
  const { signal } = active;
  try {
    if (!catalog) {
      const response = await fetch('./media/manifest.json', { signal });
      if (!response.ok) throw new Error('Sequence metadata unavailable');
      catalog = await response.json();
    }
    if (id !== restart || signal.aborted) return;
    const media = catalog[controls.matches ? 'portrait' : 'desktop'];
    if (media.directory) status = mount(media, signal);
    else {
      status = () => ({ mode: 'static' });
      useStatic();
    }
  } catch {
    if (signal.aborted) return;
    status = () => ({ mode: 'static' });
    useStatic();
  }
}

for (const query of [reduced, controls]) query.addEventListener('change', boot);
addEventListener('pagehide', () => active?.abort());
addEventListener('pageshow', event => { if (event.persisted) void boot(); });
void boot();
