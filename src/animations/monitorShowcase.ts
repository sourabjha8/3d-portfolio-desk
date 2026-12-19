import poses from '../workspace/monitorTrack.json';

export const monitorFrames = poses.length - 1;
export const monitorTiming = { galleryHold: .34, camera: 1.60, studioReveal: .62, arrivalHold: .20 };

export type MonitorShowcaseState = { progress: number; reveal: number };

export function appendMonitorShowcase(timeline: GSAPTimeline, approach: MonitorShowcaseState) {
  approach.progress = 0;
  approach.reveal = 0;
  timeline.to({}, { duration: monitorTiming.galleryHold })
    .addLabel('monitor-approach')
    // Acceleration and deceleration are authored into the camera spline.
    .to(approach, { progress: 1, duration: monitorTiming.camera, ease: 'none' })
    .addLabel('monitor-arrival')
    .to(approach, { reveal: 1, duration: monitorTiming.studioReveal, ease: 'none' })
    .addLabel('motion-studio')
    .to({}, { duration: monitorTiming.arrivalHold });
}
