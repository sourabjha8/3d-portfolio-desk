import type { StoryState } from './beyondScreen';
import '../styles/mobileCamera.css';

export const compactQuery = '(max-width: 740px), (max-width: 959px) and (pointer: coarse)';
export const mobileScrollUnit = .75;

function ramp(t: number, start: number, end: number) {
  const u = Math.max(0, Math.min(1, (t - start) / (end - start)));
  return u * u * (3 - 2 * u);
}

// Blend between full-height travel and crops that keep the subject in view.
// Use the existing camera progress so reverse scrolling follows the same path.
export function frameMobileCamera(visual: HTMLElement, focus: number, departure: number,
  approach: number, story: StoryState) {
  const desk = focus * (1 - ramp(departure, .04, .58));
  const gallery = ramp(departure, .4, .94) * (1 - ramp(approach, 0, .48));
  const monitor = ramp(approach, .38, .95) * (1 - ramp(story.travel, 0, .45));
  const board = ramp(story.travel, .5, .92) * (1 - ramp(story.wall, .02, .48));
  const home = ramp(story.home, .5, .96);
  visual.style.setProperty('--phone-desk', String(desk));
  visual.style.setProperty('--phone-gallery', String(gallery));
  visual.style.setProperty('--phone-screen', String(monitor));
  visual.style.setProperty('--phone-board', String(board));
  visual.toggleAttribute('data-phone-board', board > 0);
  visual.style.setProperty('--phone-home', String(home));
}
