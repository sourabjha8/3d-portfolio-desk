type Pointer = { x: number; y: number };
type Draw = (context: CanvasRenderingContext2D, time: number, pointer: Pointer | null) => void;

type CodeExperiment = { id: string; name: string; kind: 'code'; draw: Draw };
type LottieExperiment = { id: string; name: string; kind: 'lottie'; src: string };
export type Experiment = CodeExperiment | LottieExperiment;

export interface ExperimentPlayer {
  play(): void;
  pause(): void;
  replay(): void;
  destroy(): void;
}

const ink = '#435b40';
const dark = '#2d3b2c';
const mid = '#658760';
const pale = '#b1c7ae';
const tau = Math.PI * 2;

// Code studies draw in a normalized coordinate space of approximately -1 to 1.
const radiate: Draw = (ctx, time, pointer) => {
  ctx.rotate(.21 * Math.sin(time * 1.1) + (pointer?.x ?? 0) * .18);
  for (let i = 0; i < 12; i++) {
    ctx.save();
    ctx.rotate(i * tau / 12);
    const wave = .5 + .5 * Math.sin(time * 2.2 - i * .5);
    const inner = .24 + .075 * wave;
    ctx.fillStyle = i % 3 === 0 ? mid : ink;
    ctx.fillRect(-.069, inner, .138, .61 + .15 * wave - inner);
    ctx.restore();
  }
};

const fold: Draw = (ctx, time, pointer) => {
  const curl = .56 + .32 * Math.sin(time * 1.8);
  ctx.rotate(time * .22 + (pointer?.x ?? 0) * .25);
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate(i * Math.PI / 2);
    ctx.fillStyle = [ink, dark, mid, ink][i];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(.64, -curl, .98, -.52, .78, 0);
    ctx.bezierCurveTo(.53, .14, .25, .3, 0, 0);
    ctx.fill();
    ctx.restore();
  }
};

const flow: Draw = (ctx, time, pointer) => {
  ctx.lineWidth = .018;
  ctx.lineCap = 'round';
  const phase = time * 1.85 + (pointer?.x ?? 0) * 1.4;
  for (let row = 0; row < 9; row++) {
    ctx.strokeStyle = row % 3 === 0 ? mid : ink;
    ctx.beginPath();
    for (let i = 0; i <= 96; i++) {
      const x = -1.08 + 2.16 * i / 96;
      const y = (row - 4) * .12 + .14 * Math.sin(x * 3.8 + phase + row * .14) * (1 - .19 * Math.abs(x));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
};

const pulse: Draw = (ctx, time, pointer) => {
  const center = pointer ?? { x: .21 * Math.cos(time), y: .21 * Math.sin(time) };
  for (let row = -2; row <= 2; row++) {
    for (let col = -2; col <= 2; col++) {
      const x = col * .32, y = row * .32;
      const distance = Math.hypot(x - center.x, y - center.y);
      const wave = .5 + .5 * Math.cos(distance * 7.5 - time * 2.8);
      ctx.fillStyle = wave > .55 ? ink : mid;
      ctx.beginPath();
      ctx.arc(x, y, .024 + .105 * wave, 0, tau);
      ctx.fill();
    }
  }
};

const spiral: Draw = (ctx, time, pointer) => {
  const twist = .09 + .065 * Math.sin(time * 1.5 + (pointer?.x ?? 0));
  ctx.rotate(.11 + .16 * Math.sin(time * .65));
  ctx.lineWidth = .016;
  ctx.lineJoin = 'round';
  for (let i = 0; i < 12; i++) {
    ctx.save();
    ctx.rotate(i * twist);
    const r = .67 - i * .043;
    ctx.strokeStyle = i % 4 === 0 ? pale : ink;
    ctx.strokeRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }
};

export const experiments: readonly Experiment[] = [
  { id: 'radiate', name: 'Radiate', kind: 'code', draw: radiate },
  { id: 'orbit', name: 'Orbit', kind: 'lottie', src: `${import.meta.env.BASE_URL}motion-studio/orbit.json` },
  { id: 'fold', name: 'Fold', kind: 'code', draw: fold },
  { id: 'flow', name: 'Flow', kind: 'code', draw: flow },
  { id: 'pulse', name: 'Pulse', kind: 'code', draw: pulse },
  { id: 'spiral', name: 'Spiral', kind: 'code', draw: spiral },
];

function mountCode(container: HTMLElement, draw: Draw): ExperimentPlayer {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  container.append(canvas);
  const context = canvas.getContext('2d')!;
  let time = 0, previous = 0, frame = 0;
  let playing = false;
  let pointer: Pointer | null = null;
  let scale = 1;

  function paint() {
    const { width, height } = canvas;
    context.resetTransform();
    context.clearRect(0, 0, width, height);
    context.translate(width / 2, height / 2);
    context.scale(scale, scale);
    draw(context, time, pointer);
  }

  function resize() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(container.clientWidth * dpr));
    canvas.height = Math.max(1, Math.round(container.clientHeight * dpr));
    scale = Math.max(1, Math.min(canvas.width, canvas.height) * .43);
    paint();
  }

  function tick(now: number) {
    if (!playing) return;
    if (previous) time += Math.min(.05, (now - previous) / 1000);
    previous = now;
    paint();
    frame = requestAnimationFrame(tick);
  }

  const observer = new ResizeObserver(resize);
  observer.observe(container);
  canvas.addEventListener('pointermove', event => {
    const box = canvas.getBoundingClientRect();
    const size = Math.min(box.width, box.height) * .43;
    pointer = {
      x: Math.max(-1, Math.min(1, (event.clientX - box.left - box.width / 2) / size)),
      y: Math.max(-1, Math.min(1, (event.clientY - box.top - box.height / 2) / size)),
    };
    if (!playing) paint();
  });
  canvas.addEventListener('pointerleave', () => { pointer = null; if (!playing) paint(); });
  resize();

  return {
    play() {
      if (playing) return;
      playing = true;
      previous = 0;
      frame = requestAnimationFrame(tick);
    },
    pause() { playing = false; cancelAnimationFrame(frame); },
    replay() { time = previous = 0; paint(); },
    destroy() { playing = false; cancelAnimationFrame(frame); observer.disconnect(); canvas.remove(); },
  };
}

async function mountLottie(container: HTMLElement, experiment: LottieExperiment): Promise<ExperimentPlayer> {
  // Load the Lottie player only when a visitor selects a Lottie study.
  const { default: lottie } = await import('lottie-web/build/player/lottie_light_canvas');
  const response = await fetch(experiment.src);
  if (!response.ok) throw new Error('Unable to load the motion experiment');
  const animationData = await response.json();
  const animation = lottie.loadAnimation({
    container, renderer: 'canvas', loop: true, autoplay: false, animationData,
    rendererSettings: { preserveAspectRatio: 'xMidYMid meet', clearCanvas: true },
  });
  const observer = new ResizeObserver(() => animation.resize());
  observer.observe(container);
  return {
    play: () => animation.play(),
    pause: () => animation.pause(),
    replay: () => animation.goToAndStop(0, true),
    destroy() { observer.disconnect(); animation.destroy(); },
  };
}

export function mountExperiment(container: HTMLElement, experiment: Experiment): Promise<ExperimentPlayer> {
  if (experiment.kind === 'lottie') return mountLottie(container, experiment);
  return Promise.resolve(mountCode(container, experiment.draw));
}
