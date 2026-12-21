import type { Metadata } from "next";
import { AuthScreen } from "@/components/section/user/auth/auth-screen";

export const metadata: Metadata = { title: "Đăng ký tài khoản" };

export default function SignUpPage() {
  return <AuthScreen mode="sign-up" />;
}
