export type Variant = {
  id: string;
  size?: string;
  color?: string;
  price: number;
  stock: number;
  image?: string;
};

export type Product = {
  slug: string;
  name: string;
  type: "bike" | "part";
  category: string;
  brand: string;
  description: string;
  image: string;
  images: string[];
  price: number;
  variants: Variant[];
  specs: Record<string, string>;
  featured: boolean;
  promotionEligible: boolean;
};

const images = "/images/cyclego";
const brand = "CycleGo";

export const products: Product[] = [
  {
    slug: "ridge-gravel-1",
    name: "Ridge Gravel 1",
    type: "bike",
    category: "Gravel",
    brand,
    description: "A gravel bike for long detours, broken pavement, and a weekend's worth of gear. A stable aluminum frame and generous tire clearance make it equally at home on the weekday commute.",
    image: images + "/gravel.webp",
    images: [images + "/gravel.webp", images + "/hero.webp"],
    price: 18490000,
    variants: [
      { id: "ridge-s-pine", size: "S", color: "Pine Green", price: 18490000, stock: 4 },
      { id: "ridge-m-pine", size: "M", color: "Pine Green", price: 18490000, stock: 7 },
      { id: "ridge-l-pine", size: "L", color: "Pine Green", price: 18490000, stock: 0 },
      { id: "ridge-m-slate", size: "M", color: "Slate", price: 18990000, stock: 3, image: images + "/gravel-slate.webp" },
    ],
    specs: { Frame: "6061 aluminum", Fork: "Carbon", Drivetrain: "1 × 11", Brakes: "Hydraulic disc", Wheels: "700c × 42 mm", "Pedal thread": "9/16 in" },
    featured: true,
    promotionEligible: false,
  },
  {
    slug: "tempo-road-2",
    name: "Tempo Road 2",
    type: "bike",
    category: "Road",
    brand,
    description: "An endurance road bike with a light carbon frame, a steady riding position, and clearance for comfortable 32 mm tires.",
    image: images + "/road.webp",
    images: [images + "/road.webp"],
    price: 24990000,
    variants: [
      { id: "tempo-s-chalk", size: "S", color: "Chalk", price: 24990000, stock: 3 },
      { id: "tempo-m-chalk", size: "M", color: "Chalk", price: 24990000, stock: 4 },
      { id: "tempo-l-chalk", size: "L", color: "Chalk", price: 24990000, stock: 2 },
    ],
    specs: { Frame: "Carbon", Fork: "Carbon", Drivetrain: "2 × 12", Brakes: "Hydraulic disc", Wheels: "700c × 32 mm", "Pedal thread": "9/16 in" },
    featured: true,
    promotionEligible: false,
  },
  {
    slug: "summit-trail-29",
    name: "Summit Trail 29",
    type: "bike",
    category: "Mountain",
    brand,
    description: "A 29-inch hardtail with confident handling and a 120 mm suspension fork for roots, loose corners, and weekend trails.",
    image: images + "/trail.webp",
    images: [images + "/trail.webp"],
    price: 15990000,
    variants: [
      { id: "summit-s-graphite", size: "S", color: "Graphite", price: 15990000, stock: 5 },
      { id: "summit-m-graphite", size: "M", color: "Graphite", price: 15990000, stock: 4 },
      { id: "summit-l-graphite", size: "L", color: "Graphite", price: 15990000, stock: 3 },
    ],
    specs: { Frame: "6061 aluminum", "Fork travel": "120 mm", Drivetrain: "1 × 12", Brakes: "Hydraulic disc", Wheels: "29 × 2.35 in", "Pedal thread": "9/16 in" },
    featured: true,
    promotionEligible: false,
  },
  {
    slug: "trailgrip-platform-pedals",
    name: "TrailGrip Platform Pedals",
    type: "part",
    category: "Pedals",
    brand,
    description: "A pair of low-profile aluminum flat pedals with replaceable pins, sealed bearings, and a wide platform for everyday grip.",
    image: images + "/pedals.webp",
    images: [images + "/pedals.webp", images + "/parts.webp"],
    price: 890000,
    variants: [{ id: "trailgrip-pine", color: "Pine Green", price: 890000, stock: 12 }],
    specs: { Body: "Anodized aluminum", "Axle thread": "9/16 in", Bearings: "Sealed cartridge", Compatibility: "Cranks with a 9/16-inch pedal thread" },
    featured: true,
    promotionEligible: true,
  },
  {
    slug: "allroad-gravel-tire",
    name: "Allroad Gravel Tire",
    type: "part",
    category: "Tires",
    brand,
    description: "A supple gravel tire with a fast center tread and angled shoulders for grip on loose surfaces.",
    image: images + "/tires.webp",
    images: [images + "/tires.webp", images + "/parts.webp"],
    price: 760000,
    variants: [
      { id: "allroad-40-black", size: "700c × 40 mm", color: "Black", price: 760000, stock: 8 },
      { id: "allroad-42-black", size: "700c × 42 mm", color: "Black", price: 790000, stock: 12 },
    ],
    specs: { Casing: "120 TPI", Bead: "Folding", Setup: "Tubeless ready", Compatibility: "700c rims with adequate tire clearance" },
    featured: true,
    promotionEligible: true,
  },
  {
    slug: "shift-11-cassette",
    name: "Shift 11 Cassette",
    type: "part",
    category: "Drivetrain",
    brand,
    description: "An 11-speed steel cassette with a wide climbing range and evenly spaced steps through the middle gears.",
    image: images + "/cassette.webp",
    images: [images + "/cassette.webp", images + "/parts.webp"],
    price: 1290000,
    variants: [{ id: "shift-11-46", size: "11–46T", price: 1290000, stock: 6 }],
    specs: { Speeds: "11", Range: "11–46T", Material: "Nickel-plated steel", Compatibility: "HG freehub and 11-speed derailleur rated for 46T" },
    featured: true,
    promotionEligible: true,
  },
];

const priceFormatter = new Intl.NumberFormat("en-VN", {
  style: "currency",
  currency: "VND",
  currencyDisplay: "narrowSymbol",
  maximumFractionDigits: 0,
});

export function formatPrice(amount: number) {
  return priceFormatter.format(amount);
}
