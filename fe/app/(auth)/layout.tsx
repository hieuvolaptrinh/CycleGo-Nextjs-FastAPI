import type { ReactNode } from "react";
import { AuthSuccessNotice } from "@/components/section/user/auth/use-auth-success";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-1 flex-col bg-neutral-0 font-sans text-navy-900">
      {children}
      <AuthSuccessNotice />
    </div>
  );
}
