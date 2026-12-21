import './experience.css';

const jobs = [
  ['Square Yards', 'Product Designer', 'Nov 2025', 'Present', 'square-yards.png'],
  ['Vitto Money', 'UI/UX Designer', 'Mar 2025', 'Nov 2025', 'vitto-money.avif'],
  ['SparxIT Solutions', 'UX/UI Intern', 'May 2024', 'Jul 2024', 'sparx-it.avif'],
  ['India Archive', 'Creative & UX Intern', 'Feb 2024', 'Apr 2024', 'india-archive.avif'],
];

export function experienceSection() {
  const section = document.createElement('section');
  section.className = 'career';
  section.id = 'experience';
  section.tabIndex = -1;
  section.innerHTML = `<h2>Experience</h2>
    <ol>${jobs.map(([company, role, start, end, logo]) =>
      `<li>
        <div class="career-logo"><img alt="" src="${import.meta.env.BASE_URL}experience/${logo}" width="96" height="96"></div>
        <div><h3>${company}</h3><p>${role}</p></div>
        <span class="career-dates">${start} – ${end === 'Present' ? '<span class="career-now">Present</span>' : end}</span>
      </li>`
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
    section.style.opacity = String(smooth(progress / .28) * (1 - exit));
    section.style.translate = `0 ${12 * (1 - progress) - 22 * exit}px`;
    last = progress;
    section.hidden = progress === 0 || exit === 1;
    lines.forEach((line, index) => {
      const amount = smooth((progress - index * .155) / .38);
      line.style.opacity = String(amount);
      line.style.transform = `translateY(${(1 - amount) * 10}px)`;
    });
  };
}
