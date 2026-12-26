import { mountWorkspaceMedia } from '../workspace/workspaceMedia';
import { startWorkspacePreloader } from '../workspace/preloader';
import movie from './journey.mp4?url';
import phoneTrack from './phoneTrack.json';
import './journey.css';

const clamp = (x: number) => Math.min(1, Math.max(0, x));
function smooth(x: number) {
  const t = clamp(x);
  return t*t*(3-2*t);
}

// Project a 320 × 697 live screen using the homogeneous corners from Blender.
// The depth terms keep both edges attached during the turn towards the viewer.
function placePhone(node: HTMLElement, frame: number, w: number, h: number) {
  const corners = phoneTrack[frame-168];
  const alpha = smooth((frame-193)/15)*(1-smooth((frame-291)/13));
  node.style.opacity = String(alpha);
  if (!corners || !alpha) return;
  const [x,y,z,rx,ry,rz,bx,by,bz] = corners;
  node.style.transform = `matrix3d(
    ${(rx-x)*w/(320*z)},${(ry-y)*h/(320*z)},0,${(rz-z)/(320*z)},
    ${(bx-x)*w/(697*z)},${(by-y)*h/(697*z)},0,${(bz-z)/(697*z)},
    0,0,1,0,${x*w/z},${y*h/z},0,1)`;
}

