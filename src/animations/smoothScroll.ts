import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

interface StudioScrollRange {
  start: number;
  end: number;
  steps: number;
}

export function enableSmoothScroll(studioRange?: () => StudioScrollRange | undefined): () => Lenis | undefined {
  let active: Lenis | undefined;

  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    let lastWheel = -Infinity;
    let gestureStart = 0;
    let gestureDirection = 0;
    const lenis: Lenis = new Lenis({
      lerp: 0.06,
      smoothWheel: true,
      wheelMultiplier: 1,
      syncTouch: false,
      autoRaf: false,
      allowNestedScroll: true,
      virtualScroll(data) {
        const { event, deltaX, deltaY } = data;
        if (!(event instanceof WheelEvent) || event.ctrlKey || Math.abs(deltaY) <= Math.abs(deltaX)) return true;
        const range = studioRange?.();
        if (!range || range.end <= range.start || !range.steps) return true;
        const now = performance.now();
        const direction = Math.sign(deltaY);
        if (now - lastWheel > 220 || direction !== gestureDirection) {
          gestureStart = lenis.targetScroll;
          gestureDirection = direction;
        }
        lastWheel = now;
        const step = (range.end - range.start) / range.steps;

        // Treat a trackpad swipe and its momentum as one gesture.
        // A new swipe can advance through the next experiment or leave the studio.
        let limit: number;
        if (direction > 0 && gestureStart < range.end - 1) {
          limit = gestureStart < range.start
            ? range.start + step / 2
            : Math.min(range.end, gestureStart + step);
          data.deltaY = Math.max(0, Math.min(deltaY, limit - lenis.targetScroll));
        } else if (direction < 0 && gestureStart > range.start + 1) {
          limit = gestureStart > range.end
            ? range.end - step / 2
            : Math.max(range.start, gestureStart - step);
          data.deltaY = Math.min(0, Math.max(deltaY, limit - lenis.targetScroll));
        }
        if (data.deltaY === 0 && deltaY !== 0) {
          if (event.cancelable) event.preventDefault();
          return false;
        }
        return true;
      },
    });
    active = lenis;

    const tick = (seconds: number) => lenis.raf(seconds * 1000);
    lenis.on('scroll', () => ScrollTrigger.update());
    gsap.ticker.lagSmoothing(0);
    // Advance the real scroll position before GSAP animations and the Three.js render tick.
    gsap.ticker.add(tick, false, true);

    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
      active = undefined;
    };
  });

  return () => active;
}
