"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { ChevronDown, LogOut, Package, UserRound } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { getAccessToken, getSessionId, subscribeToAuthChanges } from "@/lib/auth-session";
import { sessionRecheckDelay } from "@/lib/admin-guard";
import { refreshAccount, useShop } from "@/lib/storefront/store";
import { useAuthSuccess } from "../auth/use-auth-success";

const accountTrigger = "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-zinc-700 hover:bg-emerald-50 hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-700";
const serverToken = () => null;

export function StorefrontAccountMenu() {
  const sessionId = useSyncExternalStore(subscribeToAuthChanges, getSessionId, serverToken);
  const { state, signOut } = useShop();
  const router = useRouter();
  const { showSuccess } = useAuthSuccess("Đăng xuất thành công", false);

  useEffect(() => {
    if (!sessionId) return;
    let timeout: ReturnType<typeof setTimeout>;
    let active = true;
    function schedule() {
      const token = getAccessToken();
      if (!token) return;
      timeout = setTimeout(async () => {
        if (!active || getSessionId() !== sessionId) return;
        await refreshAccount(true);
        if (active && getSessionId() === sessionId) schedule();
      }, Math.max(10_000, sessionRecheckDelay(token)));
    }
    schedule();
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [sessionId]);

  async function leaveAccount() {
    const { revoked } = await signOut();
    if (revoked) showSuccess("/");
    else router.replace("/");
  }

  if (!sessionId) {
    return (
      <Link href="/sign-in" aria-label="Đăng nhập" className={accountTrigger}>
        <UserRound aria-hidden="true" className="size-5 shrink-0" />
        <span className="hidden lg:inline">Đăng nhập</span>
      </Link>
    );
  }

  const name = state.profile?.name.trim() || "Tài khoản";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={`Tài khoản: ${name}`} className={accountTrigger}>
        <UserRound aria-hidden="true" className="size-5 shrink-0 text-emerald-700" />
        <span className="hidden max-w-[min(7rem,27vw)] truncate sm:inline sm:max-w-32">{name}</span>
        <ChevronDown aria-hidden="true" className="size-3.5 shrink-0" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuItem className="cursor-pointer!" render={<Link href="/account" />}>
          <UserRound aria-hidden="true" /> Tài khoản
        </DropdownMenuItem>
        <DropdownMenuItem className="cursor-pointer!" render={<Link href="/account/orders" />}>
          <Package aria-hidden="true" /> Đơn hàng
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="cursor-pointer! hover:bg-red-50! hover:text-red-700! hover:[&_svg]:stroke-red-700! focus-visible:bg-red-50! focus-visible:text-red-700! focus-visible:[&_svg]:stroke-red-700!"
          onClick={() => void leaveAccount()}
        >
          <LogOut aria-hidden="true" /> Đăng xuất
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
