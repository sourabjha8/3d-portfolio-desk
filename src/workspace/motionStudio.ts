import { mountPersonalStory, appendStaticStory } from './personalStory';
import { mountExperience } from './experience';
import { mountContact } from './contact';
import { finaleFrames, journeyFrames, storyFrames, type StoryState } from '../animations/beyondScreen';
import { createTimeline } from './studioTimeline';
import { experiments, mountExperiment, type ExperimentPlayer } from './studioExperiments';
import './motionStudio.css';

const smooth = (value: number, start: number, end: number) => {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
};

const paths = {
  studio: 'M3 6h18v12H3z M7 3v3m5-3v3m5-3v3M7 18v3m5-3v3m5-3v3',
  replay: 'M3 11a9 9 0 1 1 2 7M3 4v7h7',
  play: 'M7 4l12 8-12 8z',
  pause: 'M8 5v14M16 5v14',
  back: 'M5 5v14M18 5L8 12l10 7z',
  next: 'M19 5v14M6 5l10 7-10 7z',
};
const icon = (key: keyof typeof paths) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`;

function createStudio(signal: AbortSignal, seek?: (progress: number) => void) {
  const panel = document.createElement('section');
  panel.className = 'studio-panel';
  panel.setAttribute('aria-label', 'Motion Studio');
  const companion = document.createElement('section');
  companion.className = 'studio-companion';
  companion.hidden = true;
  companion.setAttribute('aria-label', 'Motion Studio controls');
  const reduced = !seek;
  panel.innerHTML = `
    <header class="studio-bar">
      <h3>${icon('studio')}Motion Studio</h3>
      <div class="studio-playback"></div>
      <time></time>
    </header>
    <div class="studio-stage" role="group" aria-label="Motion experiment preview">
      <div class="studio-caption"><small></small><h4></h4><p></p></div>
    </div>
    <div class="studio-timeline"></div>`;
  companion.innerHTML = `
    <header class="studio-companion-header">
      <strong></strong>
      <div class="studio-playback"></div>
    </header>
    <p></p>
    <input type="range" min="0" aria-label="Master timeline">`;
  const stage = panel.querySelector<HTMLElement>('.studio-stage')!;
  const name = panel.querySelector('h4')!;
  const description = panel.querySelector('p')!;
  const counter = panel.querySelector('small')!;
  const timeline = panel.querySelector<HTMLElement>('.studio-timeline')!;
  const updateTimeline = createTimeline(panel, companion, signal, seek ?? setMaster);
  const playback = [panel, companion].map(root => root.querySelector<HTMLElement>('.studio-playback')!);
  let fraction = 0, lastMaster = -1;
  let scrubbing = false;
  const playButtons: HTMLButtonElement[] = [];
  const replayButtons: HTMLButtonElement[] = [];
  let selected = 0;
  let wantsPlayback = !reduced;
  let active = false;
  let player: ExperimentPlayer | undefined;
  let slot: HTMLElement | undefined;
  let generation = 0;
  let compactControls = false;
  let revealed = false;
  let failed = false;
  let disposed = false;
  let lastReveal = -1, lastMinimize = -1;
  const retiring = new Set<{ player?: ExperimentPlayer; slot: HTMLElement; timer: number }>();

  function syncControls() {
    const experiment = experiments[selected];
    name.textContent = experiment.name;
    description.textContent = experiment.description;
    counter.textContent = `0${selected + 1} / 0${experiments.length}`;
    companion.querySelector('strong')!.textContent = experiment.name;
    companion.querySelector('p')!.textContent = experiment.description;
    stage.setAttribute('aria-label', experiment.name + ' - ' + experiment.description);
    const playing = wantsPlayback && !scrubbing;
    playButtons.forEach(button => {
      button.innerHTML = icon(playing ? 'pause' : 'play');
      button.title = playing ? 'Pause' : 'Play';
      button.setAttribute('aria-label', playing ? 'Pause animation' : 'Play animation');
      button.disabled = !player;
    });
    replayButtons.forEach(button => { button.disabled = !player; });
  }

  function syncPlayback() {
    if (active && !scrubbing && wantsPlayback && !document.hidden) player?.play();
    else player?.pause();
    syncControls();
  }

  function retireCurrent() {
    if (!slot) return;
    player?.pause();
    const former = { player, slot, timer: 0 };
    former.slot.inert = true;
    former.slot.classList.remove('studio-preview--visible');
    former.timer = window.setTimeout(() => {
      former.player?.destroy();
      former.slot.remove();
      retiring.delete(former);
    }, reduced ? 0 : 190);
    retiring.add(former);
    player = undefined;
    slot = undefined;
  }

  async function loadSelected() {
    const token = ++generation;
    retireCurrent();
    const incoming = document.createElement('div');
    incoming.className = 'studio-preview';
    stage.append(incoming);
    slot = incoming;
    failed = false;
    panel.dataset.experiment = experiments[selected].id;
    syncControls();
    try {
      const next = await mountExperiment(incoming, experiments[selected]);
      if (disposed || token !== generation) {
        next.destroy();
        incoming.remove();
        return;
      }
      player = next;
      if (scrubbing) player.seek?.(fraction);
      else if (wantsPlayback) player.replay();
      requestAnimationFrame(() => {
        if (token === generation && !disposed) incoming.classList.add('studio-preview--visible');
      });
      syncPlayback();
    } catch (error) {
      if (token !== generation || disposed) return;
      incoming.textContent = 'Animation unavailable. Select another experiment or try again.';
      incoming.classList.add('studio-preview--visible', 'studio-preview--error');
      failed = true;
      console.error(error);
    }
  }

  function setMaster(progress: number) {
    if (lastMaster === progress) return;
    lastMaster = progress;
    const next = updateTimeline(progress);
    fraction = next.fraction;
    const changed = selected !== next.index;
    selected = next.index;
    const wasScrubbing = scrubbing;
    scrubbing = experiments[selected].kind === 'lottie';
    if (changed || failed) {
      syncControls();
      if (active) void loadSelected();
    } else if (scrubbing) {
      player?.seek?.(fraction);
      if (!wasScrubbing) syncPlayback();
    }
  }

  playback.forEach(controls => {
    const replay = document.createElement('button');
    replay.type = 'button';
    replay.innerHTML = icon('replay');
    replay.title = 'Replay';
    replay.setAttribute('aria-label', 'Replay animation');
    replay.addEventListener('click', () => {
      scrubbing = false;
      player?.replay();
      wantsPlayback = true;
      syncPlayback();
    }, { signal });
    const play = document.createElement('button');
    play.type = 'button';
    play.addEventListener('click', () => {
      wantsPlayback = scrubbing || !wantsPlayback;
      scrubbing = false;
      syncPlayback();
    }, { signal });
    const step = (direction: -1 | 1) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.innerHTML = icon(direction === 1 ? 'next' : 'back');
      button.title = direction === 1 ? 'Next experiment' : 'Previous experiment';
      button.setAttribute('aria-label', button.title);
      button.addEventListener('click', () => {
        const index = (selected + direction + experiments.length) % experiments.length;
        (seek ?? setMaster)((index + .5) / experiments.length);
      }, { signal });
      return button;
    };
    controls.append(step(-1), play, step(1), replay);
    playButtons.push(play);
    replayButtons.push(replay);
  });
  document.addEventListener('visibilitychange', syncPlayback, { signal });

  function setActive(next: boolean) {
    if (next === active) return;
    active = next;
    if (active && !slot) void loadSelected();
    else syncPlayback();
  }

  function syncAccess() {
    const desktop = revealed && !compactControls;
    for (const element of [timeline, playback[0]]) {
      element.inert = !desktop;
    }
    companion.hidden = !compactControls || !revealed;
    companion.inert = companion.hidden;
    panel.inert = !revealed;
  }

  function setCompactControls(show: boolean) {
    if (show === compactControls) return;
    compactControls = show;
    syncAccess();
  }

  function setReveal(progress: number, minimize = 0) {
    if (progress === lastReveal && minimize === lastMinimize) return;
    lastReveal = progress;
    lastMinimize = minimize;
    const shrink = smooth(minimize, 0, .68);
    panel.style.transformOrigin = '50% 100%';
    panel.style.transform = minimize ? `scale(${1 - shrink * .96})` : '';
    panel.style.opacity = String(smooth(progress, 0, .21) * (1 - smooth(minimize, .31, .68)));
    companion.style.opacity = String(1 - smooth(minimize, 0, .3));
    const expand = smooth(progress, .18, .57);
    timeline.style.clipPath = `inset(${100 * (1 - expand)}% 0 0)`;
    panel.style.setProperty('--assembly', String(smooth(progress, .34, .68)));
    panel.style.setProperty('--caption', String(smooth(progress, .46, .78)));
    stage.style.setProperty('--artwork', String(smooth(progress, .68, .99)));
    revealed = progress >= .92 && !minimize;
    syncAccess();
    setActive(progress > .60 && minimize < .68);
  }

  signal.addEventListener('abort', () => {
    disposed = true;
    generation++;
    player?.destroy();
    for (const former of retiring) {
      clearTimeout(former.timer);
      former.player?.destroy();
      former.slot.remove();
    }
    retiring.clear();
    panel.remove();
    companion.remove();
  }, { once: true });
  syncControls();
  setMaster(0);
  setReveal(0);
  return { panel, companion, setMaster, setReveal, setCompactControls };
}

// The visible material of the monitor was projected from the final Blender
// camera. The top is slightly narrower because the physical panel tilts.
const face = {
  topLeft: .102183, topRight: .897818,
  bottomLeft: .094709, bottomRight: .905291,
  top: .202584, bottom: .802557,
};

export function mountMotionStudio(visual: HTMLElement, video: HTMLVideoElement, signal: AbortSignal,
  galleryFrame: number, monitorFrame: number, seek: (progress: number) => void, story: StoryState) {
  const layer = document.createElement('div');
  layer.className = 'motion-studio-layer';
  const intro = document.createElement('div');
  intro.className = 'motion-studio-intro';
  intro.hidden = true;
  const headline = document.createElement('h2');
  headline.textContent = 'A playground for motion.';
  intro.append(headline);
  const screen = document.createElement('div');
  screen.className = 'motion-studio-screen';
  screen.hidden = true;
  const studio = createStudio(signal, seek);
  screen.append(studio.panel);
  layer.append(intro, screen, studio.companion);
  const personal = mountPersonalStory(screen, layer);
  visual.append(layer);
  const experience = mountExperience(visual, signal);
  const contact = mountContact(visual, signal);

  let approach = 0, reveal = 0, presented = 0;
  function layout() {
    const box = video.getBoundingClientRect();
    const origin = layer.getBoundingClientRect();
    if (!video.clientWidth || !video.clientHeight || !layer.clientWidth || !layer.clientHeight) return;
    // The hero's opening transform can scale the whole surface without a
    // ResizeObserver notification. Convert viewport coordinates to local CSS
    // coordinates and remeasure whenever the introduction or studio enters.
    const scaleX = origin.width / layer.clientWidth;
    const scaleY = origin.height / layer.clientHeight;
    const boxWidth = scaleX > 0 ? box.width / scaleX : video.clientWidth;
    const boxHeight = scaleY > 0 ? box.height / scaleY : video.clientHeight;
    const boxLeft = scaleX > 0 ? (box.left - origin.left) / scaleX : video.offsetLeft;
    const boxTop = scaleY > 0 ? (box.top - origin.top) / scaleY : video.offsetTop;
    const width = Math.max(boxWidth, boxHeight * 16 / 9);
    const height = width * 9 / 16;
    const left = boxLeft + (boxWidth - width) / 2;
    const top = boxTop + (boxHeight - height) / 2;
    Object.assign(intro.style, {
      left: `${boxLeft}px`, top: `${boxTop}px`,
      width: `${boxWidth}px`, height: `${boxHeight}px`,
    });

    // Extend by a fraction of a rendered pixel to cover the antialiased blue
    // wallpaper fringe at the active panel boundary, within the black bezel.
    const insetX = -.0007, insetY = -.001;
    const bottomWidth = (face.bottomRight - face.bottomLeft - 2 * insetX) * width;
    const topWidth = (face.topRight - face.topLeft - 2 * insetX) * width;
    const screenHeight = (face.bottom - face.top - 2 * insetY) * height;
    const ratio = topWidth / bottomWidth;
    const offset = (bottomWidth - topWidth) / 2;
    Object.assign(screen.style, {
      left: `${left + (face.bottomLeft + insetX) * width}px`,
      top: `${top + (face.top + insetY) * height}px`,
      width: `${bottomWidth}px`, height: `${screenHeight}px`,
      borderRadius: `${width * .0032}px`,
      // A planar homography maps the rectangle onto the stationary screen.
      // CSS transforms preserve real HTML hit-testing and keyboard focus.
      transform: `matrix3d(${ratio},0,0,0,${-offset / screenHeight},${ratio},0,${(ratio - 1) / screenHeight},0,0,1,0,${offset},0,0,1)`,
    });
    const companionTop = boxTop + boxHeight + 12;
    const room = layer.clientHeight - companionTop;
    personal.layout(companionTop, room, bottomWidth);
    studio.setCompactControls(bottomWidth < 620 && room >= 154);
    studio.companion.style.top = `${companionTop}px`;
  }

  function refresh() {
    // Tie the editorial overlay to the decoded frame even on fast reverse seeks.
    const travel = (presented - monitorFrame) / storyFrames;
    const offCanvas = travel > 0 && travel < .84;
    const visibleIntro = offCanvas || (presented >= galleryFrame && approach > 0 && approach < .73);
    const progress = presented === monitorFrame ? reveal : 0;
    if ((visibleIntro && intro.hidden) || (progress > 0 && screen.hidden)) layout();
    if (intro.hidden === visibleIntro) intro.hidden = !visibleIntro;
    if (visibleIntro) {
      const text = offCanvas ? 'Off the Canvas' : 'A playground for motion.';
      if (headline.textContent !== text) headline.textContent = text;
      const entrance = offCanvas ? smooth(travel, .06, .25) : smooth(approach, .015, .19);
      const exit = offCanvas ? smooth(travel, .42, .84) : smooth(approach, .29, .73);
      const opacity = entrance * (1 - (offCanvas ? smooth(travel, .61, .83) : smooth(approach, .48, .72)));
      intro.style.setProperty('--intro-veil', String(opacity * .8));
      headline.style.opacity = String(opacity);
      const height = headline.offsetHeight;
      const rise = intro.clientHeight / 2 + height;
      headline.style.transform = `translateY(${(1 - entrance) * height * .22 - exit * rise}px)`;
    }
    if (screen.hidden !== (progress <= 0)) screen.hidden = progress <= 0;
    studio.setReveal(progress, story.minimize);
    const wall = Math.max(0, (presented - monitorFrame - storyFrames) / journeyFrames);
    personal.update(story, presented === monitorFrame, travel >= .98 && wall < .1);
    const home = Math.max(0, (presented - monitorFrame - storyFrames - journeyFrames) / finaleFrames);
    experience(wall, story.reveal, story.departure, home);
    contact(home, story.contact);
  }

  const observer = new ResizeObserver(layout);
  observer.observe(visual);
  observer.observe(video);
  signal.addEventListener('abort', () => { observer.disconnect(); layer.remove(); }, { once: true });
  layout();
  return {
    update(value: number, amount: number, master: number) { studio.setMaster(master); approach = value; reveal = amount; refresh(); },
    present(frame: number) { presented = frame; refresh(); },
  };
}

export function mountStaticMotionStudio(after: HTMLElement, signal: AbortSignal) {
  const section = document.createElement('section');
  section.className = 'motion-studio-static';
  const studio = createStudio(signal);
  section.append(studio.panel, studio.companion);
  after.after(section);
  appendStaticStory(section, signal);
  studio.setReveal(1);
  const observer = new ResizeObserver(() => studio.setCompactControls(section.clientWidth < 620));
  observer.observe(section);
  signal.addEventListener('abort', () => { observer.disconnect(); section.remove(); }, { once: true });
}
