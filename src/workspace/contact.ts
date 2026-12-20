import { primaryLink } from '@/components/ui/primary-link';
import './contact.css';

const email = 'sourabjha805@gmail.com';
const resume = `${import.meta.env.BASE_URL}sourab-jha-product-design.pdf`;
const linkedin = 'https://www.linkedin.com/in/sourabjha/';
const arrow = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 16 16 4M5 4h11v11" fill="none" stroke="currentColor" stroke-width="1.55"/></svg>';

export function contactSection(signal: AbortSignal) {
  const section = document.createElement('section');
  section.className = 'closing-contact';
  section.setAttribute('aria-label', 'Contact');
  section.innerHTML = `
    <h2>Let's work<br><em>together.</em></h2>
    <div class="closing-details">
      <p>Have a project in mind or a design question? Drop me a line.</p>
      <div class="closing-actions">
        <a class="ui-action ui-outline" href="${resume}" target="_blank" rel="noopener">View resume ${arrow}</a>
      </div>
      <div class="closing-links">
        <a class="ui-link" href="${linkedin}" target="_blank" rel="noopener">LinkedIn ${arrow}</a>
        <a class="ui-link" href="mailto:${email}">${email}</a>
      </div>
    </div>`;
  section.querySelector('.closing-actions')!.prepend(primaryLink('Get in touch', 'mailto:' + email, undefined, signal));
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
