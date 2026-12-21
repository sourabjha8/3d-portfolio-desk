/** Fill the area outside the fitted film without moving its registered overlays. */
export function mountFilmEdges(video: HTMLVideoElement, signal: AbortSignal) {
  const host = video.parentElement!;
  const edges = document.createElement('canvas');
  edges.className = 'film-edges';
  edges.setAttribute('aria-hidden', 'true');
  const ctx = edges.getContext('2d', { alpha: false });
  if (!ctx) return;
  video.before(edges);

  function paint() {
    if (!ctx || video.readyState < 2 || !host.hasAttribute('data-workbench-focus')) return;
    const w = edges.width, h = edges.height;
    const sw = video.videoWidth, sh = video.videoHeight;
    const gap = (h - w * sh / sw) / 2;
    if (gap > 0 && gap < h * .21) {
      // Reflect a narrow strip at each seam for near-landscape screens.
      const strip = Math.max(1, Math.min(sh * .055, gap * sw / w));
      const band = Math.ceil(gap) + 2;
      ctx.setTransform(1, 0, 0, -1, 0, h);
      ctx.drawImage(video, 0, 0, sw, strip, 0, h - band, w, band);
      ctx.drawImage(video, 0, sh - strip, sw, strip, 0, 0, w, band);
    } else {
      // A soft, full-bleed crop behind the uncropped film on tall displays.
      const scale = Math.max(w / sw, h / sh);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(video, (w - sw * scale) / 2, (h - sh * scale) / 2, sw * scale, sh * scale);
    }
  }
  const observer = new ResizeObserver(([{ contentRect: { width, height } }]) => {
    if (!width || !height) return;
    const scale = 480 / Math.max(width, height);
    edges.width = Math.round(width * scale);
    edges.height = Math.round(height * scale);
    paint();
  });
  observer.observe(host);
  video.addEventListener('seeked', paint, { signal });
  signal.addEventListener('abort', () => {
    observer.disconnect();
    edges.remove();
  }, { once: true });
}

