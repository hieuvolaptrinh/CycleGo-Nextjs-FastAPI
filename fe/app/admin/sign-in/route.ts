import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { adminSignInUrl } from "@/lib/admin-guard";

export function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  redirect(adminSignInUrl(searchParams.get("next"), searchParams.get("reason")));
}
