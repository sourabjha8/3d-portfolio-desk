import { enhancePrimary } from '@/components/ui/primary-link';
import { mountFilmEdges } from './workspace/filmEdges';
import { mountPaper } from './workspace/paper';
import { appendBeyondScreen, storyFrames, journeyFrames, finaleFrames, applicationTiming } from './animations/beyondScreen';
import { experiments } from './workspace/studioExperiments';
import { frameMobileCamera } from './animations/mobileCamera';
import { enableMobileMenu } from './ui/mobileMenu';
import 'lenis/dist/lenis.css';
import { enableHeroExpansion } from './animations/heroExpansion';
import { enableSmoothNavigation } from './ui/smoothNavigation';
import { enableSmoothScroll } from './animations/smoothScroll';
import { mountWorkspaceMedia } from './workspace/workspaceMedia';
import scrubMovie from './media/full-circle.mp4?url';
import type { WorkspacePreloader } from './workspace/preloader';
import { mountDesignerCanvas } from './workspace/designerCanvas';
import { appendBeyondWorkbench, beyondFrames, workbenchFrame } from './animations/beyondWorkbench';
import { appendMonitorShowcase, monitorFrames } from './animations/monitorShowcase';

export function startPortfolio(preloader?: WorkspacePreloader) {
  const params = new URLSearchParams(location.search);
  const sceneOnly = params.get('view') === 'scene' || params.get('aspect') === '16x9';
  const visual = document.querySelector<HTMLElement>('.canvas-visual');
  const hero = document.getElementById('top');
  if (visual && hero) {
    if (!sceneOnly) {
      enableMobileMenu();
      mountPaper(hero.querySelector<HTMLElement>('.hero-copy')!, 'hero');
      const resume = document.querySelector<HTMLElement>('.nav-resume')!;
      enhancePrimary(resume, resume.querySelector('a')!);
    }
    if (sceneOnly || params.get('workspace') === 'webgl') {
      // Explicit opt-in keeps the scene diagnostics and the live hero experiment recoverable.
      void import('./workspace/webglExperiment').then(({ startWebglExperiment }) => {
        startWebglExperiment(visual, sceneOnly);
      }).catch(error => {
        console.error('Unable to load the WebGL experiment', error);
        startOfflineHero(visual, hero);
      });
    } else {
      startOfflineHero(visual, hero, preloader);
    }
  } else {
    preloader?.finish();
  }
}

function startOfflineHero(visual: HTMLElement, hero: HTMLElement, preloader?: WorkspacePreloader): void {
  const progress = document.querySelector<HTMLElement>('.nav-progress')!;
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('.hero-links a'));
  const sections = [
    ['selected-work', 'vitto-money', -.4],
    ['motion-studio', 'monitor-arrival', 0],
    ['about-me', 'about-me', 0],
    ['experience', 'journey', 1.06],
    ['contact', 'contact', 0],
  ] as const;
  let active = '';
  function updateNavigation(timeline: GSAPTimeline) {
    progress.style.setProperty('--progress', String(timeline.progress()));
    let current = '';
    for (const [id, label, offset] of sections) {
      if (timeline.time() >= timeline.labels[label] + offset) current = id;
    }
    if (active === current) return;
    active = current;
    for (const link of links) {
      if (link.hash === '#' + current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }

  const fullSizeFrame = 48;
  const weightlessnessEndFrame = 144;
  const descentEndFrame = 264;
  const departure = { progress: 0 };
  const monitor = { progress: 0, reveal: 0, master: 0 };
  const galleryFrame = workbenchFrame + beyondFrames;
  const monitorFrame = galleryFrame + monitorFrames;
  const story = { minimize: 0, typing: 0, close: 0, travel: 0, wall: 0, reveal: 0, departure: 0, home: 0, contact: 0 };
  const lastFrame = monitorFrame + storyFrames + journeyFrames + finaleFrames;
  let compact = false;
  let journey: GSAPTimeline | undefined;
  const getScroll = enableSmoothScroll(() => {
    if (compact || !journey?.scrollTrigger) return;
    return {
      start: journey.scrollTrigger.labelToScroll('motion-studio'),
      end: journey.scrollTrigger.labelToScroll('motion-studio-end'),
      steps: experiments.length,
    };
  });
  if (preloader) {
    getScroll()?.stop();
    void preloader.released.then(() => getScroll()?.start());
  }
  let tablet: ReturnType<typeof import('./workspace/tabletMotion').mountTablet>;
  let studio: ReturnType<typeof import('./workspace/motionStudio').mountMotionStudio> | undefined;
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
      src: scrubMovie,
      preloader,
      frames: { count: lastFrame + 1, rate: 48 },
      async onMount(video, signal) {
        mountFilmEdges(video, signal);
        const [{ mountTablet }, { mountMotionStudio }] = await Promise.all([
          import('./workspace/tabletMotion'), import('./workspace/motionStudio'),
        ]);
        if (signal.aborted) return;
        const currentStudio = mountMotionStudio(visual, video, signal, galleryFrame, monitorFrame, story);
        studio = currentStudio;
        tablet = mountTablet(visual, video, signal, studies.display, getScroll, currentStudio.present);
        currentStudio.update(monitor.progress, monitor.reveal, monitor.master);
        tablet?.seek(position);
        signal.addEventListener('abort', () => { tablet = undefined; studio = undefined; }, {once: true});
        await Promise.all([tablet?.ready, currentStudio.ready]);
      },
    },
  }], preloader);
  enableHeroExpansion((_expansion, dispersal, entryProgress, descent, focus) => {
    if (journey) updateNavigation(journey);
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
    visual.style.setProperty('--film-departure', String(departure.progress));
    visual.toggleAttribute('data-workbench-focus', focus > 0);
    visual.style.setProperty('--workbench-framing', String(framingProgress));
    if (compact) frameMobileCamera(visual, framingProgress, departure.progress, monitor.progress, story);
  }, 1.08, 1.15, 0.64, (timeline, mobile) => {
    compact = mobile;
    studies.append(timeline, compact);
    appendBeyondWorkbench(timeline, studies.canvas, departure);
    journey = timeline;
    appendMonitorShowcase(timeline, monitor);
    appendBeyondScreen(timeline, story, compact);
    if (compact) timeline.addLabel('letter-dock', 'beyond-the-screen+=' + applicationTiming.switchWindows / 2);
    timeline.addLabel('contact-readable', timeline.duration() - .1);
  });
  enableSmoothNavigation(getScroll, id => {
    // The desk appears twice. Minimize the phone letter into the dock
    // between the windows, without rewinding through the whole player.
    if (compact && id === 'monitor-home' && journey && journey.time() >= journey.labels['about-me']) {
      return journey.scrollTrigger?.labelToScroll('letter-dock');
    }
    if (id === 'workspace' || id === 'monitor-home' || id === 'motion-studio') return journey?.scrollTrigger?.labelToScroll(id);
    if (id === 'contact') return journey?.scrollTrigger?.labelToScroll('contact-readable');
    if (id === 'about-me') return journey?.scrollTrigger?.labelToScroll('about-readable');
    if (id === 'experience') return journey?.scrollTrigger?.labelToScroll('experience-readable');
    if (id === 'vitto-money' || id === 'calmify') return journey?.scrollTrigger?.labelToScroll(id);
    if (id === 'selected-work') return journey?.scrollTrigger?.labelToScroll('vitto-money');
  });
}
