import { ArrowRight, ArrowUpRight, CircleHelp, Tag } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { formatPrice, products } from "@/lib/storefront/catalog";
import { HomeHero } from "./home-hero";

const bikesHref = "/products?type=bike";
const componentsHref = "/products?type=part";

const gravel = {
  name: "Gravel bikes",
  image: "/images/cyclego/gravel.webp",
  href: `${bikesHref}&category=Gravel`,
};

const categories = [
  gravel,
  { name: "Road bikes", image: "/images/cyclego/road.webp", href: `${bikesHref}&category=Road` },
  {
    name: "Mountain bikes",
    image: "/images/cyclego/trail.webp",
    href: `${bikesHref}&category=Mountain`,
  },
  { name: "Components", image: "/images/cyclego/parts.webp", href: componentsHref },
];

const homeLinks = [
  {
    title: "Current deals",
    description: "See the latest offers on bikes and components.",
    href: "/promotions",
    label: "View deals",
    icon: Tag,
  },
  {
    title: "Need a hand?",
    description: "Find help with bike sizing, part compatibility, and orders.",
    href: "/support",
    label: "Get support",
    icon: CircleHelp,
  },
];

export function HomePage() {
  return (
    <main className="mx-auto w-full max-w-7xl space-y-12 px-4 pt-4 pb-14 sm:space-y-16 sm:px-6 sm:pt-6 sm:pb-18 lg:space-y-20 lg:px-8">
      <HomeHero />
      <Categories />
      <FeaturedProducts type="bike" title="Featured bikes" browseLabel="Shop all bikes" />
      <GravelFeature />
      <FeaturedProducts
        type="part"
        title="Featured components"
        browseLabel="Shop all components"
      />
      <div className="grid gap-4 sm:grid-cols-2 sm:gap-6">
        {homeLinks.map(({ title, description, href, label, icon: Icon }) => (
          <section
            key={href}
            className="flex flex-col items-start gap-4 rounded-2xl border border-emerald-100 bg-emerald-50 px-5 py-6 sm:flex-row sm:px-6"
          >
            <div className="grid size-11 shrink-0 place-items-center rounded-xl border border-emerald-100 bg-white text-emerald-800">
              <Icon aria-hidden="true" className="size-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight">{title}</h2>
              <p className="mt-1 text-sm leading-6 text-zinc-600">{description}</p>
              <Link
                href={href}
                className="mt-2 inline-flex min-h-10 items-center gap-2 rounded-sm text-sm font-semibold text-emerald-800 hover:underline"
              >
                {label} <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}

function Categories() {
  return (
    <section aria-labelledby="category-title">
      <h2 id="category-title" className="text-3xl font-bold tracking-tight sm:text-4xl">
        Shop by category
      </h2>
      <ul className="mt-5 grid grid-cols-2 gap-3 sm:mt-6 sm:gap-4 lg:grid-cols-4 lg:gap-5">
        {categories.map(({ name, image, href }) => (
          <li key={name}>
            <Link
              href={href}
              className="group block overflow-hidden rounded-2xl border border-zinc-200 bg-white hover:border-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              <div className="relative aspect-[3/2] overflow-hidden bg-emerald-50">
                <Image
                  src={image}
                  alt=""
                  fill
                  sizes="(min-width: 1280px) 290px, (min-width: 1024px) 25vw, 50vw"
                  className="object-cover"
                />
              </div>
              <div className="flex min-h-14 items-center justify-between gap-1.5 px-3 py-2.5 sm:px-4">
                <span className="text-sm leading-tight font-semibold sm:text-base">{name}</span>
                <ArrowUpRight
                  aria-hidden="true"
                  className="size-4 shrink-0 text-emerald-800 group-hover:text-emerald-600"
                />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function FeaturedProducts({
  type,
  title,
  browseLabel,
}: {
  type: "bike" | "part";
  title: string;
  browseLabel: string;
}) {
  const featured = products.filter((product) => product.type === type && product.featured).slice(0, 3);
  if (!featured.length) return null;

  const headingId = `featured-${type}`;

  return (
    <section aria-labelledby={headingId}>
      <div className="flex flex-wrap items-end justify-between gap-x-5 gap-y-2">
        <h2 id={headingId} className="text-3xl font-bold tracking-tight sm:text-4xl">
          {title}
        </h2>
        <Link
          href={type === "bike" ? bikesHref : componentsHref}
          className="inline-flex min-h-10 items-center gap-2 rounded-sm text-sm font-semibold text-emerald-800 hover:underline"
        >
          {browseLabel} <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
      <ul className="mt-4 grid gap-4 sm:mt-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
        {featured.map((product) => (
          <li key={product.slug}>
            <Link
              href={`/products/${product.slug}`}
              className="group flex h-full flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white hover:border-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              <div className="relative aspect-[3/2] overflow-hidden bg-zinc-100">
                <Image
                  src={product.image}
                  alt=""
                  fill
                  sizes="(min-width: 1280px) 389px, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                  className="object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col p-4 sm:p-5">
                <p className="text-xs font-semibold tracking-wide text-zinc-600 uppercase">
                  {product.brand}
                </p>
                <h3 className="mt-1 text-lg leading-6 font-bold tracking-tight group-hover:text-emerald-800">
                  {product.name}
                </h3>
                <div className="mt-auto flex items-center justify-between gap-3 pt-4">
                  <span className="font-semibold text-emerald-800 tabular-nums">
                    {formatPrice(product.price)}
                  </span>
                  <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-emerald-800" />
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function GravelFeature() {
  return (
    <section
      aria-labelledby="gravel-feature-title"
      className="grid overflow-hidden rounded-2xl border border-emerald-100 bg-emerald-50 sm:rounded-3xl md:grid-cols-2"
    >
      <div className="relative min-h-56 bg-emerald-100 sm:min-h-70">
        <Image
          src={gravel.image}
          alt=""
          fill
          sizes="(min-width: 1280px) 608px, (min-width: 768px) 50vw, 100vw"
          className="object-cover"
        />
      </div>
      <div className="flex flex-col items-start justify-center p-6 sm:p-9 lg:p-13">
        <h2
          id="gravel-feature-title"
          className="text-3xl font-bold tracking-tight text-emerald-950 lg:text-5xl"
        >
          Take the gravel route
        </h2>
        <p className="mt-3 max-w-[42ch] leading-7 text-zinc-700">
          Wider tires and a steadier riding position make gravel bikes a good choice for mixed
          days on pavement and dirt.
        </p>
        <Link
          href={gravel.href}
          className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg border border-emerald-200 bg-white px-4 text-sm font-semibold text-emerald-900 hover:bg-emerald-100"
        >
          Explore gravel bikes <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </section>
  );
}
