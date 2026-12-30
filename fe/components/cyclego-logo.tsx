import Image from "next/image";

export function CycleGoLogo({ compact = false, className }: { compact?: boolean; className: string }) {
  return (
    <Image
      src={compact ? "/images/cyclego/mark.svg" : "/images/cyclego/logo.svg"}
      alt="CycleGo"
      width={compact ? 120 : 526}
      height={110}
      className={className}
      unoptimized
      loading="eager"
    />
  );
}
