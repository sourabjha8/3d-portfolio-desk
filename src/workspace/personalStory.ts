import { contactSection } from './contact';
import { experienceSection } from './experience';
import type { StoryState } from '../animations/beyondScreen';
import './personalStory.css';

const introduction = 'I enjoy turning blank pages into real products. From finding the right problem to designing, building, and shipping the solution directly, I work across the entire 0→1 journey. At Square Yards, I’m creating AI-powered workflows for interior designers, using AI not just as a feature, but as a tool to rethink how products are designed and brought to life.';
const note = 'Powered by coffee & questionable sleep.';

// A deterministic typing rhythm allows an exact reverse seek, including the
// slightly longer pauses between thoughts. No timers continue past the editor.
let duration = 0;
const stops = Array.from(introduction, (char, index) => {
  const previous = introduction[index - 1];
  const pause = previous === '.' ? 8 : previous === ',' ? 3 : 0;
  duration += pause + (char === ' ' ? .55 : 1 + .29 * Math.sin(index * 13.7));
  return duration;
});

function textAt(progress: number) {
  const end = stops.findIndex(time => time > duration * progress);
  return end < 0 ? introduction : introduction.slice(0, end);
}

function editor() {
  const element = document.createElement('article');
  element.className = 'story-editor';
  element.innerHTML = `<header><span aria-hidden="true"></span>about_me.txt</header><p></p>`;
  return element;
}

export function mountPersonalStory(screen: HTMLElement, layer: HTMLElement) {
  const window = editor();
  const paragraph = window.querySelector('p')!;
  paragraph.setAttribute('aria-label', introduction);
  const mobile = document.createElement('p');
  mobile.className = 'story-transcript';
  mobile.setAttribute('aria-hidden', 'true');
  const board = document.createElement('span');
  board.className = 'story-board-alt';
  board.setAttribute('role', 'img');
  board.setAttribute('aria-label', `Four photographs pinned above the headphones, with a handwritten note reading “${note}”`);
  screen.append(window);
  layer.append(mobile, board);
  window.hidden = mobile.hidden = board.hidden = true;
  let last = -1;

  function layout(top: number, room: number, width: number) {
    mobile.style.top = `${top}px`;
    mobile.classList.toggle('has-room', width < 700 && room > 190);
    mobile.style.maxHeight = `${Math.max(0, room - 8)}px`;
  }

  function update(story: StoryState, atMonitor: boolean, atBoard: boolean) {
    const show = atMonitor && story.minimize > .32 && story.close < 1;
    board.hidden = !atBoard;
    window.hidden = mobile.hidden = !show;
    if (!show) return;
    const t = Math.min(1, (story.minimize - .32) / .68);
    const open = 1 - (1 - t) ** 3;
    const opacity = open * (1 - story.close);
    window.style.opacity = mobile.style.opacity = String(opacity);
    window.style.transform = `translateY(${(1 - open) * 8 + story.close * 12}%) scale(${.96 + .04 * open - story.close * .15})`;
    if (story.typing !== last) {
      last = story.typing;
      const text = textAt(last);
      if (paragraph.textContent !== text) paragraph.textContent = mobile.textContent = text;
    }
  }
  return { update, layout };
}

export function appendStaticStory(after: HTMLElement, signal: AbortSignal) {
  const section = document.createElement('section');
  section.className = 'story-static';
  const window = editor();
  window.querySelector('p')!.textContent = introduction;
  const heading = document.createElement('h2');
  heading.textContent = 'Off the Canvas';
  const board = document.createElement('img');
  board.loading = 'lazy';
  board.src = `${import.meta.env.BASE_URL}workspace/pegboard.png`;
  board.alt = `A collection of travel prints and a handwritten note reading “${note}”`;
  section.append(window, heading, board, experienceSection(), contactSection(signal));
  after.after(section);
  signal.addEventListener('abort', () => section.remove(), { once: true });
}
