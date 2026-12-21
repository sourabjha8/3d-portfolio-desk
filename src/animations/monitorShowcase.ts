import poses from '../workspace/monitorTrack.json';

export const monitorFrames = poses.length - 1;
export const monitorTiming = { camera: 1.60, studioReveal: .68, master: 3.6, arrivalHold: .12 };

export type MonitorShowcaseState = { progress: number; reveal: number; master: number };

export function appendMonitorShowcase(timeline: GSAPTimeline, approach: MonitorShowcaseState) {
  approach.progress = 0;
  approach.reveal = approach.master = 0;
  timeline.addLabel('monitor-approach')
    // Acceleration and deceleration are authored into the camera spline.
    .to(approach, { progress: 1, duration: monitorTiming.camera, ease: 'none' })
    .addLabel('monitor-arrival')
    .to(approach, { reveal: 1, duration: monitorTiming.studioReveal, ease: 'none' })
    .addLabel('monitor-home', 'monitor-arrival+=' + monitorTiming.studioReveal * .22)
    .addLabel('motion-studio')
    .to(approach, { master: 1, duration: monitorTiming.master, ease: 'none' })
    .addLabel('motion-studio-end')
    .to({}, { duration: monitorTiming.arrivalHold });
}
