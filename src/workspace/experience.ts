import './experience.css';

const jobs = [
  ['Square Yards', 'Product Designer', 'November 2025 – Present'],
  ['Vitto Money', 'UI/UX Designer', 'March 2025 – November 2025'],
  ['SparxIT Solutions', 'UX/UI Intern', 'May 2024 – July 2024'],
  ['India Archive', 'Creative & UX Intern', 'February 2024 – April 2024'],
];

export function experienceSection() {
  const section = document.createElement('section');
  section.className = 'career';
  section.innerHTML = `<h2>Experience</h2>
    <ol>${jobs.map(([company, role, dates]) =>
      `<li><div><h3>${company}</h3><p>${role}</p></div><span>${dates.replaceAll(' 20', '&nbsp;20')}</span></li>`
    ).join('')}</ol>`;
  return section;
}

const smooth = (value: number) => {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
};

export function mountExperience(visual: HTMLElement, signal: AbortSignal) {
  const section = experienceSection();
  const lines = section.querySelectorAll<HTMLElement>('h2, li');
  section.hidden = true;
  visual.append(section);
  signal.addEventListener('abort', () => {
    section.remove();
    visual.style.removeProperty('--career-rise');
  }, { once: true });

  let last = -1, previousRise = 0, previousExit = 0;
  return (travel: number, reveal: number, exit: number, home: number) => {
    const rise = smooth((travel - .12) / .63) * (1 - smooth(home / .36));
    if (rise !== previousRise) {
      previousRise = rise;
      visual.style.setProperty('--career-rise', String(rise));
    }
    // A fast scroll can outrun a video seek. Only reveal on clear wall.
    const progress = Math.min(reveal, smooth((travel - .70) / .30));
    if (progress === last && exit === previousExit) return;
    previousExit = exit;
    section.style.opacity = String(1 - exit);
    section.style.translate = `0 ${-22 * exit}px`;
    last = progress;
    section.hidden = progress === 0 || exit === 1;
    lines.forEach((line, index) => {
      const amount = smooth((progress - index * .155) / .38);
      line.style.opacity = String(amount);
      line.style.transform = `translateY(${(1 - amount) * 10}px)`;
    });
  };
}
