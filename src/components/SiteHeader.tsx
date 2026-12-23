"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const links = [
  { href: "/", label: "Trang chủ" },
  { href: "/don-hang", label: "Đơn hàng" },
  { href: "/thu-chi", label: "Thu chi" },
  { href: "/rut-tien", label: "Rút tiền" },
  { href: "/huong-dan", label: "Hướng dẫn" },
  { href: "/quy-dinh", label: "Quy định" },
];

export function SiteHeader({ children }: { children?: ReactNode }) {
  const pathname = usePathname();

  return (
    <header className="border-b border-stone-200 bg-white">
      <nav className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-1 gap-y-2 px-4 py-3">
        <Link href="/" className="mr-4 text-lg font-bold text-orange-600">
          CashBack
        </Link>
        {links.map((link) => {
          const active =
            link.href === "/"
              ? pathname === "/"
              : pathname.startsWith(link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-orange-100 text-orange-700"
                  : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
              }`}
            >
              {link.label}
            </Link>
          );
        })}
        {children}
      </nav>
    </header>
  );
}
