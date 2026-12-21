import { compactQuery } from '../animations/mobileCamera';
import { foregroundFrames, loadForeground } from './foreground';
import * as T from 'three';
import track from './tabletTrack.json';
import beyondTrack from './beyondTrack.json';
import finaleTrack from './finaleTrack.json';
import journeyTrack from './journeyTrack.json';
import storyTrack from './storyTrack.json';
import monitorTrack from './monitorTrack.json';
import { workbenchFrame } from '../animations/beyondWorkbench';
import { createTablet, tabletConfig } from './tablet';
import { createMotionPrints } from './motionPrints';
import { mountLivingCards } from './livingCards';
import type Lenis from 'lenis';

function pose(object: T.Object3D, sample: number[]) {
  object.position.fromArray(sample);
  object.quaternion.fromArray(sample, 3).normalize();
}

const smooth = (x: number) => x ** 3 * (10 + x * (-15 + 6 * x));

export function mountTablet(visual: HTMLElement, video: HTMLVideoElement, signal: AbortSignal,
  display: HTMLCanvasElement, getScroll: () => Lenis | undefined, onPresented?: (frame: number, camera: T.PerspectiveCamera) => void) {
  const layer = document.createElement('canvas');
  layer.className = 'workspace-media tablet-layer';
  layer.setAttribute('aria-hidden', 'true');
  const context = layer.getContext('webgl2', {alpha: true, antialias: true});
  if (!context) return;
  const renderer = new T.WebGLRenderer({canvas: layer, context, alpha: true, antialias: true});
  renderer.localClippingEnabled = true;
  visual.append(layer);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(T.MathUtils.radToDeg(2 * Math.atan(36 * 9 / 32 / 26.87725258)), 16/9, .03, 6);
  const tablet = createTablet();
  const { body, shadow, penumbra, stand } = tablet;
  // Share the exact glass outline, including its rounded corners. Transparent
  // pixels reveal the original wallpaper as the first thumbnail slides up.
  const displayMap = new T.CanvasTexture(display);
  displayMap.colorSpace = T.SRGBColorSpace;
  displayMap.generateMipmaps = false;
  displayMap.minFilter = T.LinearFilter;
  const work = new T.Mesh(tablet.screen.geometry, new T.MeshBasicMaterial({
    map: displayMap, transparent: true, depthWrite: false, color: 0xf5f1ed,
    envMap: tablet.probe, combine: T.AddOperation, reflectivity: .042,
  }));
  work.position.z = tablet.screen.position.z + .0001;
  body.add(work);
  const { dock, landing, thickness, incline, dockYaw, yaw } = tabletConfig;
  const end = landing.clone();
  end.z += thickness / 2;
  const lift = 188;
  const settle = 322;
  const path = new T.CubicBezierCurve3(dock, new T.Vector3(-.58,-.56,1.005),
    new T.Vector3(.015,-.49,.83), end);
  const from = new T.Quaternion().setFromEuler(new T.Euler(incline,0,dockYaw,'ZXY'));
  const to = new T.Quaternion().setFromEuler(new T.Euler(0,0,yaw));
  // Lift along the front edge of the mat before swinging left into the cradle.
  const homePath = new T.CubicBezierCurve3(end, new T.Vector3(.06,-.68,1.15),
    new T.Vector3(-.695,-.475,1.08), dock);
  let returnMask: Awaited<ReturnType<typeof loadForeground>> | undefined;
  let foreground: Awaited<ReturnType<typeof loadForeground>> | undefined;
  let presented = -1;
  const key = new T.DirectionalLight(0xffe2bd, 2.4);
  key.position.set(2,-1,3);
  const edge = new T.DirectionalLight(0xfff9ec, 1.8);
  edge.position.set(-2,2,1);
  scene.add(key,edge,new T.HemisphereLight(0xfff6ec,0x9c795a,1.2),stand,body,shadow,penumbra);

  let last = -1;
  const galleryFrame = workbenchFrame + beyondTrack.length - 1;
  let prints: ReturnType<typeof createMotionPrints> | undefined;
  let livingCards: ReturnType<typeof mountLivingCards> | undefined;
  const view = new T.Vector3();
  const normal = new T.Vector3();
  const nextPosition = new T.Vector3();
  const nextRotation = new T.Quaternion();
  const orientation = new T.Euler(0,0,0,'ZXY');
  const presentedCamera = camera.clone();
  const monitorFrame = galleryFrame + monitorTrack.length - 1;
  const boardFrame = monitorFrame + storyTrack.length - 1;
  const wallFrame = boardFrame + journeyTrack.length - 1;
  function setCameraPose(target: T.PerspectiveCamera, frame: number) {
    const index = Math.floor(frame);
    const fraction = frame - index;
    if (index > wallFrame) {
      pose(target, finaleTrack[Math.min(index - wallFrame, finaleTrack.length - 1)]);
    } else if (index > boardFrame) {
      pose(target, journeyTrack[Math.min(index - boardFrame, journeyTrack.length - 1)]);
    } else if (index > monitorFrame) {
      pose(target, storyTrack[index - monitorFrame]);
    } else if (index > galleryFrame) {
      pose(target, monitorTrack[index - galleryFrame]);
    } else if (frame > workbenchFrame) {
      pose(target, beyondTrack[index - workbenchFrame]);
    } else {
      pose(target, track.camera[Math.min(index,264)]);
      if (fraction && index < 264) {
        const next = track.camera[index+1];
        target.position.lerp(nextPosition.fromArray(next),fraction);
        target.quaternion.slerp(nextRotation.fromArray(next,3).normalize(),fraction);
      }
      if (frame > 264) target.position.z -= .089878168 * smooth((frame-264)/60);
    }
  }
  function draw(frame: number, force = false) {
    if (livingCards?.locked) {
      if (force) {
        renderer.render(scene,camera);
        livingCards.refresh();
      }
      return;
    }
    if (!force && last === frame) return;
    last = frame;
    work.visible = frame >= workbenchFrame && display.hasAttribute('data-active');
    // The track samples the 48 fps camera as [x,y,z,qx,qy,qz,qw].
    // After Descent, only the camera height changes (workbench_focus.py).
    const index = Math.floor(frame);
    if (index > workbenchFrame && !prints) {
      prints = createMotionPrints();
      scene.add(prints.group);
      livingCards = mountLivingCards({ visual, layer, camera, prints, signal, getScroll,
        render: () => renderer.render(scene, camera),
      });
    }

    const homeFrame = Math.max(0, index - wallFrame);
    // Clear the print study while the desk is still entirely outside the shot.
    if (prints) prints.group.visible = index > workbenchFrame && !homeFrame;
    setCameraPose(camera, frame);
    tablet.alignDesktop(camera.position, index <= monitorFrame);
    foreground?.seek(presented);
    returnMask?.seek(homeFrame);
    // Ease once, letting the tilt lead the translation slightly through touchdown.
    const progress = T.MathUtils.clamp((frame-lift)/(settle-lift),0,1);
    const t = progress*progress*(3-2*progress);
    path.getPoint(t, body.position);
    body.quaternion.slerpQuaternions(from,to,t+.55*t*(1-t));
    if (homeFrame) {
      const home = homeFrame / (finaleTrack.length - 1);
      const lift = smooth(T.MathUtils.clamp((home - .36) / .34, 0, 1));
      const tip = smooth(T.MathUtils.clamp((home - .38) / .29, 0, 1));
      homePath.getPoint(lift, body.position);
      body.quaternion.slerpQuaternions(to, from, tip);
      work.visible = false;
    }
    view.subVectors(camera.position, body.position).normalize();
    normal.set(0,0,1).applyQuaternion(body.quaternion);
    const reflection = .042 + .48 * (1 - Math.max(0,view.dot(normal))) ** 3;
    tablet.screen.material.reflectivity = tablet.glass.material.reflectivity = reflection;
    // Match the back-left desk's soft focus, resolving the glass fully as it comes forward.
    const softness = .72 * (1 - smooth(Math.min(1,t*2)));
    layer.style.filter = softness > .01 ? `blur(${softness.toFixed(2)}px)` : 'none';
    const altitude = Math.max(0,body.position.z - end.z);
    orientation.setFromQuaternion(body.quaternion);
    shadow.position.set(body.position.x-.001,body.position.y-.0015,landing.z+.0001);
    shadow.rotation.z = orientation.z;
    shadow.material.opacity = .33 * Math.exp(-altitude/.009);
    shadow.visible = shadow.material.opacity > .001;
    penumbra.position.set(body.position.x - altitude*.22, body.position.y + altitude*.09, landing.z);
    penumbra.rotation.z = orientation.z;
    penumbra.scale.y = Math.max(.25,normal.z);
    penumbra.material.opacity = .17 * smooth(T.MathUtils.clamp((t-.08)/.38,0,1));
    penumbra.visible = penumbra.material.opacity > 0;
    // The adjacent samples are nearly identical to the authored focus plate.
    // Allow selection near the gallery pose without a fixed scroll plateau.
    livingCards?.setAvailable(Math.abs(index - galleryFrame) <= 4);
    renderer.render(scene,camera);
    livingCards?.refresh();
  }

  // Never advance the mask on scroll alone. currentTime can already point at
  // the next seek while the compositor still shows the previous sample.
  let requested = 0;
  function sync(frame: number) {
    const opening = video.classList.contains('hidden');
    layer.hidden = !video.isConnected || (!opening && !!video.error);
    const previous = presented;
    presented = opening ? 0 : frame;
    const crossing = Math.min(requested,presented) < foregroundFrames;
    const aligned = crossing && Math.abs(requested-presented) > 1;
    const departing = Math.max(requested, presented) > workbenchFrame;
    const poseFrame = requested < lift || aligned || departing ? presented : requested;
    draw(poseFrame, previous !== presented && Math.min(previous,presented) < foregroundFrames);
    if (previous !== presented && onPresented) {
      setCameraPose(presentedCamera, presented);
      presentedCamera.updateMatrixWorld();
      onPresented(presented, presentedCamera);
    }
  }
  function seek(frame: number) {
    if (livingCards?.locked) return;
    requested = frame;
    if (Math.max(frame,presented) > workbenchFrame) return;
    if (frame >= lift && (Math.min(frame,presented) >= foregroundFrames || Math.abs(frame-presented) <= 1)) draw(frame);
  }
  const compact = matchMedia(compactQuery);
  const observer = new ResizeObserver(() => {
    const width = Math.max(visual.clientWidth,visual.clientHeight*16/9);
    // A tall phone at 3x can otherwise allocate a 3000px wide transparent
    // buffer over a 1280px film. Keep some headroom for antialiased edges.
    const scale = Math.min(devicePixelRatio, 2, compact.matches ? 1600 / width : Infinity);
    renderer.setSize(Math.round(width*scale),Math.round(width*scale*9/16),false);
    draw(Math.max(last,0),true);
  });
  observer.observe(visual);
  let callback = 0;
  const onFrame: VideoFrameRequestCallback = (_, metadata) => {
    const frame = Math.round(metadata.mediaTime * 48);
    // A delayed callback for the poster can arrive after a direct mobile
    // jump has already settled on the tablet. Keep the completed seek.
    const settledDesk = compact.matches && requested === workbenchFrame
      && !video.seeking && Math.floor(video.currentTime * 48) === workbenchFrame;
    sync(settledDesk ? workbenchFrame : frame);
    callback = video.requestVideoFrameCallback(onFrame);
  };
  if (video.requestVideoFrameCallback) callback = video.requestVideoFrameCallback(onFrame);
  // Paused seeks may complete without a frame callback on some browsers.
  video.addEventListener('seeked', () => sync(Math.floor(video.currentTime*48)), {signal});
  const visibility = new MutationObserver(() => {
    if (video.classList.contains('hidden')) sync(0);
  });
  visibility.observe(video,{attributes:true,attributeFilter:['class']});
  signal.addEventListener('abort', () => {
    observer.disconnect();
    if (callback) video.cancelVideoFrameCallback(callback);
    visibility.disconnect();
    tablet.probe.dispose();
    scene.traverse(node => {
      if (!(node instanceof T.Mesh)) return;
      node.geometry.dispose();
      node.material.map?.dispose();
      node.material.dispose();
    });
    renderer.dispose();
    layer.remove();
  }, {once:true});
  sync(Math.floor(video.currentTime*48));
  const foregroundReady = loadForeground(signal).then(track => {
    if (signal.aborted) return;
    foreground = track;
    scene.add(track.mesh);
    draw(last,true);
  }).catch(error => {
    if (!signal.aborted) console.warn('Workspace depth mask unavailable', error);
  });
  const returnMaskReady = loadForeground(signal, 'return-mask.bin', finaleTrack.length).then(mask => {
    if (signal.aborted) return;
    returnMask = mask;
    scene.add(mask.mesh);
    draw(last, true);
  }).catch(error => {
    if (!signal.aborted) console.warn('Return depth mask unavailable', error);
  });
  // Original Night Transit artwork from the workspace's packed laptop display.
  const screenReady = new T.TextureLoader().loadAsync(`${import.meta.env.BASE_URL}textures/night-transit.jpg`).then(texture => {
    if (signal.aborted || tablet.screen.material.map) {
      texture.dispose();
      return;
    }
    texture.colorSpace = T.SRGBColorSpace;
    const { width, height, bezel } = tabletConfig;
    const aspect = (width-2*bezel)/(height-2*bezel);
    texture.repeat.y = texture.image.width / texture.image.height / aspect;
    texture.offset.y = (1-texture.repeat.y)/2;
    tablet.setScreen(texture);
    tablet.screen.material.color.set(0xb7aea7);
    draw(last,true);
  }).catch(error => {
    if (!signal.aborted) console.warn('Workspace tablet image unavailable', error);
  });
  function updateDisplay() {
    displayMap.needsUpdate = true;
    if (last >= workbenchFrame) draw(last,true);
  }
  return { seek, updateDisplay, ready: Promise.all([foregroundReady, returnMaskReady, screenReady]),
    screen: tablet.screen, camera, get interactionLocked() { return livingCards?.locked ?? false; }, setScreen(texture: T.Texture) {
    tablet.setScreen(texture);
    draw(last,true);
  }};
}
