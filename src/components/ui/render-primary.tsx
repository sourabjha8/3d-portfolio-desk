import { createRoot } from 'react-dom/client';
import { ShinyButton } from './shiny-button';

export function renderPrimary(slot: HTMLElement, link: HTMLAnchorElement, signal?: AbortSignal) {
  const root = createRoot(slot);
  signal?.addEventListener('abort', () => root.unmount(), { once: true });
  root.render(<ShinyButton href={link.href} label={link.textContent!}
    target={link.target || undefined} rel={link.rel || undefined}
    aria-label={link.getAttribute('aria-label') ?? undefined}
    size={link.dataset.size === 'compact' ? 'compact' : 'standard'}
    icon={<svg viewBox="0 0 20 20"><path d="M4 16 16 4M5 4h11v11" fill="none"
      stroke="currentColor" strokeWidth="1.55" /></svg>} />);
}
