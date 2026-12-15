import { WorkspaceApp } from '../app/WorkspaceApp';
import { enableHeroExpansion } from '../animations/heroExpansion';
import { enableSmoothScroll } from '../animations/smoothScroll';
import { enableSmoothNavigation } from '../ui/smoothNavigation';

export function startWebglExperiment(visual: HTMLElement, sceneOnly: boolean): void {
  const scene = document.querySelector<HTMLTemplateElement>('#webgl-workspace-template');
  const overlay = document.querySelector<HTMLTemplateElement>('#webgl-overlay-template');
  const shell = visual.closest('#viewport-shell');
  if (!scene || !overlay || !shell) throw new Error('Missing WebGL experiment mount');

  document.body.classList.toggle('scene-only', sceneOnly);
  visual.replaceChildren(scene.content.cloneNode(true));
  shell.append(overlay.content.cloneNode(true));
  const app = new WorkspaceApp();
  if (!sceneOnly) {
    enableHeroExpansion((expansion, dispersal) => app.setHeroScroll(expansion, dispersal));
    enableSmoothNavigation(enableSmoothScroll());
  }
  void app.start();
}
