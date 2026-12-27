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
    category: "Xe gravel",
    brand,
    description: "Xe gravel phù hợp với chuyến đi dài, mặt đường gồ ghề và hành lý cuối tuần. Khung nhôm vững chắc cùng khoảng hở lốp rộng cũng thuận tiện cho việc đi làm hằng ngày.",
    image: images + "/gravel.webp",
    images: [images + "/gravel.webp", images + "/hero.webp"],
    price: 18490000,
    variants: [
      { id: "ridge-s-pine", size: "S", color: "Xanh thông", price: 18490000, stock: 4 },
      { id: "ridge-m-pine", size: "M", color: "Xanh thông", price: 18490000, stock: 7 },
      { id: "ridge-l-pine", size: "L", color: "Xanh thông", price: 18490000, stock: 0 },
      { id: "ridge-m-slate", size: "M", color: "Xám đá", price: 18990000, stock: 3, image: images + "/gravel-slate.webp" },
    ],
    specs: { "Khung": "Nhôm 6061", "Phuộc": "Carbon", "Bộ truyền động": "1 × 11", "Phanh": "Phanh đĩa thủy lực", "Bánh xe": "700c × 42 mm", "Ren bàn đạp": "9/16 in" },
    featured: true,
    promotionEligible: false,
  },
  {
    slug: "tempo-road-2",
    name: "Tempo Road 2",
    type: "bike",
    category: "Xe đường trường",
    brand,
    description: "Xe đường trường dành cho hành trình dài với khung carbon nhẹ, tư thế lái ổn định và khoảng hở đủ cho lốp 32 mm.",
    image: images + "/road.webp",
    images: [images + "/road.webp"],
    price: 24990000,
    variants: [
      { id: "tempo-s-chalk", size: "S", color: "Trắng phấn", price: 24990000, stock: 3 },
      { id: "tempo-m-chalk", size: "M", color: "Trắng phấn", price: 24990000, stock: 4 },
      { id: "tempo-l-chalk", size: "L", color: "Trắng phấn", price: 24990000, stock: 2 },
    ],
    specs: { "Khung": "Carbon", "Phuộc": "Carbon", "Bộ truyền động": "2 × 12", "Phanh": "Phanh đĩa thủy lực", "Bánh xe": "700c × 32 mm", "Ren bàn đạp": "9/16 in" },
    featured: true,
    promotionEligible: false,
  },
  {
    slug: "summit-trail-29",
    name: "Summit Trail 29",
    type: "bike",
    category: "Xe địa hình",
    brand,
    description: "Xe địa hình bánh 29 inch với khung đuôi cứng và phuộc trước hành trình 120 mm giúp bạn điều khiển xe trên đường mòn, qua rễ cây và những khúc cua có sỏi.",
    image: images + "/trail.webp",
    images: [images + "/trail.webp"],
    price: 15990000,
    variants: [
      { id: "summit-s-graphite", size: "S", color: "Xám than", price: 15990000, stock: 5 },
      { id: "summit-m-graphite", size: "M", color: "Xám than", price: 15990000, stock: 4 },
      { id: "summit-l-graphite", size: "L", color: "Xám than", price: 15990000, stock: 3 },
    ],
    specs: { "Khung": "Nhôm 6061", "Hành trình phuộc": "120 mm", "Bộ truyền động": "1 × 12", "Phanh": "Phanh đĩa thủy lực", "Bánh xe": "29 × 2.35 in", "Ren bàn đạp": "9/16 in" },
    featured: true,
    promotionEligible: false,
  },
  {
    slug: "trailgrip-platform-pedals",
    name: "TrailGrip Platform Pedals",
    type: "part",
    category: "Bàn đạp",
    brand,
    description: "Bàn đạp phẳng bằng nhôm, thân mỏng, có chốt bám thay được, vòng bi kín và mặt đạp rộng.",
    image: images + "/pedals.webp",
    images: [images + "/pedals.webp", images + "/parts.webp"],
    price: 890000,
    variants: [{ id: "trailgrip-pine", color: "Xanh thông", price: 890000, stock: 12 }],
    specs: { "Thân": "Nhôm anốt hóa", "Ren trục": "9/16 in", "Vòng bi": "Vòng bi kín", "Tương thích": "Tay quay có ren bàn đạp 9/16 inch" },
    featured: true,
    promotionEligible: true,
  },
  {
    slug: "allroad-gravel-tire",
    name: "Allroad Gravel Tire",
    type: "part",
    category: "Lốp xe",
    brand,
    description: "Lốp gravel mềm với gai giữa lăn nhanh và gai vai nghiêng giúp bám đường trên nền đất rời.",
    image: images + "/tires.webp",
    images: [images + "/tires.webp", images + "/parts.webp"],
    price: 760000,
    variants: [
      { id: "allroad-40-black", size: "700c × 40 mm", color: "Đen", price: 760000, stock: 8 },
      { id: "allroad-42-black", size: "700c × 42 mm", color: "Đen", price: 790000, stock: 12 },
    ],
    specs: { "Mật độ sợi": "120 TPI", "Tanh lốp": "Tanh gấp", "Kiểu lắp": "Hỗ trợ lắp không săm", "Tương thích": "Vành 700c có đủ khoảng hở cho lốp" },
    featured: true,
    promotionEligible: true,
  },
  {
    slug: "shift-11-cassette",
    name: "Shift 11 Cassette",
    type: "part",
    category: "Bộ truyền động",
    brand,
    description: "Líp thép 11 tốc độ với dải truyền rộng để leo dốc và các bước chuyển đều ở nhóm số giữa.",
    image: images + "/cassette.webp",
    images: [images + "/cassette.webp", images + "/parts.webp"],
    price: 1290000,
    variants: [{ id: "shift-11-46", size: "11–46T", price: 1290000, stock: 6 }],
    specs: { "Số tốc độ": "11", "Dải răng": "11–46T", "Vật liệu": "Thép mạ niken", "Tương thích": "Cối líp HG và củ đề 11 tốc độ hỗ trợ líp 46 răng" },
    featured: true,
    promotionEligible: true,
  },
];

const priceFormatter = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  currencyDisplay: "narrowSymbol",
  maximumFractionDigits: 0,
});

export function formatPrice(amount: number) {
  return priceFormatter.format(amount);
}
