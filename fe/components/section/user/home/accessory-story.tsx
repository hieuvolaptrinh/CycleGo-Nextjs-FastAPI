"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ridingGear } from "@/lib/cinematic-scene";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export function AccessoryStory() {
  const root = useRef<HTMLElement>(null);

  useGSAP(() => {
    const element = root.current;
    if (!element) return;
    const media = gsap.matchMedia();
    const poster = element.querySelector(".gear-poster");
    const mobilePedal = element.querySelector(".gear-detail");
    let refreshFrame = 0;
    const layoutChanges = new ResizeObserver(() => {
      cancelAnimationFrame(refreshFrame);
      refreshFrame = requestAnimationFrame(() => ScrollTrigger.refresh());
    });
    if (element.parentElement) layoutChanges.observe(element.parentElement);

    media.add("(min-width: 1024px) and (min-height: 700px) and (prefers-reduced-motion: no-preference)", () => {
      element.dataset.enhanced = "true";
      const stage = element.querySelector<HTMLElement>(".gear-visual")!;
      const surface = element.querySelector<HTMLElement>(".gear-stage")!;
      const headline = element.querySelector(".gear-heading > div")!;
      const grid = element.querySelector<HTMLElement>(".gear-grid")!;
      const cards = gsap.utils.toArray<HTMLElement>(".gear-card", element);
      const pedal = cards.find((card) => card.dataset.gear === "pedal")!;
      const captions = element.querySelectorAll(".gear-card-copy");
      const progress = { value: 0 };
      const header = document.querySelector(".storefront-header");
      const measure = () => {
        element.style.setProperty("--gear-header", `${header?.getBoundingClientRect().height ?? 72}px`);
        // Extend the camera through the header/footer rows, rather than clipping
        // the approaching bicycle inside the middle grid cell.
        const visualBounds = stage.getBoundingClientRect();
        const surfaceBounds = surface.getBoundingClientRect();
        element.style.setProperty("--gear-camera-top", `${surfaceBounds.top - visualBounds.top}px`);
        element.style.setProperty("--gear-camera-right", `${visualBounds.right - surfaceBounds.right}px`);
        element.style.setProperty("--gear-camera-bottom", `${visualBounds.bottom - surfaceBounds.bottom}px`);
        element.style.setProperty("--gear-camera-left", `${surfaceBounds.left - visualBounds.left}px`);
      };
      measure();
      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: element, start: () => `top top+=${header?.getBoundingClientRect().height ?? 72}`,
          end: "bottom bottom", scrub: 0.25, invalidateOnRefresh: true, onRefreshInit: measure,
        },
      });
      const surroundingCards = cards.filter(card => card !== pedal);
      const centerX = (card: HTMLElement) => (grid.clientWidth - card.offsetWidth) / 2 - card.offsetLeft;
      const centerY = (card: HTMLElement) => (grid.clientHeight - card.offsetHeight) / 2 - card.offsetTop;
      timeline.set(surroundingCards, {
        autoAlpha: 0, scale: .36,
        x: (_index, card: HTMLElement) => centerX(card),
        y: (_index, card: HTMLElement) => centerY(card),
      }, 0);
      timeline.set(pedal, {
        autoAlpha: 0,
        x: () => centerX(pedal),
        y: () => centerY(pedal),
      }, 0);
      timeline.set(captions, { autoAlpha: 0, y: 8 }, 0);
      timeline.to(progress, { value: 1, duration: 1, ease: "none", onUpdate: () => {
        const value = progress.value;
        element.dataset.phase = value < .24 ? "bike" : value < .56 ? "detail" : value < .8 ? "spread" : "shop";
        element.style.setProperty("--gear-progress", String(value));
      } }, 0);
      timeline.to(headline, { autoAlpha: 0, y: -28, duration: .15, ease: "power2.inOut" }, .06);
      timeline.fromTo(poster, { scale: .84 }, {
        scale: 2.35, yPercent: -19, duration: .42, ease: "power2.inOut",
      }, 0);
      timeline.to(poster, { autoAlpha: 0, duration: .1, ease: "sine.inOut" }, .28);
      timeline.fromTo(pedal, {
        autoAlpha: 0, scale: 1.7, rotation: -5,
      }, {
        autoAlpha: 1, scale: 3.2, rotation: 0, duration: .14, ease: "power2.out",
      }, .38);
      timeline.addLabel("spread", .54);
      timeline.to(pedal, { scale: 1, x: 0, y: 0, duration: .28, ease: "power2.inOut" }, "spread");
      timeline.to(surroundingCards, { autoAlpha: 1, duration: .055, ease: "sine.out" }, "spread+=.025");
      timeline.to(surroundingCards, {
        scale: 1, x: 0, y: 0, duration: .27, ease: "power2.out",
      }, "spread");
      timeline.to(captions, { autoAlpha: 1, y: 0, duration: .12 }, .8);
      timeline.to(headline, { autoAlpha: 1, y: 0, duration: .16, ease: "power2.out" }, .56);
      ScrollTrigger.refresh();
      return () => {
        delete element.dataset.enhanced;
        ["--gear-progress", "--gear-camera-top", "--gear-camera-right", "--gear-camera-bottom", "--gear-camera-left"].forEach((property) => element.style.removeProperty(property));
      };
    });

    media.add("(max-width: 1023px) and (prefers-reduced-motion: no-preference)", () => {
      const timeline = gsap.timeline({
        scrollTrigger: { trigger: mobilePedal?.parentElement, start: "top 82%", end: "bottom 32%", scrub: .3 },
      });
      timeline.fromTo(poster, { scale: .84 }, { scale: 1.4, yPercent: -8, duration: .62 }, 0);
      timeline.to(poster, { autoAlpha: 0, duration: .16 }, .46);
      timeline.fromTo(mobilePedal, { autoAlpha: 0, scale: .78 }, { autoAlpha: 1, scale: 1, duration: .3 }, .62);
    });
    return () => { cancelAnimationFrame(refreshFrame); layoutChanges.disconnect(); media.revert(); };
  }, { scope: root });

  return (
    <section ref={root} className="gear-scroll" id="tung-chi-tiet" aria-labelledby="gear-title" data-phase="bike">
      <div className="gear-stage">
        <div className="gear-heading">
          <div><p className="home-kicker">03 / TỪ MỘT VÒNG ĐẠP</p><h2 id="gear-title">CHẠM MỘT CHI TIẾT.<br /><span>MỞ CẢ HÀNH TRÌNH.</span></h2></div>
          <Link href="/products?type=part" className="gear-shop-link">Khám phá phụ kiện <ArrowUpRight aria-hidden="true" size={19} /></Link>
        </div>
        <div className="gear-visual">
          <div className="gear-camera">
            <Image src="/images/cyclego/cinematic/bike-master.webp" alt="Ảnh minh họa xe và bàn đạp, điểm bắt đầu của cảnh khám phá phụ kiện" fill sizes="100vw" className="gear-poster" />
            <Image src="/images/cyclego/cinematic/pedal.webp" alt="" fill sizes="100vw" className="gear-detail" />
          </div>
          <div className="gear-grid">
            {ridingGear.map((item) => <Link key={item.key} data-gear={item.key} className="gear-card"
              href={`/products?${new URLSearchParams({ type: "part", q: item.query })}`}>
              <span className="gear-card-index">{item.number} / CYCLEGO ESSENTIALS <ArrowUpRight aria-hidden="true" size={16} /></span>
              <div className="gear-card-image"><Image src={`/images/cyclego/cinematic/${item.key}.webp`} alt={`Ảnh minh họa ${item.name.toLowerCase()}`} fill sizes="(min-width: 1024px) 260px, 45vw" /></div>
              <div className="gear-card-copy"><h3>{item.name}</h3><p>{item.caption}</p></div>
            </Link>)}
          </div>
        </div>
        <div className="gear-footer"><div className="gear-steps"><span data-step="bike">01 · TOÀN CẢNH</span><span data-step="detail">02 · TIẾN GẦN</span><span data-step="spread">03 · KHÁM PHÁ</span></div></div>
        <div className="gear-progress" aria-hidden="true"><span /></div>
      </div>
    </section>
  );
}
