import { AdminShell } from "@/components/section/admin/layout/admin-shell";

export default function Layout({ children }: LayoutProps<"/admin">) {
  return <AdminShell>{children}</AdminShell>;
}
