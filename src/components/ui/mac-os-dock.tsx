'use client';

import { useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';

const apps = [
  { icon: 'file-manager' }, { icon: 'safari' }, { icon: 'internet-mail' }, { icon: 'calendar' },
  { icon: 'motion', id: 'motion-studio', name: 'Motion Studio' },
  { icon: 'about', id: 'about-me', name: 'About.txt' },
  { icon: 'shotwell' }, { icon: 'gnome-music' }, { icon: 'preferences-system' }, { icon: 'user-trash' },
];

function magnification(distance: number) {
  return (1 + Math.cos(Math.min(1.6, Math.abs(distance)) * Math.PI / 1.6)) / 2;
}

export default function MacOSDock() {
  const [pointer, setPointer] = useState<number | null>(null);
  return <nav className="mac-dock" aria-label="Portfolio dock"
    onPointerLeave={() => setPointer(null)}
    onPointerMove={event => {
      if (event.pointerType !== 'mouse') return;
      const box = event.currentTarget.getBoundingClientRect();
      setPointer((event.clientX - box.left) / box.width * apps.length - .5);
    }}>
    {apps.map(({ id, name, icon }, i) => {
      const lift = pointer === null
        ? `calc(var(--motion-lift, 0) * ${magnification(i - 4)} + var(--about-lift, 0) * ${magnification(i - 5)})`
        : magnification(pointer - i);
      const style = { '--lift': lift } as CSSProperties;
      const image = icon === 'calendar' ? (
        <span className="dock-calendar" />
      ) : <img src={import.meta.env.BASE_URL + 'whitesur/' + icon + '.svg'} alt="" draggable={false}/>;
      return id
        ? <a key={icon} href={'#' + id} style={style} aria-label={name}>{image}<span>{name}</span></a>
        : <div key={icon} style={style} aria-hidden="true">{image}</div>;
    })}
  </nav>;
}

export function mountDock(host: HTMLElement, signal: AbortSignal) {
  const root = createRoot(host);
  root.render(<MacOSDock />);
  signal.addEventListener('abort', () => root.unmount(), { once: true });
}
