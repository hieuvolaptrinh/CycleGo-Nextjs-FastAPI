"use client";

import { useRef, type ReactNode } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export function HomeMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const seen = new WeakSet<Element>();
      const animations: gsap.core.Tween[] = [];
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          animations.push(gsap.fromTo(entry.target, { y: 25 }, {
            y: 0, duration: 0.85, ease: "power3.out", clearProps: "transform",
          }));
          observer.unobserve(entry.target);
        });
      }, { threshold: 0.12 });
      // Server-streamed sections are observed as they arrive; nothing is hidden by CSS.
      const observeSections = () => root.current?.querySelectorAll("[data-home-reveal]").forEach((element) => {
        if (!seen.has(element)) { seen.add(element); observer.observe(element); }
      });
      observeSections();
      const updates = new MutationObserver(observeSections);
      if (root.current) updates.observe(root.current, { childList: true, subtree: true });
      const parallax = root.current?.querySelector("[data-home-parallax]");
      if (parallax) gsap.fromTo(parallax, { yPercent: -4 }, {
        yPercent: 4, ease: "none",
        scrollTrigger: { trigger: parallax.parentElement, start: "top bottom", end: "bottom top", scrub: true },
      });
      return () => { observer.disconnect(); updates.disconnect(); animations.forEach((animation) => animation.revert()); };
    });
    return () => media.revert();
  }, { scope: root });
  return <div ref={root} className="home-motion-root">{children}</div>;
}
