import { compactQuery } from '../animations/mobileCamera';
import './mobileWindows.css';

// Keep one player, one editor and one set of media listeners across rotations.
export function mobileWindows(panel: HTMLElement, signal: AbortSignal, refresh: () => void,
  screen?: HTMLElement, layer?: HTMLElement) {
  const compact = matchMedia(compactQuery);
  const editor = screen?.querySelector<HTMLElement>('.story-editor');
  const windows = document.createElement('div');
  windows.className = 'phone-windows';
  const list = panel.querySelector<HTMLElement>('.studio-index')!;
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'phone-choose';
  toggle.innerHTML = '<span>Choose animation</span> <span aria-hidden="true">⌃</span>';
  toggle.setAttribute('aria-label', 'Choose animation');
  const curtain = document.createElement('button');
  curtain.type = 'button';
  curtain.className = 'phone-curtain';
  curtain.setAttribute('aria-label', 'Close animation list');
  const stage = panel.querySelector<HTMLElement>('.studio-stage')!;
  const expand = panel.querySelector<HTMLButtonElement>('.studio-expand')!;
  function showList(open: boolean) {
    toggle.setAttribute('aria-expanded', String(open));
    panel.toggleAttribute('data-choosing', open);
    stage.inert = expand.inert = open;
    if (open) list.querySelector<HTMLElement>('[aria-pressed=true]')?.focus({ preventScroll: true });
    else if (list.contains(document.activeElement) || document.activeElement === curtain) {
      toggle.focus({ preventScroll: true });
    }
  }
  toggle.addEventListener('click', () => showList(!panel.hasAttribute('data-choosing')), { signal });
  curtain.addEventListener('click', () => showList(false), { signal });
  list.addEventListener('click', e => {
    if (compact.matches && e.target instanceof Element && e.target.closest('button')) showList(false);
  }, { signal });
  panel.addEventListener('keydown', e => {
    if (e.key === 'Escape' && panel.hasAttribute('data-choosing')) showList(false);
  }, { signal });
  const observer = new MutationObserver(() => {
    if (panel.inert && panel.hasAttribute('data-choosing')) showList(false);
  });
  function sync() {
    if (compact.matches) {
      panel.classList.add('phone-player');
      panel.append(toggle, curtain);
      toggle.setAttribute('aria-expanded', 'false');
      observer.observe(panel, { attributes: true, attributeFilter: ['inert'] });
      if (layer && editor) {
        editor.dataset.letter = editor.querySelector('p')!.getAttribute('aria-label')!;
        layer.append(windows);
        windows.append(panel, editor);
      }
    } else {
      if (!panel.classList.contains('phone-player')) return;
      observer.disconnect();
      showList(false);
      toggle.remove();
      curtain.remove();
      panel.classList.remove('phone-player');
      if (screen && editor) {
        delete editor.dataset.letter;
        screen.querySelector('.mac-cursor')!.before(panel, editor);
        windows.remove();
      }
    }
    refresh();
  }
  sync();
  compact.addEventListener('change', sync, { signal });
  signal.addEventListener('abort', () => observer.disconnect(), { once: true });
}
