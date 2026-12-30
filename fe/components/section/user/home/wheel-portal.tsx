"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { formatPrice, type Product } from "@/lib/storefront/catalog";
import "./wheel-portal.css";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export function WheelPortal({ bikes, activeIndex, onStep }: {
  bikes: { product: Product; preview: string }[];
  activeIndex: number;
  onStep: (step: -1 | 1) => void;
}) {
  const root = useRef<HTMLElement>(null);
  const [imageFailed, setImageFailed] = useState(false);
  useGSAP(() => {
    const element = root.current;
    if (!element) return;
    const media = gsap.matchMedia();
    media.add("(min-height: 600px) and (prefers-reduced-motion: no-preference)", () => {
      element.dataset.enhanced = "true";
      const wheel = element.querySelector(".portal-wheel");
      const copy = element.querySelector(".portal-copy");
      const showroom = element.querySelector<HTMLElement>(".portal-showroom")!;
      showroom.inert = true;
      const flash = element.querySelector(".portal-light-pass");
      const header = document.querySelector(".storefront-header");
      const progress = { value: 0 };
      const measure = () => element.style.setProperty("--portal-header", `${header?.getBoundingClientRect().height ?? 72}px`);
      measure();
      const compact = () => window.matchMedia("(max-width: 767px)").matches;
      const timeline = gsap.timeline({ scrollTrigger: {
        trigger: element, start: () => `top top+=${header?.getBoundingClientRect().height ?? 72}`,
        end: "bottom bottom", scrub: .4, invalidateOnRefresh: true, onRefreshInit: measure,
      } });
      timeline.set(wheel, { left: () => compact() ? "50%" : "68%", top: () => compact() ? "65%" : "53%", xPercent: -50, yPercent: -50, scale: .9, rotation: -18, autoAlpha: 1, transformOrigin: "50% 50%" }, 0);
      timeline.set(showroom, { clipPath: "circle(0% at 50% 50%)", autoAlpha: 0 }, 0);
      timeline.set(flash, { autoAlpha: 0 }, 0);
      timeline.to(progress, { value: 1, duration: 1.24, ease: "none", onUpdate: () => {
        element.style.setProperty("--portal-progress", String(progress.value));
        showroom.inert = progress.value < .70;
        element.dataset.phase = progress.value < .25 ? "wheel" : progress.value < .6 ? "approach" : progress.value < .70 ? "through" : "showroom";
      } }, 0);
      timeline.to(".portal-footer", { autoAlpha: 0, duration: .15 }, .1);
      timeline.to(wheel, { rotation: 90, scale: 1.2, duration: .25, ease: "none" }, 0);
      timeline.to(copy, { autoAlpha: 0, y: -36, duration: .18, ease: "power2.inOut" }, .18);
      timeline.to(wheel, { left: "50%", top: "50%", rotation: 420, scale: 7.5, duration: .5, ease: "power2.in" }, .25);
      timeline.to(showroom, { autoAlpha: 1, clipPath: "circle(95% at 50% 50%)", duration: .35, ease: "power2.inOut" }, .5);
      timeline.to(flash, { autoAlpha: .46, duration: .08 }, .59);
      timeline.to(flash, { autoAlpha: 0, duration: .16 }, .67);
      timeline.to(wheel, { autoAlpha: 0, duration: .2 }, .66);
      timeline.fromTo(element.querySelector(".portal-showroom-art"), { scale: .94 }, { scale: 1, duration: .22, ease: "power2.out" }, .76);
      let refreshFrame = 0;
      const resize = new ResizeObserver(() => {
        cancelAnimationFrame(refreshFrame);
        refreshFrame = requestAnimationFrame(() => ScrollTrigger.refresh());
      });
      if (element.parentElement) resize.observe(element.parentElement);
      ScrollTrigger.refresh();
      return () => {
        showroom.inert = false;
        resize.disconnect(); cancelAnimationFrame(refreshFrame);
        delete element.dataset.enhanced; delete element.dataset.phase;
        element.style.removeProperty("--portal-progress");
      };
    });
    return () => media.revert();
  }, { scope: root });
  return <section ref={root} className="wheel-portal" aria-labelledby="wheel-portal-title">
    <div className="wheel-portal-stage">
      <div className="portal-backdrop" aria-hidden="true" />
      <div className="portal-start">
        <div className="portal-copy">
          <h2 id="wheel-portal-title">TỪ CUNG ĐƯỜNG.<br /><span>ĐẾN SHOWROOM.</span></h2>
          <Link href="#xe-dang-ban" className="portal-enter">Khám phá xe đạp <ArrowUpRight aria-hidden="true" size={19} /></Link>
        </div>
        <div className="portal-wheel" aria-hidden="true">
          {imageFailed ? <div className="portal-wheel-drawing" /> : <Image src="/images/cyclego/cinematic/portal-wheel.webp" alt="" fill sizes="(max-width: 767px) 80vw, 600px" unoptimized onError={() => setImageFailed(true)} />}
        </div>
      </div>
      <div className="portal-showroom">
        <div className="portal-showroom-copy">
          <div className="portal-details" aria-live="polite">
            {bikes.map(({ product }, index) => (
              <div key={product.slug} className="portal-bike-details" data-current={index === activeIndex}
                aria-hidden={index !== activeIndex}>
                <p className="home-kicker">{product.category}</p>
                <h3>{product.name}</h3>
                <dl>
                  {Object.entries(product.specs).filter(([key]) => key !== "Ren bàn đạp").map(([key, value]) =>
                    <div key={key}><dt>{key}</dt><dd>{value}</dd></div>
                  )}
                </dl>
                <p className="portal-price">Giá tham khảo <strong>{formatPrice(product.price)}</strong></p>
              </div>
            ))}
          </div>
          <div className="portal-bike-nav" role="group" aria-label="Chuyển xe trong showroom">
            <button type="button" aria-label="Xe trước" onClick={() => onStep(-1)}><ChevronLeft aria-hidden="true" size={21} /></button>
            <button type="button" aria-label="Xe tiếp theo" onClick={() => onStep(1)}><ChevronRight aria-hidden="true" size={21} /></button>
          </div>
        </div>
        <div className="portal-showroom-art">
          {bikes.map(({ product, preview }, index) => {
            const offset = (index - activeIndex + 1 + bikes.length) % bikes.length - 1;
            return <Image key={product.slug} src={preview} alt={`Ảnh minh họa ${product.name}`} fill loading="eager"
              aria-hidden={offset !== 0} data-offset={offset} sizes="(max-width: 767px) 90vw, 62vw" />;
          })}
        </div>
      </div>
      <div className="portal-light-pass" aria-hidden="true" />
      <div className="portal-footer"><span><ArrowDown aria-hidden="true" size={14} /> Cuộn để xem xe</span></div>
      <div className="portal-progress" aria-hidden="true"><span /></div>
    </div>
  </section>;
}
