import type { Metadata } from "next";
import { AddressesPanel } from "@/components/section/user/account/addresses";

export const metadata: Metadata = { title: "Delivery addresses" };

export default function AddressesPage() {
  return <AddressesPanel />;
}
