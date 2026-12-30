import type { Metadata } from "next";
import { AuthScreen } from "@/components/section/user/auth/auth-screen";

export const metadata: Metadata = { title: "Quên mật khẩu" };

export default function Page() {
  return <AuthScreen mode="forgot-password" />;
}
