import * as T from 'three';
import beyondTrack from './beyondTrack.json';
import { createMotionPrints } from './motionPrints';
import { mountLivingCards } from './livingCards';

export function mountReducedMotionCards(section: HTMLElement, signal: AbortSignal) {
  const gallery = document.createElement('section');
  gallery.className = 'reduced-motion-gallery';
  gallery.setAttribute('aria-label', 'Motion Playground');
  const background = document.createElement('img');
  background.src = `${import.meta.env.BASE_URL}workspace/living-cards-gallery.webp`;
  background.className = 'workspace-media';
  background.alt = 'A wooden desk displaying six printed geometric studies';
  const layer = document.createElement('canvas');
  layer.className = 'workspace-media';
  layer.setAttribute('aria-hidden', 'true');
  const context = layer.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) return;
  gallery.append(background, layer);
  section.after(gallery);
  const renderer = new T.WebGLRenderer({canvas: layer, context, alpha: true, antialias: true});
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(T.MathUtils.radToDeg(2 * Math.atan(36 * 9 / 32 / 26.87725258)), 16/9, .03, 6);
  const start = beyondTrack.at(-1)!;
  camera.position.fromArray(start);
  camera.quaternion.fromArray(start, 3).normalize();
  const prints = createMotionPrints();
  const key = new T.DirectionalLight(0xffe2bd, 2.4);
  key.position.set(2,-1,3);
  const edge = new T.DirectionalLight(0xfff9ec, 1.8);
  edge.position.set(-2,2,1);
  scene.add(key, edge, new T.HemisphereLight(0xfff6ec,0x9c795a,1.2), prints.group);
  const render = () => renderer.render(scene, camera);
  const cards = mountLivingCards({visual: gallery, layer, camera, prints, render,
    signal, reduced: true, getScroll: () => undefined});
  const observer = new ResizeObserver(() => {
    const width = Math.round(layer.clientWidth * Math.min(devicePixelRatio, 2));
    renderer.setSize(width, Math.round(width * 9/16), false);
    render();
    cards.refresh();
    cards.setAvailable(true);
  });
  observer.observe(gallery);
  signal.addEventListener('abort', () => {
    observer.disconnect();
    scene.traverse(node => {
      if (!(node instanceof T.Mesh)) return;
      node.geometry.dispose();
      node.material.map?.dispose();
      node.material.dispose();
    });
    renderer.dispose();
    gallery.remove();
  }, {once: true});
  return gallery;
}
