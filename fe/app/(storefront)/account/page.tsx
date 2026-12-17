import type { Metadata } from "next";
import { ProfilePanel } from "@/components/section/user/account/profile";

export const metadata: Metadata = { title: "Profile" };

export default function AccountPage() {
  return <ProfilePanel />;
}
