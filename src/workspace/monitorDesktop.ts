import { mountDock } from '@/components/ui/mac-os-dock';
import './monitorDesktop.css';

const ease = (value: number, start: number, end: number) => {
  const x = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return x * x * (3 - 2 * x);
};

export function mountDesktop(screen: HTMLElement, signal: AbortSignal) {
  const desktop = document.createElement('div');
  desktop.className = 'monitor-home';
  desktop.id = 'monitor-home';
  desktop.tabIndex = -1;
  desktop.innerHTML = `
    <div class="mac-menu" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="currentColor"><path d="M17 1c0 3-2 5-5 5 0-3 2-5 5-5ZM21 8c-4 3-3 8 1 9-1 3-3 6-5 6-2 0-3-2-6-1-3 2-5 0-7-4C0 10 5 5 10 7c4 2 6-3 11 1Z"/></svg>
      <b>Finder</b><span>File　 Edit　 View　 Go　 Window　 Help</span>
      <svg viewBox="0 0 105 16" fill="none" stroke="currentColor" stroke-width="1.5">
        <path d="M1 5Q9-2 17 5M4 8Q9 3 14 8M7 11Q9 9 11 11M9 13v1M50 6v4"/>
        <rect x="27" y="3" width="20" height="10" rx="2"/><path stroke-width="6" d="M29 8h15"/>
        <circle cx="66" cy="6.5" r="4.6"/><path d="M69.5 10l4.5 4.5"/>
        <rect x="85" y="2" width="15" height="5" rx="2.5"/><rect x="85" y="10" width="15" height="5" rx="2.5"/>
        <circle cx="88" cy="4.5" r="1" fill="white"/><circle cx="97" cy="12.5" r="1" fill="white"/>
      </svg><time></time>
    </div>

    <div class="dock-host"></div>`;
  const cursor = document.createElement('div');
  cursor.className = 'mac-cursor';
  cursor.setAttribute('aria-hidden', 'true');
  cursor.innerHTML = '<svg viewBox="0 0 24 32"><path d="M2 2L21 20H13L18 29L13 31L9 21L2 27Z" stroke="white" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  screen.prepend(desktop);
  screen.append(cursor);
  mountDock(desktop.querySelector('.dock-host')!, signal);
  const menu = desktop.querySelector<HTMLElement>('.mac-menu')!;
  const dock = desktop.querySelector<HTMLElement>('.dock-host')!;
  for (const header of screen.querySelectorAll('.studio-bar, .story-editor header')) {
    const minimize = document.createElement('a');
    minimize.className = 'mac-minimize';
    minimize.href = '#monitor-home';
    minimize.setAttribute('aria-label', 'Minimize window');
    minimize.title = 'Minimize';
    header.prepend(minimize);
  }
  const clock = desktop.querySelector('time')!;
  const format = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  let minute = -1;
  return (reveal: number, minimize: number, close: number) => {
    if (minute !== Math.floor(Date.now() / 60000)) {
      minute = Math.floor(Date.now() / 60000);
      const now = new Date();
      clock.textContent = format.format(now);
      desktop.style.setProperty('--calendar-day', '"' + now.getDate() + '"');
      desktop.style.setProperty('--calendar-month', '"' + now.toLocaleString('en-US', { month: 'short' }).toUpperCase() + '"');
    }
    const opening = ease(reveal, .62, 1);
    const shrinking = ease(minimize, .16, .43);
    const about = ease(minimize, .79, 1);
    menu.style.opacity = String(1 - opening * (1 - shrinking));
    dock.style.opacity = String(1 - ease(Math.max(opening * (1 - shrinking), about * (1 - close)), .68, 1));
    desktop.inert = opening > 0 && shrinking < 1 || about > 0 || close > 0;
    const first = ease(reveal, .08, .44);
    const second = ease(minimize, .33, .64);
    const motionLift = ease(reveal, .35, .48) * (1 - ease(reveal, .61, .72));
    const aboutLift = ease(minimize, .57, .67) * (1 - ease(minimize, .78, .86));
    dock.style.setProperty('--motion-lift', String(motionLift));
    dock.style.setProperty('--about-lift', String(aboutLift));
    dock.style.setProperty('--motion-label', String(ease(motionLift, .7, 1)));
    dock.style.setProperty('--about-label', String(ease(aboutLift, .7, 1)));
    const click = minimize > .4 ? (minimize - .735) / .055 : minimize > 0 ? (minimize - .14) / .055 : (reveal - .56) / .06;
    const press = Math.max(0, 1 - Math.abs(click));
    const fade = minimize > 0
      ? ease(minimize, 0, .09) * (1 - ease(minimize, .78, .91))
      : ease(reveal, .01, .1) * (1 - ease(reveal, .62, .79));
    cursor.style.opacity = String(fade);
    cursor.style.left = (minimize > 0 ? 4.02 + 47.68 * second : 72 - 25.5 * first) + '%';
    cursor.style.top = (minimize > 0 ? 6 + 83 * second : 49 + 40 * first) + '%';
    cursor.style.transform = 'scale(' + (1 - .24 * press) + ')';
    cursor.style.setProperty('--press', String(press));
    return { opening, shrinking };
  };
}
