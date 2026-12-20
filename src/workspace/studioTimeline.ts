import { experiments } from './studioExperiments';

const fps = 30;
const seconds = 6;
const frames = seconds * fps;
const total = experiments.length * frames;
const pad = (n: number) => String(n).padStart(2, '0');
const clock = (frame: number) => '00:' + pad(Math.floor(frame / fps)) + ':' + pad(frame % fps);

export function createTimeline(panel: HTMLElement, companion: HTMLElement, signal: AbortSignal,
  seek: (position: number) => void) {
  const timeline = panel.querySelector<HTMLElement>('.studio-timeline')!;
  timeline.innerHTML = `
    <div class="studio-rail" role="slider" tabindex="0" aria-label="Master timeline" aria-valuemin="0" aria-valuemax="${total - 1}">
      <div class="studio-strip" aria-hidden="true"></div>
      <div class="studio-head"></div>
    </div>`;
  const rail = timeline.querySelector<HTMLElement>('.studio-rail')!;
  const strip = rail.querySelector<HTMLElement>('.studio-strip')!;
  const time = panel.querySelector('time')!;
  const range = companion.querySelector('input')!;
  range.max = String(total - 1);
  range.addEventListener('input', () => seek(range.valueAsNumber / (total - 1)), { signal });

  // Each clip occupies the same span of the master. Local keys are illustrative
  // motion cues for the placeholder layers, independent of source frame rate.
  const keysByClip: { node: HTMLElement; at: number }[][] = [];
  const clips = experiments.map((experiment, index) => {
    const clip = document.createElement('div');
    clip.className = 'studio-clip';
    const ruler = Array.from({ length: seconds }, (_, i) =>
      `<span>${pad(index * seconds + i)}:00</span>`).join('');
    const cues: number[] = [];
    const tracks = experiment.layers.map((label, row) => {
      const count = 3 + (index + row) % 3;
      const left = row * 4, right = row * 2;
      const keys = Array.from({ length: count }, (_, i) => {
        const percent = 30 + i * 64 / (count - 1);
        cues.push((left + (100 - left - right) * percent / 100) / 100);
        return `<i style="left:${percent}%"></i>`;
      }).join('');
      return `<div class="studio-track" style="margin-inline:${left}% ${right}%"><b>${label}</b>${keys}</div>`;
    });
    clip.innerHTML = `<div class="studio-ruler">${ruler}</div>${tracks.join('')}`;
    keysByClip.push(Array.from(clip.querySelectorAll('i'), (node, i) => ({ node, at: cues[i] })));
    clip.dataset.clip = experiment.id;
    strip.append(clip);
    return clip;
  });

  let position = 0;
  let drag: { x: number; start: number; width: number } | undefined;
  const jump = (value: number) => seek(Math.max(0, Math.min(1, value)));
  rail.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    rail.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, start: position, width: strip.getBoundingClientRect().width };
  }, { signal });
  rail.addEventListener('pointermove', event => {
    if (drag && rail.hasPointerCapture(event.pointerId)) jump(drag.start + (drag.x - event.clientX) / drag.width);
  }, { signal });
  rail.addEventListener('lostpointercapture', () => { drag = undefined; }, { signal });
  rail.addEventListener('keydown', event => {
    const steps: Record<string, number> = {
      ArrowLeft: -1, ArrowRight: 1, ArrowUp: 1, ArrowDown: -1,
      PageUp: frames, PageDown: -frames,
    };
    if (event.key === 'Home') jump(0);
    else if (event.key === 'End') jump(1);
    else if (event.key in steps) jump(position + steps[event.key] / (total - 1));
    else return;
    event.preventDefault();
    event.stopPropagation();
  }, { signal });

  let previous = -1;
  return (progress: number) => {
    position = progress;
    const offset = progress * experiments.length;
    const index = Math.min(experiments.length - 1, Math.floor(offset));
    const frame = Math.min(total - 1, Math.floor(progress * total));
    const stamp = clock(frame);
    strip.style.transform = `translate3d(${-100 * progress}%,0,0)`;
    time.textContent = stamp;
    range.value = String(frame);
    for (const input of [range, rail]) input.setAttribute('aria-valuetext', experiments[index].name + ' ' + stamp);
    rail.setAttribute('aria-valuenow', String(frame));
    if (index !== previous) {
      keysByClip[previous]?.forEach(({ node }) => node.classList.remove('is-near'));
      clips[previous]?.classList.remove('is-current');
      clips[index].classList.add('is-current');

      previous = index;
    }
    const fraction = offset - index;
    for (const { node, at } of keysByClip[index]) {
      node.classList.toggle('is-near', Math.abs(at - fraction) < .035);
    }
    return { index, fraction };
  };
}
