import { notFound } from "next/navigation";
import { AdminCustomerDetails } from "@/components/section/admin/customers/admin-customers";

export const metadata = { title: "Chi tiết khách hàng · Quản trị" };

export default async function CustomerDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const customerId = Number(id);
  if (!/^[1-9]\d*$/.test(id) || customerId > 2_147_483_647) notFound();
  return <AdminCustomerDetails key={customerId} customerId={customerId} />;
}
