import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ALL_FUTURE_SEQUENCES } from './sequences';
import type { AnimationSequenceContext, AnimationSequenceModule, SequenceId } from './types';

gsap.registerPlugin(ScrollTrigger);

/**
 * Coordinates future GSAP + ScrollTrigger sequences across the 3D scene.
 * In WEB03 this director registers the plugin and sequence slots without activating
 * any production camera or object motion.
 */
export class AnimationDirector {
  private readonly sequences = new Map<SequenceId, AnimationSequenceModule>();
  private readonly context: AnimationSequenceContext;

  constructor(context: AnimationSequenceContext) {
    this.context = context;
    for (const seq of ALL_FUTURE_SEQUENCES) {
      this.sequences.set(seq.id, seq);
    }
  }

  public listSequences(): AnimationSequenceModule[] {
    return Array.from(this.sequences.values());
  }

  public getSequence(id: SequenceId): AnimationSequenceModule | undefined {
    return this.sequences.get(id);
  }

  public getContext(): AnimationSequenceContext {
    return this.context;
  }

  public dispose(): void {
    for (const seq of this.sequences.values()) {
      seq.dispose();
    }
    ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
  }
}
