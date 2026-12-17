"use client";

import { useRef } from "react";
import Image from "next/image";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export function GravelFeatureImage({ src }: { src: string }) {
  const frame = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    const motion = gsap.matchMedia();
    motion.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo("[data-feature-image]", { scale: 1.14, yPercent: 4 }, {
        scale: 1.04,
        yPercent: 0,
        ease: "none",
        scrollTrigger: { trigger: frame.current, start: "top bottom", end: "center center", scrub: true },
      });
    });
    return () => motion.revert();
  }, { scope: frame });

  return (
    <div ref={frame} className="relative min-h-56 overflow-hidden bg-emerald-100 sm:min-h-70">
      <Image src={src} alt="" fill sizes="(min-width: 1280px) 608px, (min-width: 768px) 50vw, 100vw" className="object-cover" data-feature-image />
    </div>
  );
}
