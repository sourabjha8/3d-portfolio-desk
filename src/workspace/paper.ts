import '../styles/paper.css';

// Centers are percentages of the paper. Size is in cqw and depth in pixels.
const layouts = {
  hero: [
    { art: 'music', x: 11, y: 39, size: 8, angle: -9, depth: 5 },
    { art: 'laptop', x: 87, y: 62, size: 9, angle: 7, depth: 7 },
    { art: 'sparkle', x: 92, y: 24, size: 3.3, angle: -6, depth: 3 },
  ],
  contact: [
    { art: 'cheer', x: 46, y: 55, size: 8, angle: -7, depth: 4 },
    { art: 'sparkle', x: 93, y: 24, size: 3.4, angle: 10, depth: 3 },
  ],
};

export function mountPaper(host: HTMLElement, layout: keyof typeof layouts, signal?: AbortSignal) {
  const paper = document.createElement('div');
  paper.className = 'portfolio-paper paper-' + layout;
  paper.setAttribute('aria-hidden', 'true');
  host.prepend(paper);

  for (const { art, x, y, size, angle, depth } of layouts[layout]) {
    const image = new Image();
    image.alt = '';
    image.dataset.art = art;
    image.decoding = 'async';
    image.style.setProperty('--x', x + '%');
    image.style.setProperty('--y', y + '%');
    image.style.setProperty('--size', size + 'cqw');
    image.style.rotate = angle + 'deg';
    image.style.setProperty('--depth', String(depth));
    image.onload = () => paper.append(image);
    image.src = import.meta.env.BASE_URL + 'stickers/' + art + '.svg';
  }

  const motion = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  function move(event: PointerEvent) {
    if (paper.getBoundingClientRect().bottom <= 0 || !motion.matches || event.pointerType === 'touch') return;
    paper.style.setProperty('--dx', (2 * event.clientX / innerWidth - 1) + 'px');
    paper.style.setProperty('--dy', (2 * event.clientY / innerHeight - 1) + 'px');
  }
  function reset() {
    paper.style.removeProperty('--dx');
    paper.style.removeProperty('--dy');
  }
  const region = layout === 'hero' ? host.closest<HTMLElement>('.hero-viewport') ?? host : host;
  region.addEventListener('pointermove', move, { passive: true, signal });
  region.addEventListener('pointerleave', reset, { signal });
  motion.addEventListener('change', reset, { signal });
}

