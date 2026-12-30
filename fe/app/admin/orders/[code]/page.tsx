import { AdminOrderDetail } from "@/components/section/admin/orders/admin-orders";

export const metadata = { title: "Chi tiết đơn hàng · Quản trị" };

export default async function Page({ params }: PageProps<"/admin/orders/[code]">) {
  const { code } = await params;
  return <AdminOrderDetail code={code} />;
}
