import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

interface StudioScrollRange {
  start: number;
  end: number;
}

/** Reduce scroll sensitivity continuously through the studio, in either direction. */
function weightStudioScroll(scroll: number, delta: number, { start, end }: StudioScrollRange) {
  const direction = Math.sign(delta);
  const distance = Math.abs(delta);
  const entrance = direction > 0 ? start : end;
  const exit = direction > 0 ? end : start;
  const before = Math.max(0, (entrance - scroll) * direction);
  const untilExit = (exit - scroll) * direction;
  if (untilExit <= 0 || distance <= before) return delta;

  const inside = scroll + direction * before;
  const remaining = distance - before;
  const depth = Math.min(inside - start, end - inside);
  // Blend back to the ordinary response at both ends of the section.
  const edge = Math.min(1, Math.max(0, depth / (window.innerHeight * .4)));
  const weight = 1 - .45 * edge * edge * (3 - 2 * edge);
  const scale = Math.max(120, window.innerHeight * .25);
  // Large wheel impulses are progressively damped. Small inputs retain a
  // continuous response and no accumulated momentum is discarded.
  const travel = scale * weight * Math.asinh(remaining / scale);
  const available = untilExit - before;
  if (travel <= available) return direction * (before + travel);

  // Transfer any remaining input back to ordinary scrolling on exit.
  const consumed = scale * Math.sinh(available / (scale * weight));
  return direction * (before + available + Math.max(0, remaining - consumed));
}

export function enableSmoothScroll(studioRange?: () => StudioScrollRange | undefined): () => Lenis | undefined {
  let active: Lenis | undefined;

  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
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
        if (!range || range.end <= range.start) return true;
        data.deltaY = weightStudioScroll(lenis.targetScroll, deltaY, range);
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
