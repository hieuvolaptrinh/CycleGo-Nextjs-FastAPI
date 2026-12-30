"use client"

import { CycleGoLogo } from "@/components/cyclego-logo";
import * as React from "react"
import { Bike, Package } from "lucide-react"
import { cn } from "cn"

interface ProductThumbnailProps {
  src?: string
  alt: string
  isBike?: boolean
  className?: string
  imgClassName?: string
}

export function ProductThumbnail({
  src,
  alt,
  isBike = false,
  className,
  imgClassName,
}: ProductThumbnailProps) {
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null)
  const showImage = Boolean(src) && failedSrc !== src

  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-emerald-900/10 bg-[#F6FBF8]",
        className
      )}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onError={() => setFailedSrc(src ?? null)}
          className={cn(
            "h-full w-full object-cover transition-transform duration-300",
            imgClassName
          )}
        />
      ) : (
        <div className="flex flex-col items-center justify-center gap-1 p-2 text-[#047857]/60">
          {isBike ? (
            <Bike className="size-7" aria-hidden="true" />
          ) : (
            <Package className="size-6" aria-hidden="true" />
          )}
          <CycleGoLogo className="h-auto w-12 max-w-full" />
        </div>
      )}
    </div>
  )
}
