const width = 1280;
const height = 720;
const svgNamespace = 'http://www.w3.org/2000/svg';

/** Cut foreground objects out of the live screen in the film's coordinates. */
export function mountMonitorOcclusion(surface: HTMLElement, signal: AbortSignal, frameCount: number) {
  const svg = document.createElementNS(svgNamespace, 'svg');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.position = 'absolute';
  const clip = document.createElementNS(svgNamespace, 'clipPath');
  clip.id = 'monitor-foreground-clip';
  clip.setAttribute('clipPathUnits', 'objectBoundingBox');
  const path = document.createElementNS(svgNamespace, 'path');
  path.setAttribute('clip-rule', 'evenodd');
  path.setAttribute('transform', `scale(${1 / width} ${1 / height})`);
  clip.append(path);
  svg.append(clip);
  surface.append(svg);
  let samples: Uint16Array | undefined;
  const offsets: number[] = [];
  let presented = 0;
  let last = -1;

  function seek(frame: number) {
    presented = frame;
    if (!samples || frame === last) return;
    last = frame;
    const offset = offsets[frame];
    const count = offset === undefined ? 0 : samples[offset];
    if (!count) {
      surface.style.removeProperty('clip-path');
      return;
    }
    // The full rectangle is visible. The scanline spans are holes in it.
    const rectangles: string[] = [`M0 0H${width}V${height}H0Z`];
    let cursor = offset + 1;
    for (let i = 0; i < count; i++) {
      const y = samples[cursor++];
      const x1 = samples[cursor++];
      const x2 = samples[cursor++];
      rectangles.push(`M${x1} ${y}H${x2}V${y + 1}H${x1}Z`);
    }
    path.setAttribute('d', rectangles.join(''));
    surface.style.clipPath = 'url(#monitor-foreground-clip)';
  }

  const ready = (async () => {
    const response = await fetch(import.meta.env.BASE_URL + 'workspace/monitor-occlusion.bin', { signal });
    if (!response.ok || !response.body) throw new Error('Missing monitor depth track');
    const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
    const data = new Uint16Array(await new Response(stream).arrayBuffer());
    for (let i = 0; i < data.length; i += 1 + data[i] * 3) offsets.push(i);
    if (offsets.length !== frameCount) throw new Error('Unexpected monitor depth track length');
    if (signal.aborted) return;
    samples = data;
    seek(presented);
  })().catch(error => {
    if (!signal.aborted) console.warn('Monitor occlusion unavailable', error);
  });
  return { ready, seek };
}
