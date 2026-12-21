// Framer's generated router recognizes its original home links.
// Route those links to the actual portfolio on this host before hydration handles them.
const homeAnchors = {
  '#hero': '/',
  '#about-me': '/#about-me',
  '#experience': '/#experience',
  '#selected-work': '/#selected-work',
};

const pageTitle = location.pathname.includes('/calmify')
  ? 'Calmify — Sourab Jha | Case Study'
  : 'Vitto Money — Sourab Jha | Case Study';
const updateTitle = () => {
  if (document.title !== pageTitle) document.title = pageTitle;
};
document.addEventListener('framer:pageview', updateTitle);
// The generated router can restore the original generic site title after hydration.
const titleElement = document.querySelector('title');
if (titleElement) {
  new MutationObserver(updateTitle).observe(titleElement, {
    childList: true, characterData: true, subtree: true,
  });
}
updateTitle();

// Keep the portfolio navigation persistent while showing article reading progress.
const progress = document.querySelector('.desk-case-progress');
function updateProgress() {
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const value = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
  progress.style.setProperty('--progress', String(value));
}
window.addEventListener('scroll', updateProgress, { passive: true });
window.addEventListener('resize', updateProgress, { passive: true });
updateProgress();

const resume = document.querySelector('.desk-case-resume');
resume.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'touch' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const bounds = resume.getBoundingClientRect();
  resume.style.setProperty('--shine-x', (event.clientX - bounds.left) + 'px');
  resume.style.setProperty('--shine-y', (event.clientY - bounds.top) + 'px');
}, { passive: true });

document.addEventListener('click', (event) => {
  if (!(event.target instanceof Element)) return;
  const link = event.target.closest('#main a[href]');
  if (!link) return;
  const href = link.getAttribute('href');
  if (href !== './' && !href?.startsWith('./#')) return;
  const destination = href === './' ? '/' : homeAnchors[href.slice(2)] || '/' + href.slice(2);
  // Set the real href for modified clicks and open-in-new-tab.
  link.href = destination;
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  location.assign(destination);
}, true);
