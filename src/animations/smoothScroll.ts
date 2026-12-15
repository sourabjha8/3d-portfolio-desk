import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function enableSmoothScroll(): () => Lenis | undefined {
  let active: Lenis | undefined;

  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    const lenis = new Lenis({
      lerp: 0.06,
      smoothWheel: true,
      wheelMultiplier: 1,
      syncTouch: false,
      autoRaf: false,
      allowNestedScroll: true,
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
