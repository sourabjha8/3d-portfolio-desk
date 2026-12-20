import type { ExperimentPlayer } from './studioExperiments';
import './studioPlaceholders.css';

const templates = {
  intera: '<b class="demo-intera">Intera</b>',
  vitto: '<div class="demo-vitto"></div>',
  celebration: `<div class="demo-confirm">
    <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="#6653ea"/>
      <path d="M28 50l15 15 30-32" fill="none" stroke="white" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
    </svg><b>You’re all set!</b></div>`,
  empty: `<svg class="demo-empty" viewBox="0 0 220 180" fill="none">
    <ellipse cx="110" cy="157" rx="83" ry="9" fill="#f4eff0"/>
    <path d="M35 90L62 40H158L185 90V143H35Z" fill="#ffcfda" stroke="#ec2051" stroke-width="3"/>
    <g transform="rotate(-10 110 60)">
      <rect x="70" y="16" width="82" height="95" rx="8" fill="white" stroke="#353242" stroke-width="3"/>
      <path d="M86 43H136M86 58H120M86 73H132" stroke="#bbb8c0" stroke-width="5" stroke-linecap="round"/>
    </g>
    <path d="M35 90H80L90 107H130L140 90H185V143H35Z" fill="#ed2352"/>
    <path d="M104 125H116" stroke="white" stroke-width="5" stroke-linecap="round"/>
    <path d="M180 10L185 26L200 31L185 36L180 52L175 36L160 31L175 26Z" fill="#ffcf35"/>
    </svg><b>No activity yet</b>`,
  call: '<div class="demo-reactions" role="group" aria-label="Send a reaction"></div>',
};

function reactions(bar: Element) {
  for (const symbol of ['❤️', '👏', '😂', '🔥', '👍']) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = symbol;
    button.onclick = () => {
      const bubble = document.createElement('span');
      bubble.textContent = symbol;
      bubble.setAttribute('aria-hidden', 'true');
      button.append(bubble);
      const motion = bubble.animate([
        { transform: 'translateY(0) scale(.65)', opacity: 0 },
        { transform: 'translateY(-115%) scale(1.2)', opacity: 1, offset: .32 },
        { transform: 'translateY(-240%) rotate(-12deg)', opacity: 0 },
      ], { duration: 1150, easing: 'ease-out' });
      motion.onfinish = () => bubble.remove();
    };
    bar.append(button);
  }
}

export function mountPlaceholder(container: HTMLElement, type: keyof typeof templates): ExperimentPlayer {
  const view = document.createElement('div');
  view.className = type === 'call' ? 'demo-call' : 'demo-phone';
  view.dataset.demo = type;
  view.innerHTML = templates[type];
  container.append(view);
  const motions: Animation[] = [];
  const animate = (target: Element, frames: Keyframe[], duration: number, delay = 0) => {
    const animation = target.animate(frames, { duration, delay, iterations: Infinity, easing: 'ease-in-out', fill: 'both' });
    animation.pause();
    animation.currentTime = 1300;
    motions.push(animation);
  };
  const art = view.firstElementChild!;
  if (type === 'call') {
    reactions(art);
    animate(art.children[1], [{ translate: '0' }, { translate: '0 -24%', offset: .15 }, { translate: '0', offset: .32 }, { translate: '0' }], 2800);
  } else if (type === 'celebration') {
    for (let i = 0; i < 24; i++) {
      const piece = document.createElement('i');
      piece.style.background = ['#6450ea', '#ffad32', '#ea5591', '#5ac6df'][i % 4];
      view.append(piece);
      const x = Math.sin(i * 4) * 44;
      animate(piece, [
        { transform: 'translate(0,0)', opacity: 0 },
        { transform: `translate(${x}cqw, -${30 + i % 5 * 8}cqw) rotate(240deg)`, opacity: 1, offset: .32 },
        { transform: `translate(${x}cqw, 45cqw) rotate(550deg)`, opacity: 0 },
      ], 2400, i * 20);
    }
  } else if (type === 'empty') {
    animate(art, [{ translate: '0 5%' }, { translate: '0 -5%' }, { translate: '0 5%' }], 2600);
  } else {
    animate(art, [
      { clipPath: 'inset(0 88% 0 0)', opacity: .5, scale: .85 },
      { clipPath: 'inset(0)', opacity: 1, scale: 1, offset: .29 },
      { clipPath: 'inset(0)', opacity: 1, scale: 1, offset: .91 },
      { clipPath: 'inset(0)', opacity: 0, scale: 1.06 },
    ], 3600);
  }
  return {
    play() { motions.forEach(m => m.play()); },
    pause() { motions.forEach(m => m.pause()); },
    replay() { motions.forEach(m => { m.currentTime = 0; }); },
    destroy() { motions.forEach(m => m.cancel()); view.remove(); },
  };
}
