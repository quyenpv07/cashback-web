import Link from "next/link";
import { logoutAction } from "@/app/auth-actions";
import { IconBell, IconLogout, IconShield } from "@/components/icons";
import { getDb } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";

// Thành phần đọc phiên đăng nhập. Nằm trong <Suspense> ở layout để phần còn lại của trang
// vẫn được prerender tĩnh; phần này chỉ hiện ra khi server trả về.
export async function UserNav() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="ml-auto flex items-center gap-2">
        <Link
          href="/thong-bao"
          aria-label="Thông báo"
          title="Thông báo"
          className="relative flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-line/25 bg-paper text-ink transition-colors hover:bg-cream"
        >
          <IconBell className="h-5 w-5" />
        </Link>
        <Link href="/dang-nhap" className="btn-primary !min-h-[44px] !px-4 !py-2 text-sm">
          Đăng nhập
        </Link>
      </div>
    );
  }

  const unreadCount = await getDb().notification.count({
    where: { userId: user.id, readAt: null },
  });

  return (
    <div className="ml-auto flex items-center gap-1.5">
      {user.role === "ADMIN" && (
        <Link
          href="/admin"
          title="Trang quản trị"
          className="pill min-h-[44px] border-[1.5px] border-line bg-gold px-3 text-ink"
        >
          Quản trị
        </Link>
      )}
      <Link
        href="/thong-bao"
        aria-label={
          unreadCount > 0
            ? `Thông báo, ${unreadCount} chưa đọc`
            : "Thông báo"
        }
        title="Thông báo"
        className="relative flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-line/25 bg-paper text-ink transition-colors hover:bg-cream"
      >
        <IconBell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full border border-paper bg-brand px-1 text-[11px] font-bold leading-none text-white"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </Link>
      <Link
        href="/bao-mat"
        aria-label="Bảo mật tài khoản"
        title="Bảo mật tài khoản"
        className="flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-line/25 bg-paper text-ink transition-colors hover:bg-cream"
      >
        <IconShield className="h-5 w-5" />
      </Link>
      <form action={logoutAction} className="hidden sm:block">
        <button
          type="submit"
          aria-label="Đăng xuất"
          title={`Đăng xuất (${user.name})`}
          className="flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-line/25 bg-paper text-ink-soft transition-colors hover:bg-cream hover:text-ink"
        >
          <IconLogout className="h-5 w-5" />
        </button>
      </form>
    </div>
  );
}
