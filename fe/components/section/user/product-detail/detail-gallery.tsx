"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ImageOff, Tag } from "lucide-react";
import { cn } from "cn";

export function DetailGallery({ name, brand, images, current, onSelect }: {
  name: string;
  brand?: string;
  images: string[];
  current?: string;
  onSelect: (image: string) => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const [failedImages, setFailedImages] = useState<ReadonlySet<string>>(() => new Set());
  const index = Math.max(0, images.indexOf(current ?? ""));
  const currentBroken = !current || failedImages.has(current);

  function markImageFailed(src: string) {
    setFailedImages((prev) => {
      if (prev.has(src)) return prev;
      const next = new Set(prev);
      next.add(src);
      return next;
    });
  }

  function select(next: number) {
    const target = (next + images.length) % images.length;
    onSelect(images[target]);
    const thumb = strip.current?.children[target] as HTMLElement | undefined;
    if (thumb && strip.current) strip.current.scrollTo({ left: thumb.offsetLeft - strip.current.offsetLeft - 80, behavior: "smooth" });
  }
  const arrow = "grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-brand-600 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-brand-600";

  return (
    <section aria-label="Ảnh sản phẩm" className="relative rounded-[12px] bg-white p-4 sm:p-5">
      {brand && (
        <div className="absolute top-4 left-4 z-10 flex items-center gap-2 rounded-[8px] bg-neutral-50 px-2.5 py-1.5">
          <Tag aria-hidden="true" className="size-4 text-navy-400" />
          <p className="text-xs text-neutral-600">Thương hiệu <b className="font-semibold text-navy-900">{brand}</b></p>
        </div>
      )}
      <div className={cn("relative mx-auto aspect-[3/2] max-w-[460px]", brand && "mt-9")}>
        {!currentBroken ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={current}
            src={current}
            alt={`${name}, ảnh ${index + 1}`}
            fetchPriority="high"
            onError={() => markImageFailed(current)}
            className="absolute inset-0 size-full rounded-[10px] object-contain"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-[10px] bg-neutral-50 text-neutral-600">
            <ImageOff aria-hidden="true" className="size-10 text-neutral-400" />
            <span className="text-sm">Đang cập nhật ảnh sản phẩm</span>
          </div>
        )}
      </div>
      <svg aria-hidden="true" viewBox="0 0 830 150" fill="none" className="mx-auto -mt-8 block w-[92%] max-w-[480px] sm:-mt-10">
        <defs>
          <linearGradient id="detail-arc" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--color-brand-600)" stopOpacity="0" /><stop offset=".7" stopColor="var(--color-brand-600)" />
          </linearGradient>
        </defs>
        <path d="M2 4C2 78 187 138 402 138M828 4C828 78 643 138 428 138" stroke="url(#detail-arc)" strokeWidth="2.5" strokeDasharray="15 12" />
        <path d="M398 131l7 7-7 7M432 131l-7 7 7 7M409 138h12" stroke="var(--color-brand-600)" strokeWidth="2.5" />
      </svg>
      {images.length > 1 && (
        <div className="mx-auto mt-3 flex max-w-[460px] items-center gap-1">
          <button type="button" aria-label="Ảnh trước" onClick={() => select(index - 1)} className={arrow}><ChevronLeft className="size-4" /></button>
          <div ref={strip} className="flex min-w-0 flex-1 gap-2 overflow-x-auto [scrollbar-width:none]">
            {images.map((image, position) => (
              <button key={image} type="button" aria-label={`Xem ảnh ${position + 1} trên ${images.length}`} aria-pressed={image === current} onClick={() => select(position)}
                className={cn(
                  "aspect-[3/2] w-[calc((100%-1rem)/3)] shrink-0 cursor-pointer overflow-hidden rounded-[8px] border-2 bg-neutral-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-navy-900 sm:w-[calc((100%-2rem)/5)]",
                  image === current ? "border-brand-600" : "border-transparent hover:border-brand-200",
                )}>
                {failedImages.has(image) ? (
                  <span className="grid size-full place-items-center text-neutral-400">
                    <ImageOff aria-hidden="true" className="size-4" />
                  </span>
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={image}
                    alt=""
                    loading="lazy"
                    onError={() => markImageFailed(image)}
                    className="size-full object-cover"
                  />
                )}
              </button>
            ))}
          </div>
          <button type="button" aria-label="Ảnh tiếp theo" onClick={() => select(index + 1)} className={arrow}><ChevronRight className="size-4" /></button>
        </div>
      )}
    </section>
  );
}
