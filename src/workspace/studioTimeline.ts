import { experiments } from './studioExperiments';

export function createGallery(root: HTMLElement, signal: AbortSignal, select: (index: number) => void) {
  const buttons = experiments.map((clip, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', 'Play ' + clip.name + ' ' + clip.label);
    const number = document.createElement('span');
    number.textContent = String(index + 1).padStart(2, '0');
    button.append(number, clip.label);
    button.addEventListener('click', () => select(index), { signal });
    root.append(button);
    return button;
  });
  return (selected: number) => buttons.forEach((button, index) => {
    button.setAttribute('aria-pressed', String(index === selected));
  });
}
