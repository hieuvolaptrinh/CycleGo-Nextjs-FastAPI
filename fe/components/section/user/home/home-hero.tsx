"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { gsap } from "gsap";
import Image from "next/image";
import { products, formatPrice } from "@/lib/storefront/catalog";
import { WheelPortal } from "./wheel-portal";
import styles from "./alpine-hero.module.css";

const rides = [
  { name: "Enduro", productSlug: "summit-trail-29", scene: "alpine-lake", headline: "Phuộc nhún 120 mm êm qua đường đá", type: "Địa hình", query: "địa hình", text: "Bám đường mòn, ôm cua qua sườn núi.", detail: "Phuộc nhún kép", terrain: "Đường mòn" },
  { name: "Aero Road", productSlug: "tempo-road-2", scene: "coastal-pass", headline: "Khung carbon nhẹ cho những pha tăng tốc", type: "Đường trường", query: "đường trường", text: "Giữ nhịp guồng chân trên cung đèo ven biển.", detail: "Ghi đông cong", terrain: "Đường nhựa" },
  { name: "Gravel", productSlug: "ridge-gravel-1", scene: "tea-highlands", headline: "Lốp rộng 42 mm vững trên đường sỏi", type: "Đường sỏi", query: "gravel", text: "Rẽ khỏi đường nhựa, men theo lối sỏi giữa đồi chè.", detail: "Lốp gai nhỏ", terrain: "Đường hỗn hợp" },
];
const bikeArt = [
  { width: 1024, height: 554, wheels: [[200,365,180,186], [812,362,188,190]], preview: "hero-preview-0" },
  { width: 1024, height: 556, wheels: [[217,353,194,202], [786,353,202,202]], preview: "alpine-bike-1" },
  { width: 1100, height: 627, wheels: [[217,401,218,225], [878,401,223,225]], preview: "hero-preview-2" },
] as const;
const imagePath = (name: string) => `/images/cyclego/${name}.webp`;

const showroomBikes = rides.map((ride, index) => ({
  product: products.find(item => item.slug === ride.productSlug)!,
  preview: imagePath(bikeArt[index].preview),
}));

