"use client";

import * as React from "react";
import Image from "next/image";
import { Bike, ChevronLeft, ChevronRight, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel";

interface ProductGalleryProps {
  productName: string;
  productType: "bike" | "part";
  images: string[];
  activeImage?: string;
}

export function ProductGallery({
  productName,
  productType,
  images,
  activeImage,
}: ProductGalleryProps) {
  const [api, setApi] = React.useState<CarouselApi>();
  const [selectedIndex, setSelectedIndex] = React.useState(0);

  // Sync current slide index from Embla events
  React.useEffect(() => {
    if (!api) return;
    const onSelect = () => {
      setSelectedIndex(api.selectedScrollSnap());
    };
    api.on("select", onSelect);
    api.on("reInit", onSelect);
    return () => {
      api.off("select", onSelect);
      api.off("reInit", onSelect);
    };
  }, [api]);

  // When selected variant specifies an image, scroll Embla to that slide
  React.useEffect(() => {
    if (!api || !activeImage) return;
    const targetIdx = images.indexOf(activeImage);
    if (targetIdx >= 0 && targetIdx !== api.selectedScrollSnap()) {
      api.scrollTo(targetIdx);
    }
  }, [api, activeImage, images]);

  if (images.length === 0) {
    return (
      <div className="flex aspect-[4/3] w-full flex-col items-center justify-center rounded-2xl border border-[#D8EAE0] bg-[#F6FBF8] text-[#047857]/40">
        {productType === "bike" ? (
          <Bike className="size-16" />
        ) : (
          <Wrench className="size-14" />
        )}
        <span className="mt-2 text-xs font-medium text-slate-400">
          Image coming soon
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="relative overflow-hidden rounded-2xl border border-[#D8EAE0] bg-white shadow-2xs">
        <Carousel
          setApi={setApi}
          opts={{ loop: images.length > 1, align: "start" }}
          className="w-full"
        >
          <CarouselContent className="-ml-0">
            {images.map((src, index) => (
              <CarouselItem key={src} className="pl-0">
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F6FBF8]">
                  <Image
                    src={src}
                    alt={`${productName} — view ${index + 1}`}
                    fill
                    priority={index === 0}
                    sizes="(max-width: 1024px) 100vw, 55vw"
                    className="object-cover"
                  />
                </div>
              </CarouselItem>
            ))}
          </CarouselContent>
        </Carousel>

        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => api?.scrollPrev()}
              aria-label="Previous product image"
              className="absolute top-1/2 left-3 z-10 flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-[#D8EAE0] bg-white/90 text-slate-700 shadow-sm backdrop-blur-xs transition-all hover:border-[#047857] hover:bg-white hover:text-[#047857]"
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => api?.scrollNext()}
              aria-label="Next product image"
              className="absolute top-1/2 right-3 z-10 flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-[#D8EAE0] bg-white/90 text-slate-700 shadow-sm backdrop-blur-xs transition-all hover:border-[#047857] hover:bg-white hover:text-[#047857]"
            >
              <ChevronRight className="size-4" />
            </button>

            <div className="pointer-events-none absolute right-3 bottom-3 z-10 rounded-full bg-slate-900/75 px-2.5 py-1 text-xs font-medium text-white tabular-nums backdrop-blur-xs">
              {selectedIndex + 1} / {images.length}
            </div>
          </>
        )}
      </div>

      {/* Thumbnail Strip */}
      {images.length > 1 && (
        <div
          className="flex gap-2.5 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Product gallery thumbnails"
        >
          {images.map((src, index) => {
            const active = index === selectedIndex;
            return (
              <button
                key={src}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`View image ${index + 1} of ${images.length}`}
                onClick={() => api?.scrollTo(index)}
                className={cn(
                  "relative aspect-[4/3] w-20 shrink-0 overflow-hidden rounded-xl border bg-[#F6FBF8] transition-all sm:w-24",
                  active
                    ? "border-[#047857] ring-2 ring-[#047857]/30"
                    : "border-[#D8EAE0] opacity-75 hover:border-[#047857]/50 hover:opacity-100"
                )}
              >
                <Image
                  src={src}
                  alt={`${productName} thumbnail ${index + 1}`}
                  fill
                  sizes="96px"
                  className="object-cover"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
