"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IconBag,
  IconBook,
  IconBox,
  IconChart,
  IconWallet,
} from "@/components/icons";

const HIDDEN_PREFIXES = [
  "/admin",
  "/dang-nhap",
  "/dang-ky",
  "/quen-mat-khau",
  "/dat-lai-mat-khau",
  "/xac-thuc-email",
];

const sideItems = [
  { href: "/rut-tien", label: "Rút tiền", Icon: IconWallet },
  { href: "/huong-dan", label: "Hướng dẫn", Icon: IconBook },
] as const;

const rightItems = [
  { href: "/don-hang", label: "Đơn hàng", Icon: IconBox },
  { href: "/thu-chi", label: "Thu chi", Icon: IconChart },
] as const;

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function BottomNav() {
  const pathname = usePathname() ?? "/";

  if (HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return null;
  }

  const homeActive = isActive(pathname, "/");

  return (
    <nav
      aria-label="Điều hướng chính"
      className="pointer-events-none fixed inset-x-0 bottom-3 z-50 px-3 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="pointer-events-auto mx-auto flex max-w-md items-end justify-between rounded-[28px] border-[1.5px] border-line bg-paper px-2 pb-1.5 pt-2 shadow-[0_8px_24px_rgba(74,37,17,0.18)]">
        {sideItems.map(({ href, label, Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-[52px] min-w-[56px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1 text-[11px] font-semibold transition-colors ${
                active
                  ? "bg-[#FFE9D6] text-brand"
                  : "text-ink-soft hover:bg-cream hover:text-ink"
              }`}
            >
              <Icon className="h-[22px] w-[22px]" />
              <span className="whitespace-nowrap">{label}</span>
            </Link>
          );
        })}

        <Link
          href="/"
          aria-label="Mua — về trang chủ"
          aria-current={homeActive ? "page" : undefined}
          className="flex min-h-[60px] w-[72px] flex-col items-center justify-end px-1"
        >
          <span
            className={`-mt-7 flex h-[58px] w-[58px] items-center justify-center rounded-full border-[2.5px] border-paper shadow-[0_5px_0_0_#A50D26] transition-transform active:translate-y-0.5 ${
              homeActive
                ? "bg-brand-dark text-white"
                : "bg-brand text-white"
            }`}
          >
            <IconBag className="h-6 w-6" />
          </span>
          <span
            className={`mt-0.5 text-[11px] font-bold ${
              homeActive ? "text-brand" : "text-ink-soft"
            }`}
          >
            Mua
          </span>
        </Link>

        {rightItems.map(({ href, label, Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-[52px] min-w-[56px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1 text-[11px] font-semibold transition-colors ${
                active
                  ? "bg-[#FFE9D6] text-brand"
                  : "text-ink-soft hover:bg-cream hover:text-ink"
              }`}
            >
              <Icon className="h-[22px] w-[22px]" />
              <span className="whitespace-nowrap">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