export function HomeHero() {
  const [index, setIndex] = useState(0);
  const [lastArrow, setLastArrow] = useState<-1 | 1 | null>(null);
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const travel = useRef<number[]>(bikeArt.map(bike => bike.width));
  useEffect(() => {
    const element = stage.current;
    const hero = root.current;
    if (!element || !hero) return;
    const observer = new ResizeObserver(() => {
      const { width, height } = element.getBoundingClientRect();
      if (width && height) travel.current = bikeArt.map(bike =>
        hero.clientWidth / Math.min(width / bike.width, height / bike.height));
    });
    observer.observe(element);
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);
  const progress = useRef({ value: 0 });
  const destination = useRef(0);
  const gesture = useRef<{ x: number; origin: number; id: number } | null>(null);
  const tween = useRef<gsap.core.Tween | null>(null);
  const ride = rides[index];
  const product = products.find(item => item.slug === ride.productSlug);
  const count = rides.length;
  const wrap = (value: number) => ((value % count) + count) % count;

  useEffect(() => () => { tween.current?.kill(); }, []);

  // Both depth layers sample the same continuous position, including across the loop.
  function paint() {
    const position = progress.current.value;
    rides.forEach((_, i) => {
      const offset = wrap(i - position + count / 2) - count / 2;
      // Signed distance in source-image pixels; the wheel angle is distance / radius.
      root.current?.style.setProperty(`--distance-${i}`, String(-position * travel.current[i]));
      root.current?.style.setProperty(`--offset-${i}`, String(offset));
      root.current?.style.setProperty(`--alpha-${i}`, String(Math.max(0, 1 - Math.abs(offset))));
    });
  }

  function settle(target: number) {
    destination.current = target;
    tween.current?.kill();
    setIndex(wrap(target));
    tween.current = gsap.to(progress.current, {
      value: target,
      duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1.1,
      ease: "power2.out",
      onUpdate: paint,
    });
  }

  function finish(event: PointerEvent<HTMLElement>, cancelled = false) {
    const active = gesture.current;
    if (!active || event.pointerId !== active.id) return;
    gesture.current = null;
    const distance = active.x - event.clientX;
    const nearest = Math.round(progress.current.value);
    const target = Math.abs(distance) < 38 || cancelled ? nearest :
      distance > 0 ? Math.max(nearest, Math.floor(active.origin) + 1) :
      Math.min(nearest, Math.ceil(active.origin) - 1);
    settle(target);
  }

  return (
    <>
    <div className="home-hero-frame">
    <section ref={root} className={styles.hero} aria-label="Bộ sưu tập xe thể thao"
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0 || (event.target as Element).closest("a,button")) return;
        tween.current?.kill();
        gesture.current = { x: event.clientX, origin: progress.current.value, id: event.pointerId };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const active = gesture.current;
        if (!active || event.pointerId !== active.id) return;
        const delta = (active.x - event.clientX) / (event.currentTarget.clientWidth * 0.7);
        progress.current.value = active.origin + Math.max(-1, Math.min(1, delta));
        paint();
      }}
      onPointerUp={event => finish(event)} onPointerCancel={event => finish(event, true)}>
      <div className={styles.scenery} aria-hidden="true">
        {rides.map((item, i) => <div key={item.scene} className={styles.landscape}
          style={{ opacity: `var(--alpha-${i}, ${i === 0 ? 1 : 0})`,
            transform: `translate3d(calc(var(--offset-${i}, 0) * 5%),0,0)` }}>
          <Image src={`/images/cyclego/${item.scene}.webp`} alt="" fill preload={i === 0}
            loading={i === 0 ? undefined : "eager"} sizes="110vw" />
        </div>)}
      </div>
      <div className={styles.shade} />
      <div className={styles.headlines}>
        {rides.map((item, i) => <p key={item.scene} aria-hidden={i !== index}
          style={{ opacity: `var(--alpha-${i}, ${i === 0 ? 1 : 0})` }}>{item.headline}</p>)}
      </div>
      <div className={styles.copy} aria-live="polite">
        <h1>{product?.name ?? ride.name}</h1>
        {product && <p className={styles.price}><span>Giá tham khảo</span><strong>{formatPrice(product.price)}</strong></p>}
      </div>
      <div className={styles.road} aria-hidden="true" />
      <div ref={stage} className={styles.stage}>
        {rides.map((item, i) => {
          const specs = products.find(entry => entry.slug === item.productSlug)?.specs;
          const ratio = bikeArt[i].width / bikeArt[i].height;
          return <div key={item.name} className={styles.model} data-active={i === index} style={{
            transform: `perspective(1100px) translate3d(calc(var(--offset-${i}, ${i === count - 1 ? -1 : i}) * 100cqw),0,0) rotateY(calc(var(--offset-${i}, 0) * -8deg))`,
          }}>
            <div className={styles.assembly} style={{ aspectRatio: ratio, width: `min(100%, calc(100cqh * ${ratio}))` }}>
            <svg viewBox={`0 0 ${bikeArt[i].width} ${bikeArt[i].height}`} preserveAspectRatio="xMidYMax meet"
              className={styles.bike} role="img" aria-hidden={i !== index} aria-label={item.name}>
              {bikeArt[i].wheels.map(([x,y,rx,ry]) => (
                <g key={x} transform={`translate(${x} ${y}) scale(${rx} ${ry})`}>
                  <image href={imagePath(`hero-wheel-${i}`)} x="-1" y="-1" width="2" height="2"
                    className={styles.wheel} style={{ transform: `rotate(calc(var(--distance-${i}, 0) * ${1 / ry}rad))` }} />
                </g>
              ))}
              <image href={imagePath(`hero-frame-${i}`)} width={bikeArt[i].width} height={bikeArt[i].height} />
            </svg>
            {specs && <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={styles.leaders} aria-hidden="true">
              <path d={`M12 20 H28 L${[40,38,39][i]} ${[42,42,43][i]}`} />
              <path d="M98 26 V39 L94 50" />
            </svg>}
            {specs && <dl className={styles.tags} aria-hidden={i !== index}>
              {["Khung", "Bánh xe"].map(label => (
                <div key={label}><dt>{label}</dt><dd>{specs[label]}</dd></div>
              ))}
            </dl>}
            </div>
          </div>;
        })}
      </div>
      <div className={styles.controls}>
        <span className={styles.counter}>0{index+1} / 03</span>
        {rides.map((item,i) => <button className={styles.tab} key={item.name} aria-pressed={index===i} onClick={() => settle(destination.current + wrap(i - destination.current + 1) - 1)}>
          <Image src={imagePath(bikeArt[i].preview)} width={82} height={44} alt="" />{item.name}
        </button>)}
        <div className={styles.arrows}>
          {([-1, 1] as const).map(step => (
            <button key={step} type="button" aria-label={step < 0 ? "Xe trước" : "Xe tiếp theo"}
              data-selected={lastArrow === step} onClick={() => {
                setLastArrow(step);
                settle(destination.current + step);
              }}>
              {step < 0 ? <ChevronLeft /> : <ChevronRight />}
            </button>
          ))}
        </div>
      </div>
    </section>
    </div>
    <WheelPortal bikes={showroomBikes} activeIndex={index}
      onStep={step => settle(destination.current + step)} />
    </>
  );
}
