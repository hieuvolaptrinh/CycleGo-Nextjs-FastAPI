"use client";

import { type ReactNode } from "react";
import { usePathname } from "next/navigation";

const authPaths = new Set(["/sign-in", "/sign-up", "/forgot-password", "/verify-email"]);

export function StorefrontHeaderContent({ shop, auth }: { shop: ReactNode; auth: ReactNode }) {
  const pathname = usePathname();
  return authPaths.has(pathname) ? auth : shop;
}
