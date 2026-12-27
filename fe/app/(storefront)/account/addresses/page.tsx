import type { Metadata } from "next";
import { AccountShell } from "@/components/section/user/account/account-shell";
import { AddressesPanel } from "@/components/section/user/account/addresses";

export const metadata: Metadata = { title: "Sổ địa chỉ" };

export default function AddressesPage() {
  return <AccountShell><AddressesPanel /></AccountShell>;
}
