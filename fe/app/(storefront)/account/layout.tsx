import { Suspense, type ReactNode } from "react";
import { AccountLoading } from "@/components/section/user/account/account-shell";

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AccountLoading />}>
      {children}
    </Suspense>
  );
}
