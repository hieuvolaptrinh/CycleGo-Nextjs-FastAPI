import { Suspense, type ReactNode } from "react";
import { AccountLoading, AccountShell } from "@/components/section/user/account/account-shell";

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AccountLoading />}>
      <AccountShell>{children}</AccountShell>
    </Suspense>
  );
}
