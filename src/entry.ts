import './styles/main.css';
import './styles/hero.css';
import './styles/phoneNotice.css';
import { enhancePrimary } from './components/ui/primary-link';

// Share the poster's media query so phones skip both the master image and the film.
const phone = matchMedia(document.querySelector<HTMLSourceElement>('#phone-media')!.media);
phone.addEventListener('change', () => location.reload());

if (phone.matches) {
  const notice = document.querySelector<HTMLTemplateElement>('#phone-notice')!.content;
  const slot = notice.querySelector<HTMLElement>('.primary-slot')!;
  document.getElementById('app')!.replaceWith(notice);
  enhancePrimary(slot, slot.querySelector('a')!);
} else {
  void import('./main');
}
