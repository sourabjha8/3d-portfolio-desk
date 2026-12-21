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
  desktop.innerHTML = '<div class="dock-host"></div>';
  const menu = document.createElement('div');
  menu.className = 'mac-menu';
  menu.setAttribute('aria-hidden', 'true');
  menu.innerHTML = `
    <div class="mac-menu-left">
      <svg class="mac-menu-mark" viewBox="0 0 24 24" fill="currentColor"><path d="M17 1c0 3-2 5-5 5 0-3 2-5 5-5ZM21 8c-4 3-3 8 1 9-1 3-3 6-5 6-2 0-3-2-6-1-3 2-5 0-7-4C0 10 5 5 10 7c4 2 6-3 11 1Z"/></svg>
      <b class="mac-app-name"></b><div class="mac-app-menus"></div>
    </div>
    <div class="mac-menu-right">
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round">
        <path d="M2 6a12 12 0 0 1 16 0M5 9.5a7.5 7.5 0 0 1 10 0M8 13a3 3 0 0 1 4 0"/>
        <circle cx="10" cy="16" r=".7" fill="currentColor"/>
      </svg>
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round">
        <circle cx="8.5" cy="8.5" r="5.5"/><path d="m12.5 12.5 4.5 4.5"/>
      </svg>
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4">
        <rect x="2" y="3" width="16" height="6" rx="3"/><circle cx="6" cy="6" r="2.3" fill="currentColor" stroke="none"/>
        <rect x="2" y="11" width="16" height="6" rx="3"/><circle cx="14" cy="14" r="2.3" fill="currentColor" stroke="none"/>
      </svg>
      <time></time>
    </div>`;
  const cursor = document.createElement('div');
  cursor.className = 'mac-cursor';
  cursor.setAttribute('aria-hidden', 'true');
  cursor.innerHTML = '<svg viewBox="0 0 24 32"><path d="M2 2L21 20H13L18 29L13 31L9 21L2 27Z" stroke="white" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  screen.prepend(desktop);
  screen.append(menu, cursor);
  mountDock(desktop.querySelector('.dock-host')!, signal);
  const appName = menu.querySelector<HTMLElement>('.mac-app-name')!;
  const appMenus = menu.querySelector<HTMLElement>('.mac-app-menus')!;
  const commands = {
    Finder: ['File', 'Edit', 'View', 'Go', 'Window', 'Help'],
    'Motion Studio': ['File', 'Edit', 'View', 'Window', 'Help'],
    TextEdit: ['File', 'Edit', 'Format', 'View', 'Window', 'Help'],
  } as const;
  let currentApp: keyof typeof commands | undefined;
  function setApp(app: keyof typeof commands) {
    if (currentApp === app) return;
    currentApp = app;
    appName.textContent = app;
    appMenus.replaceChildren(...commands[app].map(label => {
      const item = document.createElement('span');
      item.textContent = label;
      return item;
    }));
  }
  setApp('Finder');
  const dock = desktop.querySelector<HTMLElement>('.dock-host')!;
  for (const header of screen.querySelectorAll('.studio-bar, .story-editor header')) {
    const minimize = document.createElement('a');
    minimize.className = 'mac-minimize';
    minimize.href = '#monitor-home';
    minimize.setAttribute('aria-label', 'Minimize window');
    minimize.title = 'Minimize';
    header.prepend(minimize);
  }
  const clock = menu.querySelector('time')!;
  const dateFormat = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const timeFormat = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
  let minute = -1;
  return (reveal: number, minimize: number, close: number) => {
    if (minute !== Math.floor(Date.now() / 60000)) {
      minute = Math.floor(Date.now() / 60000);
      const now = new Date();
      clock.textContent = dateFormat.format(now).replaceAll(',', '') + '  ' + timeFormat.format(now);
      desktop.style.setProperty('--calendar-day', '"' + now.getDate() + '"');
      desktop.style.setProperty('--calendar-month', '"' + now.toLocaleString('en-US', { month: 'short' }).toUpperCase() + '"');
    }
    const opening = ease(reveal, .62, 1);
    const shrinking = ease(minimize, .16, .43);
    const about = ease(minimize, .79, 1);
    const studioVisible = opening * (1 - shrinking);
    const editorVisible = about * (1 - close);
    setApp(editorVisible > .2 ? 'TextEdit' : studioVisible > .2 ? 'Motion Studio' : 'Finder');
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
