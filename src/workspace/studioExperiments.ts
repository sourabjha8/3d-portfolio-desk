export interface Experiment {
  id: string;
  name: string;
  status: string;
  description: string;
  label: string;
}

export const experiments: readonly Experiment[] = [
  {
    id: 'intera-open', name: 'Intera', status: 'Personal project',
    description: 'A spark becomes the dot on the “i” as the Intera logo appears on launch.',
    label: 'Intera launch',
  },
  {
    id: 'designesto', name: 'Designesto', status: 'Shipped',
    description: 'A scanner cycles through everyday objects while Designesto generates your image.',
    label: 'AI loader',
  },
  {
    id: 'intera-celebrate', name: 'Intera', status: 'Personal project',
    description: 'A paper plane takes off to celebrate the end of onboarding and welcome you into the app.',
    label: 'Welcome',
  },
  {
    id: 'vitto-open', name: 'Vitto Money', status: 'Shipped',
    description: 'A quick logo reveal introduces Vitto Money each time the app opens.',
    label: 'Vitto launch',
  },
  {
    id: 'vitto-empty', name: 'Vitto Money', status: 'Concept',
    description: 'A little ghost peeks out of an empty wallet to show there’s no activity yet.',
    label: 'Empty wallet',
  },
  {
    id: 'call', name: 'Call reactions', status: 'Figma prototype',
    description: 'I explored how people could send a burst of emoji during a call without interrupting the conversation.',
    label: 'Reactions',
  },
];

export interface ExperimentPlayer {
  play(): void;
  pause(): void;
  replay(): void;
  seek?(fraction: number): void;
  destroy(): void;
}

export function mountExperiment(container: HTMLElement, experiment: Experiment): ExperimentPlayer & { ready: Promise<void> } {
  const video = document.createElement('video');
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.setAttribute('aria-label', experiment.description);
  video.poster = import.meta.env.BASE_URL + 'motion-studio/' + experiment.id + '.webp';
  let resolveReady!: () => void;
  const ready = new Promise<void>(resolve => { resolveReady = resolve; });
  video.addEventListener('loadeddata', resolveReady, { once: true });
  video.addEventListener('error', resolveReady, { once: true });
  video.src = import.meta.env.BASE_URL + 'motion-studio/' + experiment.id + '.mp4';
  container.append(video);

  let position = 0;
  function applyPosition() {
    if (Number.isFinite(video.duration)) {
      video.currentTime = position * Math.max(0, video.duration - 1 / 25);
    }
  }
  video.addEventListener('loadedmetadata', applyPosition, { once: true });
  return {
    ready,
    play() {
      void video.play().catch(error => {
        if (error.name !== 'AbortError') console.warn('Motion Studio playback failed', error);
      });
    },
    pause: () => video.pause(),
    replay() { position = 0; applyPosition(); },
    seek(fraction) { position = fraction; applyPosition(); },
    destroy() {
      resolveReady();
      video.removeEventListener('loadeddata', resolveReady);
      video.removeEventListener('error', resolveReady);
      video.removeEventListener('loadedmetadata', applyPosition);
      video.removeAttribute('src');
      video.load();
      video.remove();
    },
  };
}
