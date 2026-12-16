import './styles/main.css';
import './styles/hero.css';
import 'lenis/dist/lenis.css';
import { enableHeroExpansion } from './animations/heroExpansion';
import { enableSmoothNavigation } from './ui/smoothNavigation';
import { enableSmoothScroll } from './animations/smoothScroll';
import { mountWorkspaceMedia } from './workspace/workspaceMedia';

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
  const lastFrame = 264;
  const media = mountWorkspaceMedia(visual, hero, [{
    media: 'all',
    motion: {
      kind: 'video', type: 'video/mp4',
      src: `${import.meta.env.BASE_URL}workspace/cinematic-descent.mp4`,
      frames: { count: lastFrame + 1, rate: 48 },
    },
  }]);
  enableHeroExpansion((_expansion, dispersal, entryProgress, descent) => {
    const position = entryProgress * fullSizeFrame
      + dispersal * (weightlessnessEndFrame - fullSizeFrame)
      + descent * (lastFrame - weightlessnessEndFrame);
    media.seek(position / lastFrame);
  }, 1.08, 1.15);
  enableSmoothNavigation(enableSmoothScroll());
}
