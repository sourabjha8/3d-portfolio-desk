import { boardDescription, staticBoard } from './photoBoard';
import { genie } from './genie';
import { contactSection } from './contact';
import { experienceSection } from './experience';
import type { StoryState } from '../animations/beyondScreen';
import './personalStory.css';

const introduction = 'I enjoy turning blank pages into real products. From finding the right problem to designing, building, and shipping the solution directly, I work across the entire 0→1 journey. At Square Yards, I’m creating AI-powered workflows for interior designers, using AI not just as a feature, but as a tool to rethink how products are designed and brought to life.';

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
  element.id = 'about-me';
  element.tabIndex = -1;
  element.innerHTML = `
    <header><span aria-hidden="true"></span><strong class="story-file-name">about_me.txt</strong></header>
    <p></p>
    <footer><span>${introduction.split(/\s+/).length} words</span><span>Modified: <time datetime="2026-10">Oct 2026</time></span></footer>`;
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
  board.setAttribute('aria-label', boardDescription);
  screen.append(window);
  const animateEditor = genie(window, .52);
  layer.append(mobile, board);
  window.hidden = mobile.hidden = board.hidden = true;
  let last = -1;

  function layout(top: number, room: number, width: number) {
    mobile.style.top = `${top}px`;
    mobile.classList.toggle('has-room', width < 700 && room > 190);
    mobile.style.maxHeight = `${Math.max(0, room - 8)}px`;
  }

  function update(story: StoryState, atMonitor: boolean, atBoard: boolean) {
    const show = atMonitor && story.minimize > .79 && story.close < 1;
    board.hidden = !atBoard;
    window.hidden = mobile.hidden = !show;
    window.inert = story.minimize < .98 || story.close > 0;
    if (!show) { animateEditor(0); return; }
    const t = Math.min(1, (story.minimize - .79) / .21);
    const open = t * t * (3 - 2 * t) * (1 - story.close);
    mobile.style.opacity = String(open);
    animateEditor(open);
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
  const board = staticBoard(signal);
  section.append(window, heading, board, experienceSection(), contactSection(signal));
  after.after(section);
  signal.addEventListener('abort', () => section.remove(), { once: true });
}
