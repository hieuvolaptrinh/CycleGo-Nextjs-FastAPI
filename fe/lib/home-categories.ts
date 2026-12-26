export type Category = { name: string; slug: string };

// GET /categories also returns accessories and has no product_type field.
const lines = [
  { image: "gravel", aliases: ["gravel", "duong soi"] },
  { image: "road", aliases: ["road", "duong truong", "dua"] },
  { image: "trail", aliases: ["mountain", "mtb", "dia hinh", "trail"] },
];

function lineName(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d")
    .replace(/[-_\s]+/g, " ").trim().replace(/^xe (dap )?/, "").replace(/ bikes?$/, "");
}

export function homeCategories(categories: Category[]) {
  const valid = categories.filter((item) => item?.name?.trim() && item.slug?.trim());
  return lines.flatMap(({ image, aliases }) => {
    const category = valid.find(({ name }) => aliases.includes(lineName(name)))
      ?? valid.find(({ name, slug }) => aliases.includes(lineName(slug))
        && !lines.some((line) => line.aliases.includes(lineName(name))));
    if (!category) return [];
    const query = new URLSearchParams({ type: "bike", category: category.slug });
    return [{ ...category, image, href: `/products?${query}` }];
  });
}
