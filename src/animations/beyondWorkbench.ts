import poses from '../workspace/beyondTrack.json';

// Sample zero is shared with the case study hold. Only the subsequent
// samples are appended to the movie. Timing is in hero timeline units.
export const workbenchFrame = 324;
export const beyondFrames = poses.length - 1;
const timing = { camera: 1.68, copyFade: .19, hold: .08 };

export function appendBeyondWorkbench(
  timeline: GSAPTimeline, copy: HTMLElement, departure: { progress: number },
) {
  const start = timeline.duration();
  departure.progress = 0;
  timeline.addLabel('beyond-workbench', start)
    .to(copy, { autoAlpha: 0, duration: timing.copyFade, ease: 'sine.inOut' }, start)
    // Acceleration and braking are already built into the camera spline.
    .to(departure, { progress: 1, duration: timing.camera, ease: 'none' }, start)
    .addLabel('beyond-arrival')
    .to({}, { duration: timing.hold });
}
