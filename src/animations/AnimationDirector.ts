import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createSequences } from './sequences';
import { DeskDispersal } from './sequences/DeskDispersal';
import type { AnimationSequenceContext, AnimationSequenceModule, SequenceId } from './types';

gsap.registerPlugin(ScrollTrigger);

/**
 * Coordinates scroll-driven sequences across the 3D scene.
 */
export class AnimationDirector {
  private readonly sequences = new Map<SequenceId, AnimationSequenceModule>();
  private readonly context: AnimationSequenceContext;
  private readonly deskDispersal = new DeskDispersal();

  constructor(context: AnimationSequenceContext) {
    this.context = context;
    this.deskDispersal.setup(context);
    for (const seq of createSequences(this.deskDispersal)) {
      this.sequences.set(seq.id, seq);
    }
  }

  public setDeskDispersal(progress: number): void {
    this.deskDispersal.setProgress(progress);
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
