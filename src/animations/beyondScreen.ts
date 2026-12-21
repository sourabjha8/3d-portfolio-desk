import finale from '../workspace/finaleTrack.json';
import journey from '../workspace/journeyTrack.json';
import track from '../workspace/storyTrack.json';

export const storyFrames = track.length - 1;
export const journeyFrames = journey.length - 1;
export const finaleFrames = finale.length - 1;
export const applicationTiming = { switchWindows: .68, desktopHold: .36, closeEditor: .18 };
export type StoryState = { minimize: number; typing: number; close: number; travel: number; wall: number; reveal: number; departure: number; home: number; contact: number };

export function appendBeyondScreen(timeline: GSAPTimeline, story: StoryState, compact = false) {
  Object.assign(story, { minimize: 0, typing: 0, close: 0, travel: 0, wall: 0, reveal: 0, departure: 0, home: 0, contact: 0 });
  timeline.addLabel('beyond-the-screen')
    .to(story, { minimize: .5, duration: applicationTiming.switchWindows / 2, ease: 'none' })
    .addLabel('desktop-between-apps', '+=' + applicationTiming.desktopHold / 2)
    .to({}, { duration: applicationTiming.desktopHold }, 'beyond-the-screen+=' + applicationTiming.switchWindows / 2)
    .to(story, { minimize: 1, duration: applicationTiming.switchWindows / 2, ease: 'none' })
    .addLabel('about-me')
    .to(story, { typing: 1, duration: 1.55, ease: 'none' })
    .addLabel('about-readable', '+=0.26')
    .to({}, { duration: .52 })
    .to(story, { close: 1, duration: applicationTiming.closeEditor, ease: 'power2.inOut' })
    .addLabel('off-the-canvas')
    .to(story, { travel: 1, duration: 2.1, ease: 'none' })
    .addLabel('pegboard')
    .to({}, { duration: compact ? .95 : .18 })
    .addLabel('journey')
    .to(story, { wall: 1, duration: 1.45, ease: 'none' })
    .to(story, { reveal: 1, duration: .96, ease: 'none' }, 'journey+=1.06')
    .addLabel('experience-readable', '+=0.12')
    .to({}, { duration: compact ? 1.12 : .24 })
    .addLabel('full-circle')
    .to(story, { departure: 1, duration: .32, ease: 'sine.inOut' })
    .to(story, { home: 1, duration: 2.35, ease: 'none' }, 'full-circle+=.14')
    .addLabel('contact')
    .to(story, { contact: 1, duration: .64, ease: 'none' })
    .to({}, { duration: .22 });
}
