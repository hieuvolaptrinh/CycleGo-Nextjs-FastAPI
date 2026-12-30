"use client";

import { useRef } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUpRight,
  Shirt,
  Footprints,
  Glasses,
} from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import Image from "next/image";
import { Rider } from "./rider";
import {
  frameAt,
  openHand,
  releaseAt,
  rideDistance,
} from "@/lib/ride-sequence";
import "./ride-story.css";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const gear = [
  ["Giày đạp xe", Footprints],
  ["Trang phục", Shirt],
  ["Phụ kiện", Glasses],
] as const;
const clamp = gsap.utils.clamp(0, 1);

function ease(value: number) {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
}

export function RideStory() {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const story = root.current!;
      const media = gsap.matchMedia();
      media.add(
        "(prefers-reduced-motion: no-preference) and (min-height: 540px)",
        () => {
          const stage = story.querySelector<HTMLElement>(".cg-stage")!;
          const copy = story.querySelector<HTMLElement>(".cg-copy")!;
          const track = story.querySelector<HTMLElement>(".cg-track")!;
          const rider = story.querySelector<HTMLElement>(".cg-rider")!;
          const bottle = story.querySelector<HTMLElement>(".cg-bottle")!;
          const slot = story.querySelector<HTMLElement>(".cg-slot")!;
          const header =
            document.querySelector<HTMLElement>(".storefront-header")!;
          const kit = story.querySelector<HTMLElement>(".cg-kit")!;
          const rail = story.querySelector<HTMLElement>(".cg-progress")!;
          const frames = rider.querySelectorAll<HTMLElement>("[data-frame]");
          story.dataset.active = "true";
          const ready = new Set<number>([0]);
          let disposed = false;
          let visible = 0;
          let target = 0;
          let travel = 0,
            startX = 0,
            startY = 0,
            endX = 0,
            endY = 0,
            scale = 1;
          let copyTravel = 0;

          function showFrame() {
            const next = frames[target];
            if (visible === target || !ready.has(target)) return;
            frames[visible].style.visibility = "hidden";
            next.style.visibility = "visible";
            visible = target;
            bottle.style.visibility =
              visible >= openHand ? "visible" : "hidden";
          }

          function measure() {
            story.style.setProperty("--bar", header.offsetHeight + "px");
            copyTravel =
              copy.offsetLeft +
              parseFloat(getComputedStyle(copy).paddingLeft) -
              parseFloat(getComputedStyle(copy.parentElement!).paddingLeft);
            travel =
              stage.clientWidth - 2 * rider.offsetLeft - rider.offsetWidth;
            // Hand in release-05, normalized to the original square photograph.
            startX = stage.clientWidth / 2 + rider.offsetWidth * 0.054;
            startY = rider.offsetTop + rider.offsetHeight * 0.625;
            endX = slot.offsetLeft + slot.clientWidth / 2;
            endY = slot.offsetTop + slot.clientHeight * 0.46;
            scale = (rider.clientHeight * 0.15) / bottle.offsetHeight;
          }

          function draw(progress: number) {
            const ride = rideDistance(progress);
            const fall = clamp((progress - releaseAt) / (1 - releaseAt));
            // The camera follows the falling bottle down to the kit section.
            const pan = ease(fall);
            const focus = ease(fall / 0.5);
            const settle = ease((fall - 0.4) / 0.6);
            target = frameAt(progress);
            showFrame();
            // The headline crosses behind the rider, from right to left.
            const slide = ease(progress / 0.78);
            copy.style.transform = `translate3d(${-copyTravel * slide}px,0,0)`;
            copy.inert = pan > 0.5;
            kit.inert = pan < 0.5;
            rail.style.transform = `scaleX(${clamp(progress / 0.88)})`;
            rider.style.transform = `translate3d(${travel * ride}px,0,0)`;
            track.style.transform = `translate3d(0,${-pan * 100}%,0)`;

            // Hold the bottle at the center of the screen, then settle in its card.
            const centerX = startX + (stage.clientWidth / 2 - startX) * focus;
            const centerY = startY + (stage.clientHeight / 2 - startY) * focus;
            const x = centerX + (endX - centerX) * settle;
            const y = centerY + (endY - centerY) * settle;
            const tilt = 26 * Math.sin(Math.PI * fall) - 12 * pan;
            bottle.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%) rotate(${tilt}deg) scale(${scale + (1 - scale) * pan})`;
            bottle.style.setProperty("--label", String(pan));
          }
          // Swap to a pose only once it is decoded, so the rider never blanks out.
          frames.forEach((frame, index) => {
            Promise.all(
              Array.from(frame.querySelectorAll("img"), (img) => img.decode()),
            ).then(
              () => {
                if (disposed) return;
                ready.add(index);
                showFrame();
              },
              () => {}, // A pose that fails to load is skipped.
            );
          });
          measure();
          draw(0);
          const playhead = { progress: 0 };
          gsap.to(playhead, {
            progress: 1,
            ease: "none",
            onUpdate: () => draw(playhead.progress),
            scrollTrigger: {
              trigger: story,
              scrub: 0.3,
              start: () => "top top+=" + header.offsetHeight,
              end: () => "+=" + (story.offsetHeight - stage.offsetHeight),
              onRefreshInit: measure,
              onRefresh: () => draw(playhead.progress),
            },
          });
          return () => {
            disposed = true;
            frames.forEach((frame) => {
              frame.style.removeProperty("visibility");
            });
            copy.inert = kit.inert = false;
            delete story.dataset.active;
            [copy, track, rider, bottle, rail].forEach((el) =>
              el.removeAttribute("style"),
            );
          };
        },
      );
      return () => media.revert();
    },
    { scope: root },
  );

  return (
    <div ref={root} className="cg-story">
      <div className="cg-stage">
        <div className="cg-track">
          <section className="cg-hero">
            <i aria-hidden="true">✦</i>
            <i aria-hidden="true">✦</i>
            <div className="cg-copy">
              <span>CycleGo Road Series</span>
              <h1>
                POWER
                <br />
                <em>CYCLE</em>
              </h1>
              <p>
                Chọn xe đạp đường trường và trang bị cho chuyến đi tiếp theo của
                bạn.
              </p>
              <Link href="/products?type=bike">
                Khám phá xe <ArrowUpRight size={19} />
              </Link>
            </div>
            <Rider />
            <div className="cg-footer">
              <span>01 / 02</span>
              <div>
                <b className="cg-progress" />
              </div>
              <small>
                <ArrowDown size={16} /> Cuộn để khám phá
              </small>
            </div>
          </section>
          <section className="cg-kit">
            <div>
              <p className="home-kicker">02 / 02　 •　 RIDING KIT</p>
              <h2>
                Trang bị
                <br /> <em>lên đường.</em>
              </h2>
              {gear.map(([name, Icon], i) => (
                <Link
                  key={name}
                  href={
                    i === 2
                      ? "/products?type=part"
                      : "/products?q=" + encodeURIComponent(name)
                  }
                >
                  <Icon /> {name}
                  <ArrowUpRight />
                </Link>
              ))}
            </div>
            <Link className="cg-slot" href="/products?q=bình+nước">
              <span>
                Bình nước <ArrowUpRight />
              </span>
            </Link>
          </section>
        </div>
        <div className="cg-bottle" aria-hidden="true">
          <Image
            src="/images/cyclego/young/bottle.webp"
            alt=""
            fill
            unoptimized
            loading="eager"
            decoding="sync"
          />
          <span />
        </div>
      </div>
    </div>
  );
}
