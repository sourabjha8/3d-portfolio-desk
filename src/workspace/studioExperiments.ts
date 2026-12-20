import { mountPlaceholder } from './studioPlaceholders';

type LottieExperiment = { kind: 'lottie'; src: string };
type CodeExperiment = { kind: 'code'; mount: (container: HTMLElement) => ExperimentPlayer };
export type Experiment = {
  id: string;
  name: string;
  description: string;
  layers: [string, string, string];
} & (CodeExperiment | LottieExperiment);

export const experiments: readonly Experiment[] = [
  {
    id: 'intera-open', name: 'Intera', description: 'App launch',
    layers: ['Intera', 'Wordmark', 'Splash screen'],
    kind: 'code', mount: el => mountPlaceholder(el, 'intera'),
  },
  {
    id: 'designesto', name: 'Designesto', description: 'Image generation loader',
    layers: ['Designesto', 'Light sweep', 'Image reveal'],
    kind: 'lottie', src: `${import.meta.env.BASE_URL}motion-studio/generation.json`,
  },
  {
    id: 'intera-celebrate', name: 'Intera', description: 'Onboarding celebration',
    layers: ['Intera', 'Confetti', 'Confirmation'],
    kind: 'code', mount: el => mountPlaceholder(el, 'celebration'),
  },
  {
    id: 'vitto-open', name: 'Vitto Money', description: 'App launch',
    layers: ['Vitto Money', 'Logo reveal', 'Splash screen'],
    kind: 'code', mount: el => mountPlaceholder(el, 'vitto'),
  },
  {
    id: 'vitto-empty', name: 'Vitto Money', description: 'Empty activity state',
    layers: ['Vitto Money', 'Illustration', 'Empty state'],
    kind: 'code', mount: el => mountPlaceholder(el, 'empty'),
  },
  {
    id: 'call', name: 'Call reactions', description: 'Choose a reaction to try it',
    layers: ['Call reactions', 'Emoji burst', 'Reaction bar'],
    kind: 'code', mount: el => mountPlaceholder(el, 'call'),
  },
];

export interface ExperimentPlayer {
  play(): void;
  pause(): void;
  replay(): void;
  seek?(fraction: number): void;
  destroy(): void;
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
    seek(fraction) {
      const frame = Math.min(animation.totalFrames - 1, Math.floor(fraction * animation.totalFrames));
      animation.goToAndStop(frame, true);
    },
    replay: () => animation.goToAndStop(0, true),
    destroy() { observer.disconnect(); animation.destroy(); },
  };
}

export function mountExperiment(container: HTMLElement, experiment: Experiment): Promise<ExperimentPlayer> {
  if (experiment.kind === 'lottie') return mountLottie(container, experiment);
  return Promise.resolve(experiment.mount(container));
}
