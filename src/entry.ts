import './styles/main.css';
import './styles/hero.css';
import './styles/phoneNotice.css';
import { enhancePrimary } from './components/ui/primary-link';
import { startWorkspacePreloader } from './workspace/preloader';
import scrubMovie from './media/full-circle.mp4?url';

// Share the poster's media query so phones skip both the master image and the film.
const phone = matchMedia(document.querySelector<HTMLSourceElement>('#phone-media')!.media);
phone.addEventListener('change', () => location.reload());

if (import.meta.env.DEV && (phone.matches || new URLSearchParams(location.search).has('mobile'))) {
  void import('./mobile/portrait').then(({ showPortrait }) => showPortrait());
} else if (phone.matches) {
  const notice = document.querySelector<HTMLTemplateElement>('#phone-notice')!.content;
  const slot = notice.querySelector<HTMLElement>('.primary-slot')!;
  document.getElementById('app')!.replaceWith(notice);
  enhancePrimary(slot, slot.querySelector('a')!);
} else {
  const params = new URLSearchParams(location.search);
  const experimental = params.get('view') === 'scene' || params.get('aspect') === '16x9'
    || params.get('workspace') === 'webgl';
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const preloader = !experimental && !saveData && !matchMedia('(prefers-reduced-motion: reduce)').matches
    ? startWorkspacePreloader(scrubMovie) : undefined;
  void import('./main').then(({ startPortfolio }) => startPortfolio(preloader)).catch(error => {
    preloader?.finish();
    console.error('Unable to initialize portfolio', error);
  });
}
