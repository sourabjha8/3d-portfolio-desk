import { mountPhotoBoard } from './photoBoard';
import { genie } from './genie';
import type { PerspectiveCamera } from 'three';
import { monitorProjection } from './monitorProjection';
import { mountMonitorOcclusion } from './monitorOcclusion';
import { mountDesktop } from './monitorDesktop';
import { mountPersonalStory, appendStaticStory } from './personalStory';
import { mountExperience } from './experience';
import { mountContact } from './contact';
import { finaleFrames, journeyFrames, storyFrames, type StoryState } from '../animations/beyondScreen';
import { createGallery } from './studioTimeline';
import { experiments, mountExperiment, type ExperimentPlayer } from './studioExperiments';
import './motionStudio.css';
import { mobileWindows } from './mobileWindows';

const smooth = (value: number, start: number, end: number) => {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
};

const paths = {
  expand: 'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
  replay: 'M3 11a9 9 0 1 1 2 7M3 4v7h7',
  play: 'M7 4l12 8-12 8z',
  pause: 'M8 5v14M16 5v14',
  back: 'M5 5v14M18 5L8 12l10 7z',
  next: 'M19 5v14M6 5l10 7-10 7z',
};
const icon = (key: keyof typeof paths) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`;

function createStudio(signal: AbortSignal, reduced = false) {
  const panel = document.createElement('section');
  panel.className = 'studio-panel';
  panel.setAttribute('aria-label', 'Motion Studio');
  const companion = document.createElement('section');
  companion.className = 'studio-companion';
  companion.hidden = true;
  companion.setAttribute('aria-label', 'Motion Studio controls');

  panel.innerHTML = `
    <header class="studio-bar"><h3>Motion Studio</h3></header>
    <div class="studio-stage" role="group" aria-label="Motion experiment preview">
      <div class="studio-caption"><small></small><h4></h4><p></p><div class="studio-playback"></div></div>
    </div>
    <div class="studio-index"><h4>Animations</h4>
      <div class="studio-gallery" role="group" aria-label="Choose an animation"></div>
    </div>
    <button class="studio-expand" type="button" aria-label="Expand animation" title="Expand animation">${icon('expand')}</button>`;
  companion.innerHTML = `
    <header class="studio-companion-header">
      <strong></strong>
      <div class="studio-playback"></div>
    </header>
    <p></p>`;
  const stage = panel.querySelector<HTMLElement>('.studio-stage')!;
  const name = panel.querySelector('h4')!;
  const description = panel.querySelector('p')!;
  const counter = panel.querySelector('small')!;
  const gallery = panel.querySelector<HTMLElement>('.studio-gallery')!;
  const markSelected = createGallery(gallery, signal, choose);
  const playback = [panel, companion].map(root => root.querySelector<HTMLElement>('.studio-playback')!);
  let scrollIndex = 0;

  const playButtons: HTMLButtonElement[] = [];
  const replayButtons: HTMLButtonElement[] = [];
  let selected = 0;
  let wantsPlayback = !reduced;
  let active = false;
  let player: ExperimentPlayer | undefined;
  let slot: HTMLElement | undefined;

  let compactControls = false;
  let revealed = false;
  let failed = false;
  let disposed = false;
  let lastReveal = -1, lastMinimize = -1;
  interface Preview {
    slot: HTMLElement;
    player: ReturnType<typeof mountExperiment> | undefined;
    ready: Promise<void>;
    failed: boolean;
    timer: number;
  }
  const previews = new Map<number, Preview>();

  const expand = panel.querySelector<HTMLButtonElement>('.studio-expand')!;
  const viewer = document.createElement('dialog');
  viewer.className = 'studio-viewer';
  viewer.setAttribute('data-lenis-prevent', '');
  viewer.innerHTML = '<button type="button" aria-label="Close expanded animation">×</button>';
  document.body.append(viewer);
  function dismiss() {
    const video = viewer.querySelector('video');
    if (!video) return;
    wantsPlayback = !video.paused;
    video.controls = false;
    slot?.append(video);
    viewer.close();
    syncPlayback();
  }
  expand.addEventListener('click', () => {
    const video = slot?.querySelector('video');
    if (!video) return;
    viewer.setAttribute('aria-label', experiments[selected].name + ' animation');
    viewer.prepend(video);
    video.controls = true;
    viewer.showModal();
    syncPlayback();
  }, { signal });
  viewer.addEventListener('cancel', dismiss, { signal });
  viewer.querySelector('button')!.addEventListener('click', dismiss, { signal });
  viewer.addEventListener('wheel', event => event.preventDefault(), { passive: false, signal });
  signal.addEventListener('abort', () => viewer.remove(), { once: true });

  function syncControls() {
    expand.disabled = !player;
    const experiment = experiments[selected];
    markSelected(selected);
    name.textContent = experiment.name;
    description.textContent = experiment.description;
    counter.textContent = `0${selected + 1} / 0${experiments.length} · ${experiment.status}`;
    companion.querySelector('strong')!.textContent = experiment.name + ' · ' + experiment.status;
    companion.querySelector('p')!.textContent = experiment.description;
    stage.setAttribute('aria-label', experiment.name + ' - ' + experiment.description);
    const playing = wantsPlayback;
    playButtons.forEach(button => {
      button.innerHTML = icon(playing ? 'pause' : 'play');
      button.title = playing ? 'Pause' : 'Play';
      button.setAttribute('aria-label', playing ? 'Pause animation' : 'Play animation');
      button.disabled = !player;
    });
    replayButtons.forEach(button => { button.disabled = !player; });
  }

  function syncPlayback() {
    if (active && revealed && wantsPlayback && !document.hidden) player?.play();
    else for (const preview of previews.values()) preview.player?.pause();
    syncControls();
  }

  function prepare(index: number): Preview {
    const cached = previews.get(index);
    if (cached) return cached;
    const incoming = document.createElement('div');
    incoming.className = 'studio-preview';
    const preview: Preview = { slot: incoming, player: undefined, ready: Promise.resolve(), failed: false, timer: 0 };
    previews.set(index, preview);
    incoming.addEventListener('error', () => {
      if (disposed || preview.failed) return;
      preview.failed = true;
      preview.player?.destroy();
      preview.player = undefined;
      incoming.textContent = 'Animation unavailable. Select another experiment or try again.';
      incoming.classList.add('studio-preview--error');
      if (slot === incoming) {
        failed = true;
        player = undefined;
        syncControls();
      }
    }, { capture: true, once: true });
    preview.player = mountExperiment(incoming, experiments[index]);
    preview.ready = preview.player.ready;
    return preview;
  }

  function retire(preview: Preview) {
    if (!preview.slot.isConnected || preview.timer) return;
    preview.player?.pause();
    preview.slot.inert = true;
    preview.slot.classList.remove('studio-preview--visible');
    preview.timer = window.setTimeout(() => {
      preview.timer = 0;
      preview.slot.remove();
      // Reset offscreen so a reverse scroll also has a decoded opening frame.
      preview.player?.replay();
    }, reduced ? 0 : 190);
  }

  function loadSelected() {
    dismiss();
    const preview = prepare(selected);
    const incoming = preview.slot;
    clearTimeout(preview.timer);
    preview.timer = 0;
    incoming.inert = false;
    stage.append(incoming);
    slot = incoming;
    failed = preview.failed;
    player = preview.player;
    panel.dataset.experiment = experiments[selected].id;

    // Do not uncover the stage while a cold clip is still decoding.
    void preview.ready.then(() => {
      if (disposed || slot !== incoming) return;
      requestAnimationFrame(() => {
        if (disposed || slot !== incoming) return;
        incoming.classList.add('studio-preview--visible');
        for (const former of previews.values()) {
          if (former !== preview) retire(former);
        }
      });
    });
    syncPlayback();
  }

  function choose(index: number) {
    wantsPlayback = true;
    if (index === selected && player) {
      player.replay();
      syncPlayback();
      return;
    }
    // A manual retry may recover from a transient download failure.
    if (previews.get(index)?.failed) {
      const preview = previews.get(index)!;
      clearTimeout(preview.timer);
      preview.slot.remove();
      previews.delete(index);
    }
    selected = index;
    if (active) loadSelected();
    else syncControls();
  }

  // Manual selection stays put until scrolling crosses into another clip.
  function setMaster(progress: number) {
    if (panel.classList.contains('phone-player')) return;
    const index = Math.min(experiments.length - 1, Math.floor(progress * experiments.length));
    if (index === scrollIndex) return;
    scrollIndex = index;
    if (selected === index && !failed) return;
    selected = index;
    if (active) loadSelected();
    else syncControls();
  }

  playback.forEach(controls => {
    const replay = document.createElement('button');
    replay.type = 'button';
    replay.innerHTML = icon('replay');
    replay.title = 'Replay';
    replay.setAttribute('aria-label', 'Replay animation');
    replay.addEventListener('click', () => {
      player?.replay();
      wantsPlayback = true;
      syncPlayback();
    }, { signal });
    const play = document.createElement('button');
    play.type = 'button';
    play.addEventListener('click', () => {
      wantsPlayback = !wantsPlayback;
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
        choose(index);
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
    if (active && (!slot || panel.dataset.experiment !== experiments[selected].id)) loadSelected();
    else syncPlayback();
  }

  function syncAccess() {
    const desktop = revealed && !compactControls;
    playback[0].inert = !desktop;
    companion.hidden = !compactControls || !revealed;
    companion.inert = companion.hidden;
    panel.inert = !revealed;
  }

  function setCompactControls(show: boolean) {
    if (panel.classList.contains('phone-player')) show = false;
    if (show === compactControls) return;
    compactControls = show;
    syncAccess();
  }

  function setReveal(progress: number, minimize = 0) {
    if (progress === lastReveal && minimize === lastMinimize) return;
    lastReveal = progress;
    lastMinimize = minimize;
    companion.style.opacity = String(1 - smooth(minimize, 0, .3));
    const wasRevealed = revealed;
    revealed = progress === 1 && !minimize;
    if (!revealed && viewer.open) dismiss();
    syncAccess();
    const wasActive = active;
    setActive(progress > 0 && minimize < 1);
    if (wasActive && active && revealed !== wasRevealed) syncPlayback();
  }

  signal.addEventListener('abort', () => {
    disposed = true;

    for (const preview of previews.values()) {
      clearTimeout(preview.timer);
      preview.player?.destroy();
      preview.slot.remove();
    }
    previews.clear();
    panel.remove();
    companion.remove();
  }, { once: true });
  syncControls();
  setMaster(0);
  setReveal(0);
  const ready = reduced ? Promise.resolve() : Promise.all(experiments.map((_, index) => prepare(index).ready));
  return { panel, companion, setMaster, setReveal, setCompactControls, ready };
}

export function mountMotionStudio(visual: HTMLElement, video: HTMLVideoElement, signal: AbortSignal,
  galleryFrame: number, monitorFrame: number, story: StoryState) {
  const layer = document.createElement('div');
  layer.className = 'motion-studio-layer';
  layer.id = 'motion-studio';
  layer.tabIndex = -1;
  const intro = document.createElement('div');
  intro.className = 'motion-studio-intro';
  intro.style.zIndex = '1';
  intro.hidden = true;
  const headline = document.createElement('h2');
  headline.textContent = 'A playground for motion.';
  intro.append(headline);
  const screen = document.createElement('div');
  screen.className = 'motion-studio-screen';
  screen.hidden = true;
  const monitorSurface = document.createElement('div');
  monitorSurface.className = 'monitor-surface';
  monitorSurface.append(screen);
  const occlusion = mountMonitorOcclusion(monitorSurface, signal,
    monitorFrame + storyFrames + journeyFrames + finaleFrames + 1);
  const studio = createStudio(signal);
  screen.append(studio.panel);
  layer.append(intro, studio.companion);
  const personal = mountPersonalStory(screen, layer);
  const desktop = mountDesktop(screen, signal);
  const animateStudio = genie(studio.panel, .47);
  // This physical display is below the transparent WebGL tablet canvas.
  // The editorial overlays stay in their independent upper layer.
  visual.append(monitorSurface, layer);
  const experience = mountExperience(visual, signal);
  const contact = mountContact(visual, signal);

  const projection = monitorProjection(screen);
  const prints = mountPhotoBoard(layer);
  let returnOffset = 0;
  let currentCamera: PerspectiveCamera | undefined;
  let approach = 0, reveal = 0, presented = 0;
  function layout() {
    const surface = video.classList.contains('hidden') ? visual.querySelector('img.workspace-media') ?? video : video;
    const box = surface.getBoundingClientRect();
    const origin = layer.getBoundingClientRect();
    if (!surface.clientWidth || !surface.clientHeight || !layer.clientWidth || !layer.clientHeight) return;
    // The hero's opening transform can scale the whole surface without a
    // ResizeObserver notification. Convert viewport coordinates to local CSS
    // coordinates and remeasure whenever the introduction or studio enters.
    const scaleX = origin.width / layer.clientWidth;
    const scaleY = origin.height / layer.clientHeight;
    const boxWidth = scaleX > 0 ? box.width / scaleX : video.clientWidth;
    const boxHeight = scaleY > 0 ? box.height / scaleY : video.clientHeight;
    const boxLeft = scaleX > 0 ? (box.left - origin.left) / scaleX : video.offsetLeft;
    // Use the unpanned position. The footer pan is applied separately below.
    const boxTop = surface instanceof HTMLElement ? surface.offsetTop : 0;
    const width = Math.max(boxWidth, boxHeight * 16 / 9);
    const height = width * 9 / 16;
    const left = boxLeft + (boxWidth - width) / 2;
    const top = boxTop + (boxHeight - height) / 2;
    // Match the film's footer translation and its bottom-aligned object crop.
    returnOffset = Math.max(0, (layer.clientHeight - layer.clientWidth * 9 / 16) / 2)
      + (boxHeight - height) / 2;
    Object.assign(intro.style, {
      left: `${boxLeft}px`, top: `${boxTop}px`,
      width: `${boxWidth}px`, height: `${boxHeight}px`,
    });

    const bottomWidth = width * .811982;
    Object.assign(monitorSurface.style, {
      left: left + 'px', top: top + 'px',
      width: width + 'px', height: height + 'px',
    });
    Object.assign(screen.style, {
      left: '0', top: '0',
      width: bottomWidth + 'px', height: height * .601973 + 'px',
      borderRadius: width * .0032 + 'px',
    });
    projection.resize(width, height);
    prints.resize(width, height, left, top);
    if (currentCamera) { projection.present(currentCamera); prints.present(currentCamera); }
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
    screen.hidden = !currentCamera;
    screen.inert = presented !== monitorFrame;

    const { opening, shrinking } = desktop(progress, presented < monitorFrame ? 0 : story.minimize, story.close);
    studio.setReveal(progress > 0 ? opening : 0, shrinking);
    animateStudio(progress > 0 ? opening * (1 - shrinking) : 0);
    const wall = Math.max(0, (presented - monitorFrame - storyFrames) / journeyFrames);
    personal.update(story, presented === monitorFrame, travel >= .98 && wall < .1);
    const home = Math.max(0, (presented - monitorFrame - storyFrames - journeyFrames) / finaleFrames);
    experience(wall, story.reveal, story.departure, home);
    contact(home, story.contact);
    const pan = Number(visual.style.getPropertyValue('--return-pan'));
    prints.plane.style.translate = monitorSurface.style.translate = pan ? '0 ' + returnOffset * pan + 'px' : '';
  }

  mobileWindows(studio.panel, signal, () => {
    layout();
    refresh();
  }, screen, layer);
  const observer = new ResizeObserver(layout);
  observer.observe(visual);
  observer.observe(video);
  signal.addEventListener('abort', () => { observer.disconnect(); monitorSurface.remove(); layer.remove(); }, { once: true });
  layout();
  return {
    ready: Promise.all([occlusion.ready, studio.ready]),
    update(value: number, amount: number, master: number) { studio.setMaster(master); approach = value; reveal = amount; refresh(); },
    present(frame: number, camera: PerspectiveCamera) {
      presented = frame;
      currentCamera = camera;
      occlusion.seek(frame);
      projection.present(camera);
      prints.present(camera);
      refresh();
    },
  };
}

export function mountStaticMotionStudio(after: HTMLElement, signal: AbortSignal) {
  const section = document.createElement('section');
  section.className = 'motion-studio-static';
  section.id = 'motion-studio';
  section.tabIndex = -1;
  const studio = createStudio(signal, true);
  section.append(studio.panel, studio.companion);
  after.after(section);
  appendStaticStory(section, signal);
  studio.setReveal(1);
  const resize = () => studio.setCompactControls(section.clientWidth < 620);
  mobileWindows(studio.panel, signal, resize);
  const observer = new ResizeObserver(resize);
  observer.observe(section);
  signal.addEventListener('abort', () => { observer.disconnect(); section.remove(); }, { once: true });
}
