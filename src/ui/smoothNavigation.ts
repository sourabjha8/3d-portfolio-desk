import type Lenis from 'lenis';

export function enableSmoothNavigation(getScroll: () => Lenis | undefined, workPosition?: () => number | undefined): void {
  document.addEventListener('click', event => {
    const lenis = getScroll();
    if (event.defaultPrevented || event.button !== 0 || event.altKey ||
        event.ctrlKey || event.metaKey || event.shiftKey || !lenis ||
        !(event.target instanceof Element)) return;

    const link = event.target.closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const target = document.getElementById(link.hash.slice(1));
    const scroller = document.scrollingElement;
    if (!target || !scroller) return;

    const y = Math.max(0, Math.min(scroller.scrollHeight - scroller.clientHeight,
      (target.id === 'selected-work' ? workPosition?.() : undefined) ??
      target.getBoundingClientRect().top + window.scrollY));

    event.preventDefault();
    if (window.location.hash !== link.hash) window.history.pushState(null, '', link.hash);
    // The pinned study is visibility:hidden until the scroll reaches its label.
    if (target.id === 'selected-work') {
      lenis.scrollTo(y, {
        onComplete: () => {
          if (document.activeElement === link) target.focus({ preventScroll: true });
        },
      });
    } else {
      target.focus({ preventScroll: true });
      lenis.scrollTo(y);
    }
  });
}
