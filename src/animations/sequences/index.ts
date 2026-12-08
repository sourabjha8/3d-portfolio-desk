import type { AnimationSequenceContext, AnimationSequenceModule } from '../types';

/**
 * Future animation sequence scaffolds (WEB03 architectural preparation only).
 * Production choreography will be implemented in later phases using GSAP & ScrollTrigger.
 */

export const sequence01IntroCamera: AnimationSequenceModule = {
  id: 'sequence-01-intro-camera',
  label: 'Sequence 01 — Intro Camera Pan',
  description:
    'Automatic camera movement from the approved bottom-left hero camera to the centered workspace perspective on load.',
  implemented: false,
  setup(_context: AnimationSequenceContext): void {
    // Reserved for future GSAP timeline (must not run in WEB03).
  },
  dispose(): void {},
};

export const sequence02HeroRestTypography: AnimationSequenceModule = {
  id: 'sequence-02-hero-rest-typography',
  label: 'Sequence 02 — Hero Rest & Typography Reveal',
  description: 'Hero resting state and upper-wall typography reveal above the ultrawide monitor.',
  implemented: false,
  setup(_context: AnimationSequenceContext): void {},
  dispose(): void {},
};

export const sequence03ScrollDispersal: AnimationSequenceModule = {
  id: 'sequence-03-scroll-dispersal',
  label: 'Sequence 03 — Scroll Object Dispersal',
  description:
    'Poly.app-inspired ScrollTrigger-controlled environmental object dispersal across all 70 CTRL_* controllers.',
  implemented: false,
  setup(_context: AnimationSequenceContext): void {},
  dispose(): void {},
};

export const sequence04MonitorCloseup: AnimationSequenceModule = {
  id: 'sequence-04-monitor-closeup',
  label: 'Sequence 04 — Monitor Close-Up',
  description: 'Monitor-focused camera close-up and dynamic emissiveMap display coordination.',
  implemented: false,
  setup(_context: AnimationSequenceContext): void {},
  dispose(): void {},
};

export const sequence05LightbarAbout: AnimationSequenceModule = {
  id: 'sequence-05-lightbar-about',
  label: 'Sequence 05 — Monitor Light Bar & About Reveal',
  description:
    'Monitor light bar illumination (SpotLight + diffuser emissive) paired with About / What I Do reveal.',
  implemented: false,
  setup(_context: AnimationSequenceContext): void {},
  dispose(): void {},
};

export const sequence06ProjectsTransition: AnimationSequenceModule = {
  id: 'sequence-06-projects-transition',
  label: 'Sequence 06 — Selected Projects Transition',
  description: 'Transition from workspace environment into selected portfolio project showcases.',
  implemented: false,
  setup(_context: AnimationSequenceContext): void {},
  dispose(): void {},
};

export const ALL_FUTURE_SEQUENCES: AnimationSequenceModule[] = [
  sequence01IntroCamera,
  sequence02HeroRestTypography,
  sequence03ScrollDispersal,
  sequence04MonitorCloseup,
  sequence05LightbarAbout,
  sequence06ProjectsTransition,
];
