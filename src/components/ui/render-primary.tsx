import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ShinyButton } from './shiny-button';

export function renderPrimary(slot: HTMLElement, link: HTMLAnchorElement, signal?: AbortSignal) {
  const root = createRoot(slot);
  signal?.addEventListener('abort', () => root.unmount(), { once: true });
  root.render(<ShinyButton className={link.classList.contains('ui-outline') ? 'ui-outline' : ''} href={link.href} label={link.textContent!}
    target={link.target || undefined} rel={link.rel || undefined}
    aria-label={link.getAttribute('aria-label') ?? undefined}
    size={link.dataset.size === 'compact' ? 'compact' : 'standard'}
    icon={<svg viewBox="0 0 20 20"><path d="M4 16 16 4M5 4h11v11" fill="none"
      stroke="currentColor" strokeWidth="1.55" /></svg>} />);
}

function CopyEmail({ email }: { email: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const pending = useRef(false);
  useEffect(() => {
    if (state !== 'copied') return;
    const timer = window.setTimeout(() => setState('idle'), 2200);
    return () => window.clearTimeout(timer);
  }, [state]);

  async function copy() {
    if (pending.current || state !== 'idle') return;
    pending.current = true;
    try {
      await navigator.clipboard.writeText(email);
      setState('copied');
    } catch {
      setState('manual');
    } finally {
      pending.current = false;
    }
  }

  const copied = state === 'copied';
  if (state === 'manual') {
    return <input className="manual-email" readOnly autoFocus value={email}
      aria-label="Copy this email address manually" onFocus={event => event.target.select()}
      onClick={event => event.currentTarget.select()} onBlur={() => setState('idle')} />;
  }
  return <ShinyButton className="copy-email" label={copied ? 'Email copied' : 'Copy email'}
    aria-live="polite" aria-atomic="true" onClick={copy} data-copied={copied || undefined}
    icon={<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round">
      {copied ? <path d="m3.5 10 4.3 4.4L17 5.5"/> : <>
        <rect x="7" y="7" width="10.5" height="10.5" rx="2"/>
        <path d="M4 13H3.8A1.8 1.8 0 0 1 2 11.2V4a2 2 0 0 1 2-2h7.2A1.8 1.8 0 0 1 13 3.8V4"/>
      </>}
    </svg>} />;
}

export function renderCopyEmail(slot: HTMLElement, email: string, signal: AbortSignal) {
  const root = createRoot(slot);
  signal.addEventListener('abort', () => root.unmount(), { once: true });
  root.render(<CopyEmail email={email} />);
}
