// Keep ordinary links usable while the optional React bundle loads.
export function primaryLink(label: string, href: string, project?: string, signal?: AbortSignal) {
  const slot = document.createElement('span');
  slot.className = 'primary-slot';
  const link = document.createElement('a');
  link.className = 'ui-action';
  link.dataset.size = project ? 'compact' : 'standard';
  link.href = href;
  link.textContent = label;
  if (project) {
    link.target = '_blank';
    link.rel = 'noopener';
    link.setAttribute('aria-label', label + ' for ' + project + ' (opens in a new tab)');
  }
  slot.append(link);
  enhancePrimary(slot, link, signal);
  return slot;
}

export function enhancePrimary(slot: HTMLElement, link: HTMLAnchorElement, signal?: AbortSignal) {
  void import('./render-primary').then(({ renderPrimary }) => {
    if (!signal?.aborted) renderPrimary(slot, link, signal);
  }).catch(error => console.warn('Using standard action link', error));
}
