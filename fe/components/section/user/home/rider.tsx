import Image from "next/image";
import { frames, sourcesOf, turnOf } from "@/lib/ride-sequence";

// Silhouettes use the 1254px source coordinates. The same bike always sits
// between the far leg and the rider's foreground leg, hands and bottle.
const legs = {
  stand: [
    "M320 490H750V635L613 889L515 875L465 805Z",
    "M316 460L488 450L510 702L482 923L470 1139L590 1190V1254H376L394 977L377 690L355 562L315 535Z",
    575,
    1164,
    601,
    880,
  ],
  down: [
    "M350 454H742V610L624 927H527Z",
    "M322 440H538L570 655L568 792L557 1040L642 1135V1184H465L484 973L459 752L441 681L368 547L317 533Z",
    567,
    1167,
    605,
    905,
  ],
  back: [
    "M470 415L707 480L691 726L666 965L695 1023Q711 1066 674 1071H609L558 896Z",
    "M312 412L523 412L610 655L607 750L445 891L380 970L466 1029V1072H295L288 999L317 952L395 807L473 706L363 547L312 529Z",
    396,
    1060,
    683,
    1060,
  ],
  up: [
    "M423 500L488 500L485 650L450 682L447 810L449 1004L411 1105L551 1154Q568 1199 482 1198H363L366 1027L358 868L391 771L384 646Z",
    "M313 397H745L686 563L616 663L575 761L666 826L654 854L577 862L479 817L484 753L532 655L548 575L368 562L315 533Z",
    580,
    854,
    494,
    1180,
  ],
  forward: [
    "M427 444H616L573 783L422 938L390 998L430 1073L407 1086H302L312 942L376 849L436 781Z",
    "M314 395H736L729 628L675 938L777 999V1034H584L607 790L619 631L530 606L361 545L314 527Z",
    719,
    1034,
    377,
    1072,
  ],
} as const;
const parts = {
  body: "M0 0H1254V536H0Z M712 510H950L1004 539L1031 582L1014 620L949 618L885 575L715 605Z",
  bottle: "M604 856L699 700L753 716L733 762L634 888L604 883Z",
  lift: "M431 390H635L787 545L701 765L630 748L629 601L461 493Z",
  lower: "M536 475L743 562V809H667V742L608 674Z",
  drop: "M541 471H658L752 745L719 823H620L625 691Z",
};
// Near and far pedal positions of the in-between poses, without silhouettes.
const turns: Record<string, readonly [number, number, number, number]> = {
  "12": [467, 1147, 685, 920],
  "23": [432, 913, 662, 1131],
  "34": [685, 920, 467, 1147],
  "41": [662, 1131, 432, 913],
};
function pose(name: string) {
  const turn = turnOf(name);
  if (turn) return ["", "", ...turns[turn]] as const;
  if (name.startsWith("intro")) return legs.stand;
  if (name === "ride-02" || name === "coast-02") return legs.back;
  if (name === "ride-03" || name === "coast-03") return legs.up;
  if (name === "ride-04") return legs.forward;
  return legs.down;
}
function arm(name: string) {
  switch (name) {
    case "lift":
      return parts.lift;
    case "release-04":
      return parts.lower;
    case "release-05":
      return parts.drop;
    case "reach":
      return "M485 407H865L845 603L676 623L491 505Z";
    default:
      return "";
  }
}

export function Rider() {
  return (
    <div
      className="cg-rider"
      role="img"
      aria-label="Tay đua áo cam trên xe đạp đường trường màu kem"
    >
      <Image
        className="cg-ivory"
        src="/images/cyclego/young/ivory.webp"
        width={1350}
        height={900}
        alt=""
        unoptimized
        loading="eager"
        decoding="sync"
        fetchPriority="high"
      />
      {frames.map((name, index) => {
        const [far, near, x, y, farX, farY] = pose(name);
        const mounted = index < frames.indexOf("lift");
        const layered = !far;
        const [farSrc, nearSrc] = sourcesOf(name).map(
          (file) => `/images/cyclego/young/${file}.webp`,
        );
        return (
          <div key={name} data-frame={name}>
            <svg width="0" height="0" aria-hidden="true">
              <defs>
                <clipPath id={`back-${name}`} clipPathUnits="objectBoundingBox">
                  <path transform={`scale(${1 / 1254})`} d={far} />
                </clipPath>
                <clipPath
                  id={`front-${name}`}
                  clipPathUnits="objectBoundingBox"
                >
                  {[
                    layered ? "" : parts.body,
                    near,
                    arm(name),
                    mounted ? parts.bottle : "",
                  ]
                    .filter(Boolean)
                    .map((d, i) => (
                      <path key={i} transform={`scale(${1 / 1254})`} d={d} />
                    ))}
                </clipPath>
              </defs>
            </svg>
            <svg
              className="cg-crank-far"
              viewBox="0 0 1254 1254"
              aria-hidden="true"
            >
              <path
                d={`M554 1030L${farX} ${farY}`}
                stroke="#242426"
                strokeWidth="22"
                strokeLinecap="round"
              />
            </svg>
            <Image
              src={farSrc}
              alt=""
              fill
              unoptimized
              loading="eager"
              decoding="sync"
              style={layered ? undefined : { clipPath: `url(#back-${name})` }}
            />
            <svg
              className="cg-drive"
              viewBox="0 0 1254 1254"
              fill="none"
              stroke="#151517"
              strokeLinecap="round"
            >
              <path d={`M554 1030L${x} ${y}`} strokeWidth="27" />
              <path d={`M${x - 27} ${y}h54`} strokeWidth="13" />
              <path
                d="M646 888L619 875L610 839L633 810L685 827"
                strokeWidth="7"
              />
            </svg>
            {layered && mounted && (
              <Image
                className="cg-mounted"
                src="/images/cyclego/young/ride-01.webp"
                alt=""
                fill
                unoptimized
                loading="eager"
                decoding="sync"
                style={{ clipPath: `url(#front-${name})` }}
              />
            )}
            <Image
              className="cg-front"
              src={nearSrc}
              alt=""
              fill
              unoptimized
              loading="eager"
              decoding="sync"
              fetchPriority={index === 0 ? "high" : "low"}
              style={layered ? undefined : { clipPath: `url(#front-${name})` }}
            />
          </div>
        );
      })}
      <span className="cg-frame-logo" />
    </div>
  );
}
