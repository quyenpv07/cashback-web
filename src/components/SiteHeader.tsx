import Link from "next/link";
import type { ReactNode } from "react";
import { IconLogo } from "@/components/icons";

export function SiteHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-40 border-b-[1.5px] border-line/25 bg-cream/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-lg items-center gap-2 px-4 sm:max-w-xl sm:px-5">
        <Link
          href="/"
          className="flex min-h-[44px] items-center gap-2 text-lg font-extrabold tracking-tight text-ink"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl border-[1.5px] border-line bg-gold text-ink shadow-[2px_2px_0_0_#4A2511]">
            <IconLogo className="h-[18px] w-[18px]" />
          </span>
          <span>
            CashBack<span className="text-brand"> Web</span>
          </span>
        </Link>
        {children}
      </div>
    </header>
  );
}
