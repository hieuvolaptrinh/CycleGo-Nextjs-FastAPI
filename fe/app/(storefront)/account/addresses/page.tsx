import type { Metadata } from "next";
import { AddressesPanel } from "@/components/section/user/account/addresses";

export const metadata: Metadata = { title: "Địa chỉ giao hàng" };

export default function AddressesPage() {
  return <AddressesPanel />;
}
