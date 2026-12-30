import Image from "next/image";
import Link from "next/link";

const visuals: Record<string, { src: string; panel: string }> = {
  bike: { src: "/images/cyclego/alpine-bike-1.webp", panel: "bg-brand-600" },
  road: { src: "/images/cyclego/alpine-bike-1.webp", panel: "bg-brand-600" },
  gravel: { src: "/images/cyclego/hero-preview-2.webp", panel: "bg-brand-600" },
  // The orange bike needs a light panel to stand out.
  trail: { src: "/images/cyclego/hero-preview-0.webp", panel: "bg-brand-100" },
  part: { src: "/images/cyclego/cinematic/helmet.webp", panel: "bg-brand-600" },
};

export function CatalogHero({ title, description, visual, parent }: {
  title: string;
  description: string;
  visual: string;
  parent?: { label: string; href: string };
}) {
  const { src, panel } = visuals[visual] ?? visuals.bike;
  const square = visual === "part";
  return (
    <header className="relative isolate overflow-hidden bg-navy-900 text-white">
      <div aria-hidden="true"
        className={`absolute inset-y-0 right-0 -z-10 w-[46%] [clip-path:polygon(28%_0,100%_0,100%_100%,0_100%)] ${panel}`} />
      <div className="relative mx-auto flex min-h-[104px] max-w-7xl flex-col justify-center px-4 py-3 sm:min-h-32 sm:px-6 lg:min-h-[170px] lg:px-8">
        <Image src={src} alt="" width={square ? 720 : 1024} height={square ? 720 : 556} unoptimized loading="eager" fetchPriority="high"
          className={`pointer-events-none absolute top-1/2 h-auto -translate-y-1/2 drop-shadow-[0_9px_8px_rgb(0_0_0/28%)] ${
            square ? "right-[8%] w-[92px] sm:right-[12%] sm:w-[118px] lg:w-[158px]" : "right-2 w-[164px] sm:right-[6%] sm:w-[212px] lg:w-[288px]"
          }`} />
        <div className="relative w-[58%] sm:w-1/2">
          <nav aria-label="Đường dẫn" className="flex flex-wrap gap-x-2 text-xs text-navy-200">
            <Link href="/" className="hover:text-white hover:underline">Trang chủ</Link>
            {parent && <><span aria-hidden="true">/</span><Link href={parent.href} className="hover:text-white hover:underline">{parent.label}</Link></>}
            <span aria-hidden="true">/</span><span aria-current="page" className="text-white">{title}</span>
          </nav>
          <h1 className="mt-1 text-[clamp(1.5rem,4vw,2.75rem)] leading-[1.15] font-extrabold tracking-[-0.04em] text-balance uppercase">{title}</h1>
          <p className="mt-1 text-sm leading-6 text-navy-100 max-lg:hidden">{description}</p>
        </div>
      </div>
    </header>
  );
}
