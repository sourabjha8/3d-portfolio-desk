import gsap from 'gsap';
import * as T from 'three';
import type Lenis from 'lenis';
import { createMotionPrints, printDimensions } from './motionPrints';
import focusTrack from './livingCardsTrack.json';
import './livingCards.css';

type State = 'IDLE' | 'HOVERED' | 'ENTERING' | 'FOCUSED' | 'EXITING';
type Prints = ReturnType<typeof createMotionPrints>;
const timing = { hover: .25, fps: 48 };
const lastSample = focusTrack.length - 1;
const { width, height, thickness } = printDimensions;
const asset = (name: string) => `${import.meta.env.BASE_URL}workspace/${name}`;

interface Options {
  visual: HTMLElement;
  layer: HTMLCanvasElement;
  camera: T.PerspectiveCamera;
  prints: Prints;
  render: () => void;
  getScroll: () => Lenis | undefined;
  signal: AbortSignal;
  reduced?: boolean;
}

export function mountLivingCards({
  visual, layer, camera, prints, render, getScroll, signal, reduced = false,
}: Options) {
  const { group, card, shadow } = prints;
  const rest = card.position.clone();
  const restRotation = card.quaternion.clone();
  const shadowRest = shadow.position.clone();
  group.updateMatrixWorld(true);
  const groupRotation = group.getWorldQuaternion(new T.Quaternion()).invert();
  const last = focusTrack[lastSample];
  const finalRotation = new T.Quaternion().fromArray(last, 3).normalize();
  const finalPosition = group.worldToLocal(new T.Vector3().fromArray(last)
    .add(new T.Vector3(0, 0, -.225).applyQuaternion(finalRotation)));
  const finalLocalRotation = groupRotation.clone().multiply(finalRotation);

  const controls = document.createElement('div');
  controls.className = 'living-cards';
  controls.dataset.state = 'IDLE';
  const trigger = document.createElement('button');
  trigger.className = 'living-card-trigger';
  trigger.type = 'button';
  trigger.setAttribute('aria-label', 'Open motion study 01');
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.hidden = true;
  const dialog = document.createElement('div');
  dialog.className = 'living-card-dialog';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', 'Motion study 01');
  dialog.tabIndex = -1;
  dialog.hidden = true;
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'living-card-close';
  close.textContent = 'Close';
  close.setAttribute('aria-label', 'Close motion study');
  close.hidden = true;
  // Future HTML animation mounts here. Keep the actual printed artwork visible.
  const surface = document.createElement('div');
  surface.className = 'living-card-surface';
  surface.dataset.card = '01';
  surface.hidden = true;
  dialog.append(surface, close);
  controls.append(trigger, dialog);
  visual.append(controls);

  let state: State = 'IDLE';
  let available = false;
  let lock: { y: number; max: number; lenis?: Lenis; overflow: string; gutter: string } | undefined;
  let savedCamera: { position: T.Vector3; rotation: T.Quaternion } | undefined;
  let hoverTween: gsap.core.Tween | undefined;
  let cardMotion: gsap.core.Timeline | undefined;
  let callback = 0;
  let frameLoop = 0;
  let timer = 0;
  let playing: HTMLVideoElement | undefined;
  let forward: HTMLVideoElement | undefined;
  let reverse: HTMLVideoElement | undefined;
  let still: HTMLImageElement | undefined;
  let restoringFocus = false;
  const hover = { value: 0 };
  const pointer = matchMedia('(hover: hover) and (pointer: fine)');
  const events = { signal };

  function setState(next: State) {
    state = next;
    controls.dataset.state = next;
  }

  // Both the canvas and video use object-fit: cover. Project into the actual
  // fitted rectangle so pointer targets follow the rendered card at any DPR.
  function project(point: T.Vector3) {
    camera.updateMatrixWorld();
    const bounds = layer.getBoundingClientRect();
    const origin = controls.getBoundingClientRect();
    const fittedWidth = Math.max(bounds.width, bounds.height * 16 / 9);
    const fittedHeight = fittedWidth * 9 / 16;
    const ndc = point.project(camera);
    return [
      bounds.left - origin.left + bounds.width / 2 + ndc.x * fittedWidth / 2,
      bounds.top - origin.top + bounds.height / 2 - ndc.y * fittedHeight / 2,
    ];
  }

  function align(element: HTMLElement, focused: boolean) {
    group.updateMatrixWorld(true);
    const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => {
      const local = new T.Vector3(x * width / 2, y * height / 2, thickness / 2);
      return project(focused ? card.localToWorld(local) :
        group.localToWorld(local.add(rest)));
    });
    const left = Math.min(...corners.map(p => p[0]));
    const top = Math.min(...corners.map(p => p[1]));
    const w = Math.max(...corners.map(p => p[0])) - left;
    const h = Math.max(...corners.map(p => p[1])) - top;
    Object.assign(element.style, { left: `${left}px`, top: `${top}px`, width: `${w}px`, height: `${h}px` });
    element.style.clipPath = `polygon(${corners.map(([x,y]) => `${x-left}px ${y-top}px`).join(',')})`;
  }

  function refresh() {
    if (available && !lock) align(trigger, false);
    if (state === 'FOCUSED') align(surface, true);
  }

  function renderCard() {
    // Keep the contact stamp on the desk. Its penumbra broadens and lightens
    // with height; it never follows the card into the air.
    const altitude = Math.max(0, card.position.z - rest.z);
    const lift = altitude / .055;
    shadow.position.set(card.position.x + altitude * .19, card.position.y - altitude * .12, shadowRest.z);
    shadow.scale.set(1 + lift * .32, 1 + lift * .32, 1);
    shadow.material.opacity = .68 * Math.exp(-lift * 1.35);
    render();
  }

  function setHover(on: boolean) {
    if (!available || lock || reduced) return;
    if (state === (on ? 'HOVERED' : 'IDLE')) return;
    setState(on ? 'HOVERED' : 'IDLE');
    hoverTween?.kill();
    hoverTween = gsap.to(hover, {
      value: on ? 1 : 0, duration: timing.hover, ease: 'power2.out',
      onUpdate: () => {
        card.position.copy(rest).z += .006 * hover.value;
        card.quaternion.copy(restRotation).multiply(new T.Quaternion()
          .setFromAxisAngle(new T.Vector3(1, 0, 0), .049 * hover.value));
        renderCard();
      },
    });
  }

  function resetCard() {
    hoverTween?.kill();
    hover.value = 0;
    card.position.copy(rest);
    card.quaternion.copy(restRotation);
    shadow.position.copy(shadowRest);
    shadow.scale.set(1, 1, 1);
    shadow.material.opacity = .68;
  }

  function setAvailable(next: boolean) {
    if (lock || available === next) return;
    available = next;
    trigger.hidden = !next;
    if (next) {
      refresh();
    } else {
      resetCard();
      setState('IDLE');
    }
  }

  function prepareClips() {
    function createClip(name: string) {
      const clip = document.createElement('video');
      clip.className = 'workspace-media living-shot';
      clip.setAttribute('aria-hidden', 'true');
      clip.muted = true;
      clip.playsInline = true;
      clip.preload = 'auto';
      clip.src = asset(name);
      visual.insertBefore(clip, layer);
      return clip;
    }
    forward = createClip('living-cards-enter.mp4');
    reverse = createClip('living-cards-exit.mp4');
  }

  function lockScroll() {
    const lenis = getScroll();
    lock = {
      y: window.scrollY, max: document.documentElement.scrollHeight - innerHeight,
      lenis, overflow: document.documentElement.style.overflow,
      gutter: document.documentElement.style.scrollbarGutter,
    };
    document.documentElement.style.scrollbarGutter = 'stable';
    lenis?.stop();
    document.documentElement.style.overflow = 'hidden';
  }

  function unlockScroll() {
    if (!lock) return;
    const { y, max, lenis, overflow, gutter } = lock;
    document.documentElement.style.overflow = overflow;
    document.documentElement.style.scrollbarGutter = gutter;
    lenis?.start();
    const newMax = document.documentElement.scrollHeight - innerHeight;
    const position = Math.max(0, Math.min(newMax, reduced ? y : newMax - (max - y)));
    if (lenis) lenis.scrollTo(position, { immediate: true, force: true });
    else window.scrollTo(0, position);
    lock = undefined;
  }

  function animateCard(entering: boolean) {
    cardMotion?.kill();
    const start = entering ? card.position.clone() : rest.clone();
    const startRotation = entering ? card.quaternion.clone() : restRotation.clone();
    const curve = new T.CubicBezierCurve3(start,
      start.clone().add(new T.Vector3(.025, -.06, .062)),
      finalPosition.clone().add(new T.Vector3(-.018, .018, .012)), finalPosition);
    const progress = { value: 0 };
    cardMotion = gsap.timeline({ paused: true }).to(progress, {
      value: 1, duration: 1, ease: 'sine.inOut',
      onUpdate: () => {
        curve.getPoint(progress.value, card.position);
        card.quaternion.slerpQuaternions(startRotation, finalLocalRotation, progress.value);
      },
    });
  }

  function applySample(index: number) {
    const sample = focusTrack[index];
    camera.position.fromArray(sample);
    camera.quaternion.fromArray(sample, 3).normalize();
    cardMotion?.progress(index / lastSample);
    renderCard();
  }

  function stopClip() {
    clearTimeout(timer);
    cancelAnimationFrame(frameLoop);
    if (!playing) return;
    playing.pause();
    if (callback) playing.cancelVideoFrameCallback?.(callback);
    playing.onended = playing.onerror = null;
    playing = undefined;
    callback = 0;
  }

  function finish(entering: boolean) {
    stopClip();
    if (entering) {
      applySample(lastSample);
      setState('FOCUSED');
      surface.hidden = close.hidden = false;
      refresh();
      close.focus({ preventScroll: true });
    } else {
      resetCard();
      if (savedCamera) {
        camera.position.copy(savedCamera.position);
        camera.quaternion.copy(savedCamera.rotation);
      }
      savedCamera = undefined;
      forward?.classList.remove('living-shot--active');
      reverse?.classList.remove('living-shot--active');
      if (forward && forward.currentTime > .002) forward.currentTime = 0;
      if (reverse && reverse.currentTime > .002) reverse.currentTime = 0;
      still?.classList.remove('living-shot--active');
      render();
      dialog.hidden = close.hidden = surface.hidden = true;
      setState('IDLE');
      unlockScroll();
      trigger.hidden = !available;
      refresh();
      if (available && !signal.aborted) {
        restoringFocus = true;
        trigger.focus({ preventScroll: true });
        restoringFocus = false;
      }
    }
  }

  function run(entering: boolean) {
    animateCard(entering);
    if (reduced) {
      if (entering) still?.classList.add('living-shot--active');
      finish(entering);
      return;
    }
    const clip = entering ? forward! : reverse!;
    playing = clip;
    const other = entering ? reverse! : forward!;
    function present(time: number) {
      if (playing !== clip) return;
      const frame = T.MathUtils.clamp(Math.round(time * timing.fps), 0, lastSample);
      clip.classList.add('living-shot--active');
      if (other.classList.contains('living-shot--active')) {
        other.classList.remove('living-shot--active');
        other.currentTime = 0;
      }
      applySample(entering ? frame : lastSample - frame);
    }
    function onFrame(_: number, metadata: VideoFrameCallbackMetadata) {
      if (playing !== clip) return;
      present(metadata.mediaTime);
      callback = clip.requestVideoFrameCallback(onFrame);
    }
    function fallbackFrame() {
      if (playing !== clip) return;
      if (clip.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) present(clip.currentTime);
      frameLoop = requestAnimationFrame(fallbackFrame);
    }
    if (clip.currentTime > .002) clip.currentTime = 0;
    clip.onended = () => {
      clip.classList.add('living-shot--active');
      other.classList.remove('living-shot--active');
      finish(entering);
    };
    clip.onerror = () => finish(false);
    if (clip.requestVideoFrameCallback) callback = clip.requestVideoFrameCallback(onFrame);
    else frameLoop = requestAnimationFrame(fallbackFrame);
    timer = window.setTimeout(() => finish(false), 10000);
    void clip.play().catch(() => { if (!signal.aborted && playing === clip) finish(false); });
  }

  function enter() {
    if (!available || lock || signal.aborted) return;
    hoverTween?.kill();
    savedCamera = { position: camera.position.clone(), rotation: camera.quaternion.clone() };
    lockScroll();
    if (reduced) visual.scrollIntoView({ block: 'center', behavior: 'instant' });
    setState('ENTERING');
    trigger.hidden = true;
    dialog.hidden = false;
    dialog.focus({ preventScroll: true });
    run(true);
  }

  function leave() {
    if (state !== 'FOCUSED') return;
    setState('EXITING');
    close.hidden = surface.hidden = true;
    dialog.focus({ preventScroll: true });
    run(false);
  }

  // A real pointer movement starts hover. Showing the trigger again after
  // return must not automatically lift the restored card.
  trigger.addEventListener('pointermove', () => { if (pointer.matches) setHover(true); }, events);
  trigger.addEventListener('pointerleave', () => { if (!trigger.matches(':focus-visible')) setHover(false); }, events);
  trigger.addEventListener('focus', () => {
    if (!restoringFocus && trigger.matches(':focus-visible')) setHover(true);
  }, events);
  trigger.addEventListener('blur', () => setHover(false), events);
  trigger.addEventListener('click', enter, events);
  close.addEventListener('click', leave, events);
  // Explicit activation also supports keyboard and assistive input that sends
  // key events without synthesizing a button click.
  function activateWithKey(event: KeyboardEvent, action: () => void) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    if (!event.repeat) action();
  }
  trigger.addEventListener('keydown', event => activateWithKey(event, enter), events);
  close.addEventListener('keydown', event => activateWithKey(event, leave), events);
  document.addEventListener('keydown', event => {
    if (!lock) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      leave();
    } else if (event.key === 'Tab') {
      event.preventDefault();
      (state === 'FOCUSED' ? close : dialog).focus({ preventScroll: true });
    }
  }, events);
  signal.addEventListener('abort', () => {
    stopClip();
    hoverTween?.kill();
    cardMotion?.kill();
    unlockScroll();
    forward?.remove();
    reverse?.remove();
    still?.remove();
    controls.remove();
  }, { once: true });
  // Start decoding when Beyond the Workbench begins, before the card is clickable.
  if (!reduced) prepareClips();
  else {
    still = document.createElement('img');
    still.className = 'workspace-media living-shot';
    still.alt = '';
    still.src = asset('living-cards-focus.webp');
    visual.insertBefore(still, layer);
  }
  return { setAvailable, refresh, get locked() { return !!lock; } };
}
