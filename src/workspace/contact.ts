import { mountPaper } from './paper';
import { enhancePrimary } from '@/components/ui/primary-link';
import './contact.css';

const email = 'sourabjha805@gmail.com';
const resume = `${import.meta.env.BASE_URL}sourab-jha-product-design.pdf`;
const profiles = [
  ['LinkedIn', 'https://www.linkedin.com/in/sourabjha/',
    '<path fill-rule="evenodd" d="M4 2h16q2 0 2 2v16q0 2-2 2H4q-2 0-2-2V4q0-2 2-2Zm1 7h3v10H5Zm1.5-4.9a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5ZM10 9v10h3v-5.2c0-3 3.4-3 3.4-.2V19h3.1v-6.1c0-4.9-4.8-5.1-6.5-2.6V9Z"/>'],
  ['Behance', 'https://www.behance.net/sourabhvats2',
    '<path fill-rule="evenodd" d="M1 5h6c5 0 5.5 5 2.7 6.3C13.3 12.5 13 19 7.2 19H1Zm3 2.4v3.1h3c2.2 0 2.2-3.1 0-3.1Zm0 5.4v3.8h3.1c2.7 0 2.7-3.8 0-3.8ZM15 5h6v1.8h-6Zm8 9.6h-7.4c.1 2.8 3.6 3.3 4.5 1.5h2.7c-1.6 5.3-10 4-10-2.2 0-7.5 10.6-7.4 10.2.7Zm-7.4-1.9h4.6c-.2-2.8-4.2-2.8-4.6 0Z"/>'],
  ['Medium', 'https://medium.com/@sourabjha',
    '<circle cx="6.8" cy="12" r="6.6"/><ellipse cx="17.2" cy="12" rx="3.3" ry="6.3"/><ellipse cx="22.6" cy="12" rx="1.2" ry="5.7"/>'],
  ['Instagram', 'https://www.instagram.com/vatssourabh/',
    '<g fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.3"/></g><circle cx="17.5" cy="6.6" r="1.2"/>'],
];
const arrow = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 16 16 4M5 4h11v11" fill="none" stroke="currentColor" stroke-width="1.55"/></svg>';

export function contactSection(signal: AbortSignal) {
  const section = document.createElement('section');
  section.className = 'closing-contact';
  section.id = 'contact';
  section.tabIndex = -1;
  section.setAttribute('aria-label', 'Contact');
  section.innerHTML = `
    <h2>Let's work<br><em>together.</em></h2>
    <div class="closing-details">
      <p>Have a project in mind or a design question? Drop me a line.</p>
      <div class="closing-actions">
        <span class="primary-slot"><a class="ui-action ui-outline" href="${resume}" target="_blank" rel="noopener">View resume ${arrow}</a></span>
      </div>
      <div class="closing-links">
        <div class="closing-profiles">
          ${profiles.map(([name, url, icon]) => `<a class="ui-link" href="${url}" target="_blank"
            rel="noopener" aria-label="${name}" title="${name}">
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${icon}</svg></a>`).join('')}
        </div>
        <small>© 2026 Designed by Sourab Jha and my coffee ☕ <span>(Portfolio ver. VI)</span></small>
      </div>
    </div>`;
  const resumeSlot = section.querySelector<HTMLElement>('.primary-slot')!;
  enhancePrimary(resumeSlot, resumeSlot.querySelector('a')!, signal);
  const copySlot = document.createElement('span');
  copySlot.className = 'primary-slot';
  copySlot.innerHTML = `<a class="ui-action" href="mailto:${email}">Email me ${arrow}</a>`;
  section.querySelector('.closing-actions')!.prepend(copySlot);
  void import('@/components/ui/render-primary').then(({ renderCopyEmail }) => {
    if (!signal.aborted) renderCopyEmail(copySlot, email, signal);
  }).catch(error => console.warn('Using standard email link', error));
  mountPaper(section, 'contact', signal);
  return section;
}

const ease = (t: number) => {
  const u = Math.max(0, Math.min(1, t));
  return u*u*(3-2*u);
};

export function mountContact(visual: HTMLElement, signal: AbortSignal) {
  const section = contactSection(signal);
  const elements = section.querySelectorAll<HTMLElement>('h2, p, .closing-actions, .closing-links');
  section.hidden = section.inert = true;
  visual.append(section);
  signal.addEventListener('abort', () => {
    section.remove();
    visual.removeAttribute('data-returning');
    visual.style.removeProperty('--return-pan');
  }, { once: true });

  let last = 0, pan = 0;
  return (travel: number, reveal: number) => {
    const nextPan = ease((travel - .2) / .75);
    if (nextPan !== pan) {
      pan = nextPan;
      visual.toggleAttribute('data-returning', pan > 0);
      visual.style.setProperty('--return-pan', String(pan));
    }
    const amount = Math.min(reveal, ease((travel - .96) / .04));
    if (last === amount) return;
    last = amount;
    section.hidden = amount === 0;
    section.inert = amount < .78;
    section.style.clipPath = `inset(0 0 ${100 * (1 - ease(amount / .45))}% 0)`;
    elements.forEach((element, index) => {
      const t = ease((amount - .21 - index * .105) / .47);
      element.style.opacity = String(t);
      element.style.transform = `translateY(${(1 - t) * 14}px)`;
    });
  };
}
