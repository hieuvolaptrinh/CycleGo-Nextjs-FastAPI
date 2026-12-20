"use client";

import { ArrowRight } from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import Image from "next/image";
import Link from "next/link";

export function HomeHero() {
  return (
    <section
      aria-labelledby="home-title"
      className="relative isolate flex min-h-[25rem] items-end overflow-hidden bg-[#152c48] text-white sm:min-h-[27rem] lg:min-h-[29rem] lg:items-center"
    >
      <Image
        src="/images/cyclego/hero.webp"
        alt="Xe gravel trên cung đường núi"
        fill
        preload
        sizes="(min-width: 1280px) 1216px, 100vw"
        className="-z-20 object-cover object-[62%_center] lg:object-[center_28%]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-linear-to-t from-black/90 via-black/55 to-black/0 lg:bg-linear-to-r lg:from-black/80 lg:via-black/48 lg:to-black/0"
      />
      <MotionConfig reducedMotion="user">
        <motion.div
          initial={{ y: 12 }}
          animate={{ y: 0 }}
          transition={{ duration: 0.55, ease: "easeOut" }}
          className="max-w-2xl px-6 py-9 sm:px-10 sm:py-12 lg:px-16"
        >
          <h1
            id="home-title"
            className="text-[clamp(2.4rem,5vw,4.5rem)] leading-[1.12] font-bold tracking-[-0.075em]"
          >
            Đạp xa hơn.
            <br />
            Vượt mong đợi.
          </h1>
          <p className="mt-5 max-w-[34ch] text-base leading-7 text-white/95 sm:text-lg">
            Xe đạp thể thao và phụ kiện cho mọi cung đường.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/products?type=bike"
              className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-orange-400 px-4 text-sm font-semibold text-slate-950 outline-orange-200 hover:bg-orange-300 sm:px-5"
            >
              Khám phá xe đạp <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
            <Link
              href="/products?type=part"
              className="inline-flex min-h-12 items-center rounded-lg border border-white/65 bg-black/30 px-4 text-sm font-semibold text-white outline-emerald-200 hover:bg-white/20 sm:px-5"
            >
              Xem phụ kiện
            </Link>
          </div>
        </motion.div>
      </MotionConfig>
    </section>
  );
}
