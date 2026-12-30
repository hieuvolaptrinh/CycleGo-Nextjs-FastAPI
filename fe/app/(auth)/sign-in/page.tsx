import type { Metadata } from "next";
import { AuthScreen } from "@/components/section/user/auth/auth-screen";

export const metadata: Metadata = { title: "Đăng nhập" };

export default function SignInPage() {
  return <AuthScreen mode="sign-in" />;
}
