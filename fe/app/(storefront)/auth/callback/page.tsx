import type { Metadata } from "next";
import { OAuthCallback } from "@/components/section/user/auth/oauth-callback";

export const metadata: Metadata = { title: "Đang đăng nhập" };

export default function OAuthCallbackPage() {
  return <OAuthCallback />;
}
