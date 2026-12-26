import type { Metadata } from "next";
import { AccountShell } from "@/components/section/user/account/account-shell";
import { ProfilePanel } from "@/components/section/user/account/profile";

export const metadata: Metadata = { title: "Hồ sơ cá nhân" };

export default function AccountPage() {
  return <AccountShell><ProfilePanel /></AccountShell>;
}
