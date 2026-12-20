import { primaryLink } from '@/components/ui/primary-link';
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

  if (project.caseStudyUrl) {
    footer.append(primaryLink('Read case study', project.caseStudyUrl, project.name));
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

export function mountDesignerCanvas(visual: HTMLElement, invalidate: () => void) {
  const preview = import.meta.env.DEV && new URLSearchParams(location.search).get('project');
  const canvas = document.createElement('section');
  canvas.id = 'selected-work';
  canvas.tabIndex = -1;
  canvas.className = 'designer-canvas';
  canvas.setAttribute('aria-label', 'Selected work');
  const studies = projects
    .filter(project => project.name || project.id === preview)
    .map(project => createStudy(project, preview === project.id && preview === 'vitto-money'));
  const pages = studies.map(study => {
    const page = document.createElement('div');
    page.className = 'study-page';
    page.append(study);
    return page;
  });
  canvas.append(...pages);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const track = visual.closest('.hero-scroll')!;
  function placeCanvas() {
    if (reduced.matches) track.after(canvas);
    else visual.append(canvas);
  }
  reduced.addEventListener('change', placeCanvas);
  placeCanvas();

  // One reusable texture at the supplied artwork resolution. Preserve the entire
  // thumbnail, extending its solid outer edges to the wider tablet aspect.
  const display = document.createElement('canvas');
  display.height = 329;
  display.width = 578;
  const ctx = display.getContext('2d')!;
  const images = studies.map(study => study.querySelector<HTMLImageElement>('.study-surface img'));
  const slide = { position: 0 };
  let lastPixel = 0;
  function paint(force = false) {
    const { width, height } = display;
    const pixel = Math.round(slide.position * height);
    if (!force && lastPixel === pixel) return;
    lastPixel = pixel;
    ctx.clearRect(0, 0, width, height);
    images.forEach((image, index) => {
      const y = (index+1)*height - pixel;
      if (!image?.naturalWidth || Math.abs(y) >= height) return;
      const w = Math.round(image.naturalWidth * height / image.naturalHeight);
      const x = Math.round((width-w)/2);
      if (x > 0) {
        ctx.drawImage(image,0,0,1,image.naturalHeight,0,y,x,height);
        ctx.drawImage(image,image.naturalWidth-1,0,1,image.naturalHeight,x+w,y,width-x-w,height);
      }
      ctx.drawImage(image,x,y,w,height);
    });
    display.toggleAttribute('data-active', pixel > 0);
    invalidate();
  }
  for (const image of images) image?.addEventListener('load', () => paint(true), {once:true});

  function append(timeline: GSAPTimeline) {
    let start = timeline.duration();
    slide.position = 0;
    paint();
    timeline.fromTo(canvas, { autoAlpha: 0 }, { autoAlpha: 1, duration: .06 }, start);
    for (const [index, study] of studies.entries()) {
      const rows = study.querySelectorAll('.study-copy > *');
      timeline.to(slide, {
        position: index + 1, duration: .45, ease: 'power2.out', onUpdate: () => paint(),
      }, start);
      timeline.fromTo(study, { autoAlpha: 0 }, { autoAlpha: 1, duration: .12 }, start);
      if (rows.length) {
        timeline.fromTo(rows, { autoAlpha: 0, y: -12 },
          { autoAlpha: 1, y: 0, stagger: { amount: .14 }, duration: .23, ease: 'power2.out' }, start + .06);
      }
      // The pinned canvas intersects the viewport even when GSAP hides a study.
      timeline.set(study, { '--section-play': 'running' }, start + .29);
      timeline.set(study, { '--section-play': 'paused' }, start + (study === studies.at(-1) ? .51 : .67));
      timeline.addLabel(study.dataset.project!, start + .5);
      if (study === studies.at(-1)) break;

      const exit = start + .61;
      if (rows.length) {
        timeline.to(rows, { autoAlpha: 0, stagger: { amount: .1 }, duration: .14, ease: 'power1.out' }, exit);
      }
      timeline.to(study, { autoAlpha: 0, duration: .12 }, exit + .13);
      start = exit + .08;
    }
    // Leave a short settled endpoint even when scroll positions round down.
    timeline.to({}, { duration: .06 }, start + .45);

    if (import.meta.env.DEV && preview && preview in timeline.labels) {
      window.addEventListener('load', () => requestAnimationFrame(() => {
        const trigger = timeline.scrollTrigger;
        if (trigger) window.scrollTo(0, trigger.labelToScroll(preview));
      }), { once: true });
    }
  }
  return { display, append, canvas };
}
