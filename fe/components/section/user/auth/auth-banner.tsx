import Image from "next/image";
import { CycleGoLogo } from "@/components/cyclego-logo";
import styles from "./journey.module.css";

const trail = "M24 98 C53 98 52 73 83 81 S135 99 148 83 S115 58 149 52 S206 83 230 65 S219 28 252 34 S288 75 322 59 S354 28 396 28";

function Contours() {
  return (
    <svg aria-hidden="true" className="absolute inset-0 size-full opacity-20" viewBox="0 0 500 260" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" strokeWidth=".7">
      {Array.from({ length: 21 }, (_, i) => (
        <g key={i} transform={`translate(250 130) scale(${1 + i * .075}) translate(-250 -130)`}>
          <path d="M-50 170 Q90 230 111 146 T196 71 Q231 68 248 -30" />
          <path d="M550 110 C460 55 424 98 427 128 S345 136 310 196 S255 201 226 290" />
        </g>
      ))}
    </svg>
  );
}

export function AuthBanner() {
  return (
    <aside className="relative isolate flex min-h-22 flex-col justify-between gap-2 overflow-hidden bg-navy-900 px-4 py-3 text-white sm:min-h-28 sm:p-6 lg:p-8">
      <Image src="/images/cyclego/da-lat.webp" alt="" fill preload sizes="(min-width: 1200px) 600px, (min-width: 1024px) 52vw, (min-width: 512px) 512px, 100vw"
        className={`-z-30 object-cover object-[center_36%] lg:object-center ${styles.photo}`} />
      <div className={`absolute inset-0 -z-20 ${styles.shade}`} />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-full lg:h-[43%]" style={{ maskImage: "linear-gradient(to top, black 30%, transparent 100%)", WebkitMaskImage: "linear-gradient(to top, black 30%, transparent 100%)" }}><Contours /></div>
      <CycleGoLogo className="h-auto w-36" />
      <div>
        <h2 className="hidden text-4xl leading-tight font-bold tracking-tight lg:block">
          Mỗi vòng đạp, một cung đường mới.
        </h2>
        <svg aria-hidden="true" viewBox="0 0 420 136" className="hidden w-full max-w-[28rem] text-amber-300 lg:mt-2 lg:block">
          <path d={trail} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" pathLength="1" className={styles.route} />
          {[[24,98],[149,52],[322,59],[396,28]].map(([x,y], i) => (
            <g key={x} className={styles.pin} style={{ animationDelay: `${[0, 360, 750, 980][i]}ms` }}>
              <circle cx={x} cy={y} r={i === 0 || i === 3 ? 8 : 5} fill="var(--color-navy-900)" stroke="currentColor" strokeWidth="2" />
              <circle cx={x} cy={y} r="2.5" fill="currentColor" />
            </g>
          ))}
          <g fill="white" fontSize="13" fontWeight="600">
            <text x="15" y="126">Xuất phát</text>
            <text x="378" y="21" textAnchor="end">Về đích</text>
          </g>
        </svg>
        <p className="text-sm font-semibold lg:sr-only">Xuất phát <span className="text-amber-300">⟶</span> Về đích</p>
      </div>
    </aside>
  );
}
