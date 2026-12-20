import './styles/main.css';
import { appendBeyondScreen, storyFrames, journeyFrames, finaleFrames } from './animations/beyondScreen';
import './styles/hero.css';
import 'lenis/dist/lenis.css';
import { enableHeroExpansion } from './animations/heroExpansion';
import { enableSmoothNavigation } from './ui/smoothNavigation';
import { enableSmoothScroll } from './animations/smoothScroll';
import { mountWorkspaceMedia } from './workspace/workspaceMedia';
import { mountDesignerCanvas } from './workspace/designerCanvas';
import { appendBeyondWorkbench, beyondFrames, workbenchFrame } from './animations/beyondWorkbench';
import { appendMonitorShowcase, monitorFrames, monitorTiming } from './animations/monitorShowcase';

const params = new URLSearchParams(location.search);
const sceneOnly = params.get('view') === 'scene' || params.get('aspect') === '16x9';
const visual = document.querySelector<HTMLElement>('.canvas-visual');
const hero = document.getElementById('top');
if (visual && hero) {
  if (sceneOnly || params.get('workspace') === 'webgl') {
    // Explicit opt-in keeps the scene diagnostics and the live hero experiment recoverable.
    void import('./workspace/webglExperiment').then(({ startWebglExperiment }) => {
      startWebglExperiment(visual, sceneOnly);
    }).catch(error => {
      console.error('Unable to load the WebGL experiment', error);
      startOfflineHero(visual, hero);
    });
  } else {
    startOfflineHero(visual, hero);
  }
}

function startOfflineHero(visual: HTMLElement, hero: HTMLElement): void {
  const fullSizeFrame = 48;
  const weightlessnessEndFrame = 144;
  const descentEndFrame = 264;
  const departure = { progress: 0 };
  const monitor = { progress: 0, reveal: 0, master: 0 };
  const galleryFrame = workbenchFrame + beyondFrames;
  const monitorFrame = galleryFrame + monitorFrames;
  const story = { minimize: 0, typing: 0, close: 0, travel: 0, wall: 0, reveal: 0, departure: 0, home: 0, contact: 0 };
  const lastFrame = monitorFrame + storyFrames + journeyFrames + finaleFrames;
  const getScroll = enableSmoothScroll();
  let tablet: ReturnType<typeof import('./workspace/tabletMotion').mountTablet>;
  let studio: ReturnType<typeof import('./workspace/motionStudio').mountMotionStudio> | undefined;
  let journey: GSAPTimeline | undefined;
  function seekStudio(progress: number) {
    const trigger = journey?.scrollTrigger;
    if (!journey || !trigger) return;
    const time = journey.labels['motion-studio'] + progress * monitorTiming.master;
    const y = trigger.start + (trigger.end - trigger.start) * time / journey.duration();
    const scroll = getScroll();
    if (scroll) scroll.scrollTo(y, { immediate: true });
    else window.scrollTo(0, y);
  }
  const studies = mountDesignerCanvas(visual, () => tablet?.updateDisplay());
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let staticGallery: AbortController | undefined;
  async function syncReducedGallery() {
    staticGallery?.abort();
    if (!reduced.matches) return;
    const controller = new AbortController();
    staticGallery = controller;
    const [{ mountReducedMotionCards }, { mountStaticMotionStudio }] = await Promise.all([
      import('./workspace/reducedMotionCards'), import('./workspace/motionStudio'),
    ]);
    if (controller.signal.aborted) return;
    const gallery = mountReducedMotionCards(studies.canvas, controller.signal);
    mountStaticMotionStudio(gallery ?? studies.canvas, controller.signal);
  }
  reduced.addEventListener('change', () => void syncReducedGallery());
  void syncReducedGallery();
  let position = 0;
  const media = mountWorkspaceMedia(visual, hero, [{
    media: 'all',
    motion: {
      kind: 'video', type: 'video/mp4',
      src: `${import.meta.env.BASE_URL}workspace/full-circle.mp4`,
      frames: { count: lastFrame + 1, rate: 48 },
      async onMount(video, signal) {
        const [{ mountTablet }, { mountMotionStudio }] = await Promise.all([
          import('./workspace/tabletMotion'), import('./workspace/motionStudio'),
        ]);
        if (signal.aborted) return;
        const currentStudio = mountMotionStudio(visual, video, signal, galleryFrame, monitorFrame, seekStudio, story);
        studio = currentStudio;
        tablet = mountTablet(visual, video, signal, studies.display, getScroll, currentStudio.present);
        currentStudio.update(monitor.progress, monitor.reveal, monitor.master);
        tablet?.seek(position);
        signal.addEventListener('abort', () => { tablet = undefined; studio = undefined; }, {once: true});
      },
    },
  }]);
  enableHeroExpansion((_expansion, dispersal, entryProgress, descent, focus) => {
    if (tablet?.interactionLocked) return;
    position = entryProgress * fullSizeFrame
      + dispersal * (weightlessnessEndFrame - fullSizeFrame)
      + descent * (descentEndFrame - weightlessnessEndFrame)
      + focus * (workbenchFrame - descentEndFrame)
      + departure.progress * beyondFrames
      + monitor.progress * monitorFrames
      + story.travel * storyFrames
      + story.wall * journeyFrames
      + story.home * finaleFrames;
    media.seek(position / lastFrame);
    tablet?.seek(position);
    studio?.update(monitor.progress, monitor.reveal, monitor.master);
    const framingProgress = focus ** 3 * (10 + focus * (-15 + 6 * focus));
    visual.toggleAttribute('data-workbench-focus', focus > 0);
    visual.style.setProperty('--workbench-framing', String(framingProgress));
  }, 1.08, 1.15, 0.64, timeline => {
    studies.append(timeline);
    appendBeyondWorkbench(timeline, studies.canvas, departure);
    journey = timeline;
    appendMonitorShowcase(timeline, monitor);
    appendBeyondScreen(timeline, story);
  });
  enableSmoothNavigation(getScroll, () => journey?.scrollTrigger?.labelToScroll('vitto-money'));
}
