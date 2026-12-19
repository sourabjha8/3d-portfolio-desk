import poses from '../workspace/monitorTrack.json';

export const monitorFrames = poses.length - 1;
export const monitorTiming = { galleryHold: .34, camera: 1.60, arrivalHold: .20 };

export function appendMonitorShowcase(timeline: GSAPTimeline, approach: { progress: number }) {
  approach.progress = 0;
  timeline.to({}, { duration: monitorTiming.galleryHold })
    .addLabel('monitor-approach')
    // Acceleration and deceleration are authored into the camera spline.
    .to(approach, { progress: 1, duration: monitorTiming.camera, ease: 'none' })
    .addLabel('monitor-arrival')
    .to({}, { duration: monitorTiming.arrivalHold });
}
