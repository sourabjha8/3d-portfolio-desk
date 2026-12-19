import { experiments, mountExperiment, type ExperimentPlayer } from './studioExperiments';
import './motionStudio.css';

const smooth = (value: number, start: number, end: number) => {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
};

function createStudio(signal: AbortSignal, reduced = false) {
  const panel = document.createElement('section');
  panel.className = 'studio-panel';
  panel.setAttribute('aria-label', 'Motion Studio');
  const companion = document.createElement('section');
  companion.className = 'studio-companion';
  companion.hidden = true;
  companion.setAttribute('aria-label', 'Motion Studio controls');
  panel.innerHTML = `
    <aside class="studio-sidebar">
      <h3 class="studio-wordmark">Motion Studio</h3>
      <nav class="studio-experiments" aria-label="Motion experiments"></nav>
    </aside>
    <div class="studio-main">
      <header class="studio-header">
        <div class="studio-experiment-heading">
          <h3 class="studio-experiment-name"></h3>
          <span class="studio-experiment-kind"></span>
        </div>
        <div class="studio-playback"></div>
      </header>
      <div class="studio-stage" role="img" aria-label="Motion experiment preview"></div>
    </div>`;
  companion.innerHTML = `
    <header class="studio-companion-header">
      <h3 class="studio-wordmark">Motion Studio</h3>
      <div class="studio-playback"></div>
    </header>
    <nav class="studio-experiments" aria-label="Motion experiments"></nav>`;
  const stage = panel.querySelector<HTMLElement>('.studio-stage')!;
  const name = panel.querySelector<HTMLElement>('.studio-experiment-name')!;
  const kind = panel.querySelector<HTMLElement>('.studio-experiment-kind')!;
  const navs = [panel, companion].map(root => root.querySelector<HTMLElement>('.studio-experiments')!);
  const playback = [panel, companion].map(root => root.querySelector<HTMLElement>('.studio-playback')!);
  const buttons: HTMLButtonElement[][] = [];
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
  let lastReveal = -1;
  const retiring = new Set<{ player?: ExperimentPlayer; slot: HTMLElement; timer: number }>();

  function syncControls() {
    const experiment = experiments[selected];
    name.textContent = experiment.name;
    kind.textContent = experiment.kind === 'code' ? 'Code animation' : 'Lottie animation';
    stage.setAttribute('aria-label', `${experiment.name} animation preview`);
    buttons.forEach(list => list.forEach((button, index) => {
      button.setAttribute('aria-pressed', String(index === selected));
    }));
    playButtons.forEach(button => {
      button.textContent = wantsPlayback ? 'Pause' : 'Play';
      button.setAttribute('aria-label', wantsPlayback ? 'Pause animation' : 'Play animation');
      button.disabled = !player;
    });
    replayButtons.forEach(button => { button.disabled = !player; });
  }

  function syncPlayback() {
    if (active && wantsPlayback && !document.hidden) player?.play();
    else player?.pause();
    syncControls();
  }

  function retireCurrent() {
    if (!slot) return;
    player?.pause();
    const former = { player, slot, timer: 0 };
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

  function select(index: number) {
    if (index === selected && slot && !failed) return;
    selected = index;
    // Each experiment has its own playback clock and starts from its first frame.
    // Respect an explicit pause preference when changing experiments.
    syncControls();
    if (active) void loadSelected();
  }

  navs.forEach(nav => {
    const list = experiments.map((experiment, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'studio-experiment';
      button.dataset.experiment = experiment.id;
      button.innerHTML = `<span class="studio-index">${String(index + 1).padStart(2, '0')}</span><span>${experiment.name}</span>`;
      button.setAttribute('aria-label', `${experiment.name} experiment`);
      button.addEventListener('click', () => select(index), { signal });
      nav.append(button);
      return button;
    });
    buttons.push(list);
  });
  playback.forEach(controls => {
    const replay = document.createElement('button');
    replay.type = 'button';
    replay.textContent = 'Replay';
    replay.setAttribute('aria-label', 'Replay animation');
    replay.addEventListener('click', () => {
      player?.replay();
      wantsPlayback = true;
      syncPlayback();
    }, { signal });
    const play = document.createElement('button');
    play.type = 'button';
    play.addEventListener('click', () => { wantsPlayback = !wantsPlayback; syncPlayback(); }, { signal });
    controls.append(replay, play);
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
    for (const element of [navs[0], playback[0]]) {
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

  function setReveal(progress: number) {
    if (progress === lastReveal) return;
    lastReveal = progress;
    // The surface, controls, and artwork reveal in that order. Scroll reversal
    // uses these same values, so every entrance reverses without a separate tween.
    panel.style.opacity = String(smooth(progress, 0, .25));
    const sidebarTitle = panel.querySelector<HTMLElement>('.studio-wordmark')!;
    sidebarTitle.style.opacity = String(smooth(progress, .12, .34));
    for (const [index, button] of buttons[0].entries()) {
      const amount = smooth(progress, .20 + index * .046, .40 + index * .046);
      button.style.opacity = String(amount);
      button.style.transform = `translateY(${(1 - amount) * 5}px)`;
    }
    const header = panel.querySelector<HTMLElement>('.studio-header')!;
    header.style.opacity = String(smooth(progress, .38, .64));
    stage.style.opacity = String(smooth(progress, .58, .93));
    revealed = progress >= .92;
    syncAccess();
    setActive(progress > .60);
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
  setReveal(0);
  return { panel, companion, setReveal, setCompactControls };
}

// The visible material of the monitor was projected from the final Blender
// camera. The top is slightly narrower because the physical panel tilts.
const face = {
  topLeft: .102183, topRight: .897818,
  bottomLeft: .094709, bottomRight: .905291,
  top: .202584, bottom: .802557,
};

export function mountMotionStudio(visual: HTMLElement, video: HTMLVideoElement, signal: AbortSignal,
  galleryFrame: number, lastFrame: number) {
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
  const studio = createStudio(signal);
  screen.append(studio.panel);
  layer.append(intro, screen, studio.companion);
  visual.append(layer);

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
    studio.setCompactControls(bottomWidth < 620 && room >= 154);
    studio.companion.style.top = `${companionTop}px`;
  }

  function refresh() {
    const visibleIntro = presented >= galleryFrame && approach > 0 && approach < .73;
    const progress = presented === lastFrame ? reveal : 0;
    if ((visibleIntro && intro.hidden) || (progress > 0 && screen.hidden)) layout();
    if (intro.hidden === visibleIntro) intro.hidden = !visibleIntro;
    if (visibleIntro) {
      const entrance = smooth(approach, .015, .19);
      const exit = smooth(approach, .29, .73);
      const opacity = entrance * (1 - smooth(approach, .48, .72));
      intro.style.setProperty('--intro-veil', String(opacity * .8));
      headline.style.opacity = String(opacity);
      const height = headline.offsetHeight;
      const travel = intro.clientHeight / 2 + height;
      headline.style.transform = `translateY(${(1 - entrance) * height * .22 - exit * travel}px)`;
    }
    if (screen.hidden !== (progress <= 0)) screen.hidden = progress <= 0;
    studio.setReveal(progress);
  }

  const observer = new ResizeObserver(layout);
  observer.observe(visual);
  observer.observe(video);
  signal.addEventListener('abort', () => { observer.disconnect(); layer.remove(); }, { once: true });
  layout();
  return {
    update(value: number, amount: number) { approach = value; reveal = amount; refresh(); },
    present(frame: number) { presented = frame; refresh(); },
  };
}

export function mountStaticMotionStudio(after: HTMLElement, signal: AbortSignal) {
  const section = document.createElement('section');
  section.className = 'motion-studio-static';
  const studio = createStudio(signal, true);
  section.append(studio.panel);
  after.after(section);
  studio.setReveal(1);
  signal.addEventListener('abort', () => section.remove(), { once: true });
}
