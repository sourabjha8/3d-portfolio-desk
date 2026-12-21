import { compactQuery, mobileScrollUnit } from './mobileCamera';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function enableHeroExpansion(
  onProgress: (expansion: number, dispersal: number, entryProgress: number, descent: number, focus: number) => void,
  dispersalDuration = 0.78,
  descentDuration = 0,
  focusDuration = 0,
  appendSequence?: (timeline: gsap.core.Timeline, compact: boolean) => void,
): void {
  const track = document.querySelector<HTMLElement>('.hero-scroll');
  const viewport = track?.querySelector<HTMLElement>('.hero-viewport');
  const header = viewport?.querySelector<HTMLElement>('.hero-header');
  const workspace = viewport?.querySelector<HTMLElement>('.hero-workspace');
  if (!track || !viewport || !workspace) return;

  gsap.matchMedia().add({
    motion: '(prefers-reduced-motion: no-preference)',
    compact: compactQuery,
  }, context => {
    if (!context.conditions?.motion) return;
    const compact = !!context.conditions.compact;
    // Keep the opening reveal at its original 1.12 viewport lengths.
    const entryDuration = compact ? 1.12 / mobileScrollUnit : 0.42;
    track.classList.add('hero-scroll--active');

    // Use the resting container as the starting edge of the reveal.
    const measure = () => {
      const top = workspace.getBoundingClientRect().top - viewport.getBoundingClientRect().top;
      workspace.style.setProperty('--workspace-top', `${top}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(workspace);

    const syncText = (trigger: ScrollTrigger) => {
      const distance = gsap.utils.clamp(0, trigger.end - trigger.start, trigger.scroll() - trigger.start);
      workspace.toggleAttribute('data-explored', distance > 36);
      viewport.style.setProperty('--hero-text-scroll', `${-distance}px`);
    };

    const scene = { expansion: 0, dispersal: 0, descent: 0, focus: 0 };
    const timeline = gsap.timeline({
      onUpdate: function (this: gsap.core.Timeline) {
        header?.toggleAttribute('data-pinned', scene.expansion >= .985);
        workspace.style.setProperty('--workspace-expansion', String(scene.expansion));
        onProgress(scene.expansion, scene.dispersal, Math.min(1, this.time() / entryDuration), scene.descent, scene.focus);
      },
      scrollTrigger: {
        trigger: track,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
        onUpdate: syncText,
        onRefresh: trigger => {
          measure();
          syncText(trigger);
        },
      },
    })
      .to(scene, { expansion: 1, duration: entryDuration, ease: 'sine.inOut' })
      .addLabel('workspace')
      .to(scene, { dispersal: 1, duration: dispersalDuration, ease: 'none' });
    if (descentDuration > 0) {
      timeline.to(scene, { descent: 1, duration: descentDuration, ease: 'none' });
    }
    if (focusDuration > 0) {
      timeline.to(scene, { focus: 1, duration: focusDuration, ease: 'none' });
    }
    appendSequence?.(timeline, compact);
    if (compact) track.style.setProperty('--mobile-unit', mobileScrollUnit * 100 + 'svh');
    track.style.setProperty('--hero-scroll-timeline-scale', String(timeline.duration()));

    return () => {
      observer.disconnect();
      workspace.removeAttribute('data-explored');
      header?.removeAttribute('data-pinned');
      track.classList.remove('hero-scroll--active');
      track.style.removeProperty('--hero-scroll-timeline-scale');
      if (compact) track.style.removeProperty('--mobile-unit');
      workspace.style.removeProperty('--workspace-top');
      workspace.style.removeProperty('--workspace-expansion');
      viewport.style.removeProperty('--hero-text-scroll');
      onProgress(0, 0, 0, 0, 0);
    };
  });
}
