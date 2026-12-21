import { PerspectiveCamera, Vector3 } from 'three';
import storyTrack from './storyTrack.json';
import { planeProjection } from './monitorProjection';
import './photoBoard.css';

export const boardDescription = 'Five pinned photos of a café, my coding setup, the gym, anime art and coffee sachets. A note reads “Powered by Coffee” and “Kush Never Sleep”.';

// Millimetres in the upper part of the birch board, measured from its top left.
const prints = [
  ['cafe', 61, 56, 120, 87, -5, 'center'],
  ['code', 156, 53, 73, 95, 6, 'center'],
  ['gym', 208, 49, 61, 87, -5, '25% center'],
  ['anime', 46, 141, 77, 92, 6, 'center top'],
  ['coffee', 105, 141, 52, 71, -4, 'center'],
] as const;

export function mountPhotoBoard(host: HTMLElement) {
  const plane = document.createElement('div');
  plane.className = 'photo-board';
  plane.hidden = true;
  plane.setAttribute('aria-hidden', 'true');
  const pin = (x: number, y: number, w: number, h: number, angle: number) => {
    const card = document.createElement('div');
    Object.assign(card.style, {
      left: (x - w / 2) * 4 + 'px', top: (y - h / 2) * 4 + 'px',
      width: w * 4 + 'px', height: h * 4 + 'px', rotate: angle + 'deg',
    });
    plane.append(card);
    return card;
  };
  for (const [name, x, y, w, h, angle, position] of prints) {
    const photo = new Image();
    photo.alt = '';
    photo.style.objectPosition = position;
    photo.src = import.meta.env.BASE_URL + 'workspace/prints/' + name + '.jpg';
    pin(x, y, w, h, angle).append(photo);
  }
  const note = pin(166, 140, 93, 83, -4);
  note.className = 'coffee-note';
  note.innerHTML = '<span>Powered by<br>Coffee</span><span>Kush Never<br>Sleep</span>';
  host.prepend(plane);

  const projection = planeProjection(plane, new Vector3(-.86, .2176, 1.53),
    new Vector3(-.61, .2176, 1.53), new Vector3(-.86, .2176, 1.33), 1000, 800);
  return {
    plane,
    resize(width: number, height: number, left: number, top: number) {
      plane.style.left = left + 'px';
      plane.style.top = top + 'px';
      projection.resize(width, height);
    },
    present(camera: PerspectiveCamera) {
      projection.present(camera);
      plane.hidden = !plane.style.transform;
    },
  };
}

export function staticBoard(signal: AbortSignal) {
  const host = document.createElement('div');
  host.className = 'photo-board-static';
  host.setAttribute('role', 'img');
  host.setAttribute('aria-label', boardDescription);
  host.style.backgroundImage = 'url("' + import.meta.env.BASE_URL + 'workspace/pegboard.png")';
  const board = mountPhotoBoard(host);
  const camera = new PerspectiveCamera();
  const pose = storyTrack[storyTrack.length - 1];
  camera.position.fromArray(pose);
  camera.quaternion.fromArray(pose, 3).normalize();
  camera.updateMatrixWorld();
  const observer = new ResizeObserver(() => {
    board.resize(host.clientWidth, host.clientHeight, 0, 0);
    board.present(camera);
  });
  observer.observe(host);
  signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  return host;
}
