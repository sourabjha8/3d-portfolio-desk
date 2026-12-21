import { compactQuery } from '../animations/mobileCamera';
import '../styles/mobileHero.css';

export function enableMobileMenu() {
  const compact = matchMedia(compactQuery);
  const nav = document.querySelector<HTMLElement>('.hero-nav')!;
  const links = nav.querySelector<HTMLElement>('.hero-links')!;
  const button = document.createElement('button');
  button.className = 'hero-menu';
  button.type = 'button';
  button.setAttribute('aria-label', 'Navigation menu');
  button.setAttribute('aria-controls', 'hero-links');
  button.innerHTML = '<span></span><span></span>';

  function close() {
    button.setAttribute('aria-expanded', 'false');
  }
  const isOpen = () => button.getAttribute('aria-expanded') === 'true';
  button.addEventListener('click', () => button.setAttribute('aria-expanded', String(!isOpen())));
  function dismiss(event: Event) {
    if (isOpen() && event.target instanceof Node && !button.contains(event.target) && !links.contains(event.target)) close();
  }

  let events: AbortController | undefined;
  function sync() {
    events?.abort();
    close();
    if (!compact.matches) {
      button.remove();
      links.removeAttribute('id');
      return;
    }
    links.id = 'hero-links';
    links.before(button);
    events = new AbortController();
    const { signal } = events;
    nav.addEventListener('keydown', event => {
      if (event.key === 'Escape' && isOpen()) {
        close();
        button.focus({ preventScroll: true });
      }
    }, { signal });
    nav.addEventListener('click', event => {
      if (event.target instanceof Element && event.target.closest('a')) close();
    }, { signal });
    document.addEventListener('pointerdown', dismiss, { signal });
    document.addEventListener('focusin', dismiss, { signal });
    window.addEventListener('scroll', () => { if (isOpen()) close(); }, { passive: true, signal });
  }
  sync();
  compact.addEventListener('change', sync);
}
