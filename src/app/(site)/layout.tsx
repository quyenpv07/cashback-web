import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import "../globals.css";
import { BottomNav } from "@/components/BottomNav";
import { SiteHeader } from "@/components/SiteHeader";
import { UserNav } from "@/components/UserNav";
import { PRIVACY_PATH, TERMS_PATH } from "@/lib/legal";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "CashBack Web",
    template: "%s | CashBack Web",
  },
  description: "Hoàn tiền khi mua sắm trên sàn thương mại điện tử.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FFF8E7",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col overflow-x-hidden bg-cream text-ink">
        <SiteHeader>
          <Suspense fallback={<span className="ml-auto h-9 w-28" />}>
            <UserNav />
          </Suspense>
        </SiteHeader>
        <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-28 pt-5 sm:max-w-xl sm:px-5 sm:pt-7">
          {children}
        </main>
        <footer className="mx-auto w-full max-w-lg px-4 pb-6 text-center text-xs text-ink-soft sm:max-w-xl">
          <p>CashBack Web — dự án đang phát triển</p>
          <p className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <Link
              href={TERMS_PATH}
              className="inline-flex min-h-[44px] items-center underline-offset-4 hover:underline"
            >
              Điều khoản sử dụng
            </Link>
            <Link
              href={PRIVACY_PATH}
              className="inline-flex min-h-[44px] items-center underline-offset-4 hover:underline"
            >
              Chính sách bảo mật
            </Link>
          </p>
        </footer>
        <Suspense fallback={null}>
          <BottomNav />
        </Suspense>
      </body>
    </html>
  );
}
