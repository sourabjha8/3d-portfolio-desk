import { projects, type Project } from './projects';
import '../styles/designerCanvas.css';

function createStudy(project: Project, showExample: boolean) {
  const article = document.createElement('article');
  article.className = 'study';
  article.dataset.project = project.id;
  if (!project.name) return article;

  const copy = document.createElement('div');
  copy.className = 'study-copy';
  const addText = (tag: string, content?: string) => {
    if (!content) return;
    const element = document.createElement(tag);
    element.textContent = content;
    copy.append(element);
  };
  const label = document.createElement('header');
  label.textContent = [project.category, ...(project.tags ?? [])].filter(Boolean).join(' / ');
  if (label.textContent) copy.append(label);
  addText('h2', project.name);
  addText('h3', project.headline);
  addText('p', project.description);
  addText('p', [project.role, project.contribution].filter(Boolean).join(' · '));
  const footer = document.createElement('footer');
  const metrics = project.metrics?.slice(0, 2) ?? [];
  if (import.meta.env.DEV && showExample && !metrics.length) {
    metrics.push({ value: '20%', label: 'Increase in onboarding (demo)' });
  }

  const destination = project.caseStudyUrl ?? project.thumbnail?.src;
  if (destination) {
    const link = document.createElement('a');
    link.href = destination;
    link.textContent = 'Read';
    link.target = '_blank';
    link.rel = 'noopener';
    link.setAttribute('aria-label', `Read ${project.name} ${project.caseStudyUrl ? 'case study' : 'preview'} (opens in a new tab)`);
    footer.append(link);
  }
  for (const metric of metrics) {
    const result = document.createElement('div');
    result.className = 'study-metric';
    const value = document.createElement('strong');
    value.textContent = metric.value;
    result.append(value, metric.label);
    footer.append(result);
  }
  if (footer.childElementCount) copy.append(footer);
  const surface = document.createElement('div');
  surface.className = 'study-surface';
  for (const visual of [project.thumbnail, ...(project.supporting ?? [])]) {
    if (!visual) continue;
    const image = document.createElement('img');
    image.src = visual.src;
    image.alt = visual.alt;
    image.decoding = 'async';
    surface.append(image);
  }
  const interactions = document.createElement('div');
  interactions.className = 'study-interactions';
  article.append(copy, surface, interactions);
  return article;
}

export function mountDesignerCanvas(visual: HTMLElement) {
  const preview = import.meta.env.DEV && new URLSearchParams(location.search).get('project');
  const index = Math.max(0, projects.findIndex(project => project.id === preview));
  const canvas = document.createElement('section');
  canvas.className = 'designer-canvas';
  canvas.setAttribute('aria-label', 'Selected work');
  const backdrop = document.createElement('img');
  backdrop.className = 'designer-canvas-backdrop';
  backdrop.alt = '';
  backdrop.decoding = 'async';
  backdrop.fetchPriority = 'low';
  backdrop.addEventListener('load', () => canvas.classList.add('designer-canvas--ready'), { once: true });
  backdrop.src = `${import.meta.env.BASE_URL}projects/workbench.png`;
  canvas.append(backdrop, createStudy(projects[index], preview === 'vitto-money'));
  canvas.hidden = true;
  visual.append(canvas);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const track = visual.closest('.hero-scroll')!;
  let atEnd = false;
  function sync() {
    const standalone = reduced.matches;
    if (standalone && canvas.parentElement === visual) track.after(canvas);
    if (!standalone && canvas.parentElement !== visual) visual.append(canvas);
    // The authored final frame is also available as a still, so seeking can't hold up the study.
    canvas.hidden = !standalone && !atEnd;
  }
  reduced.addEventListener('change', sync);
  sync();

  if (import.meta.env.DEV && preview) {
    window.addEventListener('load', () => requestAnimationFrame(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    }), { once: true });
  }
  return (focused: boolean) => {
    if (atEnd === focused) return;
    atEnd = focused;
    sync();
  };
}
