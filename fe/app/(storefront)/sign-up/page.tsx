import type { Metadata } from "next";
import { AuthScreen } from "@/components/section/user/auth/auth-screen";

export const metadata: Metadata = { title: "Create an account" };

export default function SignUpPage() {
  return <AuthScreen mode="sign-up" />;
}