export function startJourney(page: HTMLElement, reduced: MediaQueryList, setStudioVisible: (active:boolean)=>void) {
  const connection = (navigator as Navigator & {connection?: {saveData?: boolean}}).connection;
  if (reduced.matches || connection?.saveData || !document.createElement('video').canPlayType('video/mp4')) return;
  const find = (selector: string) => page.querySelector<HTMLElement>(selector)!;
  const stage = document.createElement('div');
  stage.className = 'camera';
  stage.innerHTML = `<div class="film">
    <div class="glass" inert>
      <div class="menu-strip" aria-hidden="true"><b>Finder</b> File　 Edit　 View　 Go　 Window　 Help <span>◉　⌕　▰</span></div>
    </div></div>`;
  find('main').prepend(stage);
  const film = find('.film'), glass = find('.glass');
  const guide = find('.phone-guide');
  const printMap = find('.print-map');
  const board = find('.board');
  const studio = find('.studio'), article = find('#about article'), dock = find('.dock');
  // Reserve the final line breaks while the letters appear.
  const paragraph = find('#about p');
  const introduction = paragraph.textContent ?? '';
  paragraph.replaceChildren(...Array.from(introduction, (character, index) => {
    const span = document.createElement('span');
    span.textContent = character;
    span.style.setProperty('--delay', index * 15 + 'ms');
    return span;
  }));
  const menu = find('.menu-strip b');
  const room = find('.room');
  const sections = [...page.querySelectorAll<HTMLElement>('section:not(.room), .desktop')];
  const [title, first, second, motion, desktop, about, , , contact] = sections;
  const loader = startWorkspacePreloader(movie);
  let pending = 0;
  let decoded = -1;
  let height = 1;
  let filmWidth = 1, filmHeight = 1;
  let stops: [number,number][] = [];
  let bounds: {node:HTMLElement; start:number; end:number}[] = [];
  glass.append(dock,article);
  film.append(studio);
  printMap.inert = true;
  film.append(printMap);
  guide.inert = true;
  stage.append(guide);
  page.classList.add('cinematic');
  const playback = mountWorkspaceMedia(film,page,[{
    media: 'all', motion: {
      kind:'video', src:movie, type:'video/mp4', frames:{count:637, rate:60}, preloader:loader,
      onMount(video) {
        video.addEventListener('seeked',()=>{
          decoded = Math.floor(video.currentTime*60);
          schedule();
        });
        video.addEventListener('error',()=>{
          page.classList.remove('cinematic');
          studio.inert = article.inert = false;
          studio.removeAttribute('style');
          motion.append(studio);
          motion.append(guide);
          guide.inert = false;
          guide.removeAttribute('style');
          desktop.append(dock);
          board.append(printMap);
          printMap.inert = false;
          paragraph.textContent = introduction;
          about.append(article);
          sections.forEach(node=>node.style.removeProperty('pointer-events'));
          room.style.removeProperty('--lift');
        },{once:true});
      },
    },
  }],loader);

  function measure() {
    height = room.offsetHeight;
    filmWidth = film.offsetWidth;
    filmHeight = film.offsetHeight;
    // Leave room for the nav and swipe hint even with the browser bars open.
    const landscape = matchMedia('(orientation:landscape) and (max-height:500px)').matches;
    const scale = landscape ? .44 : Math.min(1,(height-130)/(.68*filmHeight));
    const phoneHeight = filmHeight * scale * .68;
    const center = landscape ? stage.offsetHeight/2 : Math.min(stage.offsetHeight/2+6,height-phoneHeight/2-56);
    stage.style.setProperty('--phone-offset', (center-stage.offsetHeight/2)+'px');
    stage.style.setProperty('--phone-fit', String(1-scale));
    guide.style.top = center+'px';
    guide.style.width = Math.min(stage.offsetWidth,filmWidth*scale*.7+106)+'px';
    guide.style.setProperty('--hint-offset', (phoneHeight/2 + (landscape ? 8 : 14))+'px');
    bounds = sections.map(node=>{
      const start = node.getBoundingClientRect().top + scrollY;
      return {node,start,end:start + node.offsetHeight - height};
    });
    const [mat,vitto,calmify,apps,wallpaper,letter,photos,career,finish] = bounds;
    stops = [
      [0,0], [mat.start*.51,88], [vitto.start-.42*height,168],
      [calmify.end+.08*height,168], [apps.start,260],
      [apps.end,260], [wallpaper.start,336],
      [letter.end+.4*height,336], [photos.start,404],
      [photos.end,404], [career.start,460], [career.end,460],
      [finish.start-1.12*height,558], [finish.start,636],
    ];
    schedule();
  }

  function draw() {
    pending = 0;
    if (!page.classList.contains('cinematic')) return;
    const y = Math.max(0,scrollY);
    let frame = 636;
    for (let i=1; i<stops.length; i++) {
      const [end,b] = stops[i];
      if (y>end) continue;
      const [start,a] = stops[i-1];
      let progress = clamp((y-start)/(end-start));
      if (b===88 || b===558) progress = 1 - Math.pow(1-progress,.76);
      if (a===88 || a===558) progress = Math.pow(progress,.76);
      frame = a + (b-a)*progress;
      break;
    }
    playback.seek(frame/636);
    // Replace the moving frame only once the camera is at the matching pose.
    const detail = decoded===260 && frame===260 ? 'phone' :
      decoded===336 && frame===336 ? 'monitor' :
      decoded===404 && Math.round(frame)===404 ? 'prints' :
      decoded===460 && frame===460 ? 'career' :
      decoded===636 && frame===636 ? 'home' : '';
    if (film.dataset.detail!==detail) film.dataset.detail = detail;
    printMap.inert = detail !== 'prints';
    film.style.setProperty('--wall-view',String(smooth((frame-352)/50)*(1-smooth((frame-460)/60))));
    film.style.setProperty('--center-view',String(smooth((frame-171)/50)*(1-smooth((frame-483)/72))));
    film.style.setProperty('--phone-view',String(smooth((frame-191)/50)*(1-smooth((frame-279)/48))));
    room.style.setProperty('--lift', String(clamp(y/height*.84)));
    for(const {node,start,end} of bounds) {
      if(node!==title && node!==first && node!==second && node!==contact) continue;
      const before = Math.max(0,(start-y)/height);
      const after = Math.max(0,(y-end)/height);
      const distance = before + after;
      const entering = smooth(before/.76);
      const leaving = smooth(after/.75);
      const isProject = node===first || node===second;
      const stacked = (node===title && after>0) || node===first || (node===second && before>0);
      const visible = stacked ? 1-smooth((distance-.32)/.66) :
        1-smooth((distance-.07)/(node===contact ? .63 : .69));
      node.style.setProperty('--opacity',String(visible));
      node.style.pointerEvents = visible < .1 ? 'none' : 'auto';
      node.style.setProperty('--enter',String(entering));
      node.style.setProperty('--exit',String(leaving));
      const follow = stacked ? 0 : isProject ? .71 : node===title ? .4 : .86;
      node.style.setProperty('--offset', (Math.min(after,1)-Math.min(before,1))*height*follow+'px');
      node.style.setProperty('--scale',String(1-(entering+leaving)*(isProject ? .12 : .07)));
    }

    const [mat,,calmify,,wallpaper,letter] = bounds;
    const fade = (a:number,b:number)=>smooth((y-a)/(b-a));
    stage.style.setProperty('--shade',String(
      .54*fade(mat.start-.36*height,mat.start+.42*height)*
      (1-fade(calmify.end,calmify.end+.6*height))));

    // Keep the bezel, glass and live windows registered to the same film.
    const zoom = fade(wallpaper.start-.36*height,wallpaper.start+.25*height)*
      (1-fade(letter.end,letter.end+.88*height));
    film.style.setProperty('--monitor-zoom', String(zoom));
    const screen = decoded===336 ? fade(wallpaper.start,wallpaper.start+.18*height)*
      (1-fade(letter.end+.25*height,letter.end+.4*height)) : 0;
    const edit = fade(letter.start-.3*height,letter.start)*
      (1-fade(letter.end,letter.end+.25*height));
    glass.style.opacity = String(screen);
    glass.inert = screen===0;
    placePhone(studio,decoded,filmWidth,filmHeight);
    const guideOpacity = smooth((decoded-252)/8)*(1-smooth((decoded-260)/7));
    guide.style.opacity = String(guideOpacity);
    guide.inert = guideOpacity<.5;
    studio.inert = decoded<213 || decoded>290;
    article.inert = edit<.5;
    const active = edit>.5 ? 'TextEdit' : 'Finder';
    if (menu.textContent!==active) menu.textContent = active;
    article.style.setProperty('--open',String(edit));
    if (edit >= .94 && screen > .5) article.classList.add('typing');
    else if (y < letter.start-.3*height) article.classList.remove('typing');
    dock.style.opacity = String(1-smooth((edit-.25)/.55));
    setStudioVisible(decoded>=194 && decoded<304);
  }
  function schedule() {
    if(!pending) pending=requestAnimationFrame(draw);
  }
  const observer = new ResizeObserver(measure);
  observer.observe(page);
  sections.forEach(section=>observer.observe(section));
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',measure);
  reduced.addEventListener('change',()=>location.reload(),{once:true});
  measure();
}
