import type Lenis from 'lenis';

export function enableSmoothNavigation(getScroll: () => Lenis | undefined, sectionPosition?: (id: string) => number | undefined): void {
  // Resolve shared links against the scroll timeline once its labels exist.
  function restoreSection() {
    const id = location.hash.slice(1);
    const position = id === 'app' ? 0 : sectionPosition?.(id);
    if (position !== undefined) getScroll()?.scrollTo(position, { immediate: true });
  }
  if (document.readyState === 'complete') requestAnimationFrame(restoreSection);
  else window.addEventListener('load', () => requestAnimationFrame(restoreSection), { once: true });
  window.addEventListener('hashchange', restoreSection);

  document.addEventListener('click', event => {
    const lenis = getScroll();
    if (event.defaultPrevented || event.button !== 0 || event.altKey ||
        event.ctrlKey || event.metaKey || event.shiftKey || !lenis ||
        !(event.target instanceof Element)) return;

    const link = event.target.closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const id = link.hash.slice(1);
    const target = document.getElementById(id);
    const position = sectionPosition?.(id);
    const scroller = document.scrollingElement;
    if ((!target && position === undefined) || !scroller) return;

    const y = Math.max(0, Math.min(scroller.scrollHeight - scroller.clientHeight,
      position ??
      target!.getBoundingClientRect().top + window.scrollY));

    event.preventDefault();
    if (window.location.hash !== link.hash) window.history.pushState(null, '', link.hash);
    // Pinned content becomes visible only after the timeline reaches its label.
    if (position !== undefined) {
      lenis.scrollTo(y, {
        onComplete: () => {
          if (document.activeElement === link) document.getElementById(id)?.focus({ preventScroll: true });
        },
      });
    } else {
      target!.focus({ preventScroll: true });
      lenis.scrollTo(y);
    }
  });
}
