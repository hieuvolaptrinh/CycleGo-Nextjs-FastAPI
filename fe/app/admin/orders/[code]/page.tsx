import { AdminOrderDetail } from "@/components/section/admin/orders/admin-orders";

export default async function Page({ params }: PageProps<"/admin/orders/[code]">) {
  const { code } = await params;
  return <AdminOrderDetail code={code} />;
}
