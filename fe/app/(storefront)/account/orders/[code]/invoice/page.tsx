import type { Metadata } from "next";
import { AccountShell } from "@/components/section/user/account/account-shell";
import { OrderDetail } from "@/components/section/user/account/orders";

export const metadata: Metadata = { title: "Hóa đơn" };

export default async function InvoicePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <AccountShell><OrderDetail code={code} invoice /></AccountShell>;
}
