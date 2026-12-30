import type { Metadata } from "next";
import { AuthScreen } from "@/components/section/user/auth/auth-screen";

export const metadata: Metadata = { title: "Xác thực email" };

export default function Page() {
  return <AuthScreen mode="verify-email" />;
}
