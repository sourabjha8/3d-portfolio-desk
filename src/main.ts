import './styles/main.css';
import './styles/hero.css';
import 'lenis/dist/lenis.css';
import { enableHeroExpansion } from './animations/heroExpansion';
import { enableSmoothNavigation } from './ui/smoothNavigation';
import { enableSmoothScroll } from './animations/smoothScroll';
import { mountWorkspaceMedia } from './workspace/workspaceMedia';
import { mountDesignerCanvas } from './workspace/designerCanvas';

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
  const lastFrame = 324;
  const media = mountWorkspaceMedia(visual, hero, [{
    media: 'all',
    motion: {
      kind: 'video', type: 'video/mp4',
      src: `${import.meta.env.BASE_URL}workspace/workbench-focus.mp4`,
      frames: { count: lastFrame + 1, rate: 48 },
    },
  }]);
  const showCanvas = mountDesignerCanvas(visual);
  enableHeroExpansion((_expansion, dispersal, entryProgress, descent, focus) => {
    const position = entryProgress * fullSizeFrame
      + dispersal * (weightlessnessEndFrame - fullSizeFrame)
      + descent * (descentEndFrame - weightlessnessEndFrame)
      + focus * (lastFrame - descentEndFrame);
    media.seek(position / lastFrame);
    const framingProgress = focus ** 3 * (10 + focus * (-15 + 6 * focus));
    visual.toggleAttribute('data-workbench-focus', focus > 0);
    visual.style.setProperty('--workbench-framing', String(framingProgress));
    // Use the same frame rounding as video playback so a fractional scroll endpoint can still reveal the study.
    showCanvas(Math.round(position) === lastFrame);
  }, 1.08, 1.15, 0.64);
  enableSmoothNavigation(enableSmoothScroll());
}
