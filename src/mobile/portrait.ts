import { projects } from '../workspace/projects';
import { jobs } from '../workspace/profile';
import { experiments, mountExperiment } from '../workspace/studioExperiments';
import './portrait.css';
import { startJourney } from './journey';

const resume = '<a class="pill" href="/sourab-jha-product-design.pdf" target="_blank" rel="noopener">Resume ↗</a>';
const links = [['work','Selected work'],['motion','Motion Studio'],['about','About me'],['beyond','Beyond the screen'],['experience','Experience'],['contact','Contact']];
const prints = [['cafe','Café'],['code','My coding setup'],['gym','At the gym'],['anime','Anime art'],['coffee','Coffee sachets']];
const introduction = 'I’m Sourab. I turn blank pages into products. At Square Yards, I design AI tools for interior designers.';
const lights = '<span class="lights" aria-hidden="true"></span>';
const chevron = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>';

export function showPortrait() {
  const page = document.createElement('div');
  page.className = 'portrait';
  page.innerHTML = `
    <header><a class="avatar" href="#home" aria-label="Sourab Jha, home"><img src="/stickers/cheer.svg" alt=""></a>
      ${resume}<button class="toggle" aria-label="Menu" aria-expanded="false" aria-controls="sections"><i></i></button>
      <nav id="sections" hidden>${links.map(([id,label])=>`<a href="#${id}">${label} <span>↘</span></a>`).join('')}</nav>
    </header>
    <main>
      <div id="home"><section class="room">
        <div class="intro">
          <h1>I design and build<br><em>digital products.</em></h1>
          <p>Sourab Jha &nbsp;·&nbsp; Product Designer</p>
        </div>
        <a class="explore" href="#work">Scroll to explore <span>↓</span></a>
      </section></div>
      <section class="over"><h2>Selected <em>work.</em></h2></section>
      <div id="work">${projects.filter(p=>p.caseStudyUrl).map((p,i)=>`
        <section class="project"><div>
          <div class="eyebrow">0${i+1} / 02 <span>${p.category}</span></div>
          <h2>${p.name}</h2><p>${p.headline}</p>
          <div class="tablet"><img loading="lazy" src="${p.thumbnail!.src}" alt="${p.thumbnail!.alt}"></div>
          <div class="result"><strong>${p.metrics![0].value}</strong>${p.metrics![0].label}</div>
          <a class="pill" href="${p.caseStudyUrl}" aria-label="View ${p.name} case study">View case study ↗</a>
        </div></section>`).join('')}</div>
      <section id="motion">
        <h2>A playground<br><em>for motion.</em></h2>
        <div class="studio">
          <div class="bar">${lights}Motion Studio</div>
          <button class="player" aria-label="Play or pause animation" aria-describedby="motion-help"></button>
          <span hidden id="motion-help">Swipe left or right or use arrow keys to change animations. Tap to pause or play.</span>
        </div>
        <div class="phone-guide" role="group" aria-label="Motion Studio navigation">
          <button type="button" aria-label="Previous animation">${chevron}</button>
          <button type="button" aria-label="Next animation">${chevron}</button>
          <span>Swipe left or right for more animations</span>
        </div>
      </section>
      <div class="mac">
        <div class="desktop" aria-hidden="true"><div class="dock">${['file-manager','safari','motion','about','shotwell','preferences-system'].map(name=>`<img loading="lazy" src="/whitesur/${name}.svg" alt="">`).join('')}</div></div>
        <section id="about"><article><h2 class="bar">${lights}about_me.txt</h2>
          <p>${introduction}</p><small>${introduction.split(/\s+/).length} words</small>
          <img loading="lazy" src="/stickers/laptop.svg" alt=""></article></section>
      </div>
      <section class="board" id="beyond"><h2>Beyond <em>the screen.</em></h2>
        <p>Powered by coffee &amp; questionable sleep.</p>
        <div class="print-map" role="group" aria-label="Beyond the screen">
          ${prints.map(([name,label])=>`<button aria-label="Enlarge photo — ${label}" aria-haspopup="dialog" data-print="${name}"></button>`).join('')}
          <span>Tap a photo to enlarge</span>
        </div>
      </section>
      <section id="experience"><article><h2>Experience</h2>
        ${jobs.map(([company,role,start,end,logo])=>`<div class="job"><img loading="lazy" src="/experience/${logo}" alt=""><div><strong>${company}</strong><br>${role}<br><small>${start} – ${end}</small></div></div>`).join('')}
        ${resume}</article></section>
      <section id="contact"><div class="intro">
        <h2>Let’s build<br><em>something together.</em></h2>
        <a class="pill" href="mailto:sourabjha805@gmail.com">Email me ↗</a>
        <a class="pill" href="https://www.linkedin.com/in/sourabjha/">LinkedIn ↗</a>
      </div><a class="explore" href="#home">Back to top ↑</a></section>
    </main>
    <dialog class="print-preview" aria-label="Photo preview">
      <img alt=""><button aria-label="Close photo" autofocus>×</button>
    </dialog>`;
  document.getElementById('app')!.replaceWith(page);
  const menu = page.querySelector('nav')!;
  const toggle = page.querySelector<HTMLButtonElement>('.toggle')!;
  function setMenu(open: boolean) {
    menu.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  }
  document.addEventListener('click', e=>setMenu(toggle.contains(e.target as Node) && menu.hidden));
  document.addEventListener('keydown', e=>{
    if(e.key==='Escape' && !menu.hidden) { setMenu(false); toggle.focus(); }
  });
  page.querySelector('header')!.addEventListener('focusout', e=>{
    if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) setMenu(false);
  });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  setupPrints(page, reduced);
  const setStudioVisible = setupStudio(page, reduced);
  startJourney(page, reduced, setStudioVisible);
  if(location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

function setupPrints(page: HTMLElement, reduced: MediaQueryList) {
  const dialog = page.querySelector<HTMLDialogElement>('.print-preview')!;
  const image = dialog.querySelector('img')!;
  let source: HTMLElement;
  function animatePrint(closing: boolean) {
    if (reduced.matches) return;
    const from = source.getBoundingClientRect();
    const to = dialog.getBoundingClientRect();
    const x = from.left + from.width/2 - to.left - to.width/2;
    const y = from.top + from.height/2 - to.top - to.height/2;
    return dialog.animate([
      {transform:`translate(${x}px,${y}px) scale(${from.width/to.width})`, opacity:0},
      {transform:'none', opacity:1},
    ], {duration:closing ? 160 : 260, direction:closing ? 'reverse' : 'normal', easing:'ease-out'});
  }
  page.querySelectorAll<HTMLButtonElement>('[data-print]').forEach((button,i)=>{
    button.onclick = async () => {
      const [name,label] = prints[i];
      image.src = '/workspace/prints/'+name+'.jpg';
      image.alt = label;
      try { await image.decode(); } catch { return; }
      if (button.closest('[inert]') || dialog.open) return;
      source = button;
      dialog.showModal();
      animatePrint(false);
    };
  });
  dialog.onclick = async () => {
    if (!dialog.open) return;
    await animatePrint(true)?.finished;
    dialog.close();
  };
}

function setupStudio(page: HTMLElement, reduced: MediaQueryList) {
  const player = page.querySelector<HTMLButtonElement>('.player')!;
  const clips = new Map<number, ReturnType<typeof mountExperiment>>();
  let index = 0;
  let active = false;
  let paused = reduced.matches;
  let current: HTMLVideoElement | undefined;

  // Reuse the six small clips. Leave the previous frame in place while
  // decoding the incoming clip so rapid swipes never expose an empty player.
  function select(next: number) {
    index = (next+experiments.length)%experiments.length;
    const selected = index;
    const item = experiments[index];
    let clip = clips.get(index);
    if (!clip) {
      clip = mountExperiment(player,item);
      clips.set(index,clip);
      const video = player.lastElementChild as HTMLVideoElement;
      video.loop = false;
      video.dataset.clip = item.id;
      video.addEventListener('ended',()=>{
        if (active && !paused && selected===index) select(index+1);
      });
    }
    const incoming = player.querySelector<HTMLVideoElement>(`[data-clip="${item.id}"]`)!;
    current?.pause();
    const show = () => {
      if (index!==selected || !active) return;
      if (current!==incoming || incoming.ended) clip.replay();
      current?.classList.remove('selected');
      current = incoming;
      current.classList.add('selected');
      player.setAttribute('aria-label',`${item.label}. Tap to play or pause.`);
      if (!paused) clip.play();
    };
    if (!current || incoming.readyState>=2) show();
    else void clip.ready.then(show);
  }

  function setVisible(visible: boolean) {
    if (visible===active) return;
    active = visible;
    if (active) select(index);
    else current?.pause();
  }
  new IntersectionObserver(([entry])=>{
    if (!page.classList.contains('cinematic')) setVisible(entry.isIntersecting);
  },{threshold:.35}).observe(player);

  let startX=0, swiped=false;
  function step(direction: number) {
    paused=false;
    select(index+direction);
  }
  const [previous,next] = page.querySelectorAll<HTMLButtonElement>('.phone-guide button');
  previous.onclick=()=>step(-1);
  next.onclick=()=>step(1);
  player.onpointerdown=e=>{
    startX=e.clientX;
    swiped=false;
    player.setPointerCapture(e.pointerId);
  };
  player.onpointerup=e=>{
    const delta=e.clientX-startX;
    if (Math.abs(delta)<36) return;
    swiped=true;
    step(-Math.sign(delta));
  };
  player.onkeydown=e=>{
    if (e.key!=='ArrowLeft' && e.key!=='ArrowRight') return;
    e.preventDefault();
    step(e.key==='ArrowLeft' ? -1 : 1);
  };
  player.onclick=e=>{
    if (swiped && e.detail) return;
    paused=!!current && !current.paused;
    if (paused) current?.pause();
    else clips.get(index)?.play();
  };
  return setVisible;
}
