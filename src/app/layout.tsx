import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import "./globals.css";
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <SiteHeader>
          <Suspense fallback={<span className="ml-auto h-8 w-24" />}>
            <UserNav />
          </Suspense>
        </SiteHeader>
        <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
          {children}
        </main>
        <footer className="border-t border-stone-200 px-4 py-6 text-center text-sm text-stone-500">
          <p>CashBack Web — dự án đang phát triển</p>
          <p className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <Link href={TERMS_PATH} className="hover:text-stone-700 hover:underline">
              Điều khoản sử dụng
            </Link>
            <Link href={PRIVACY_PATH} className="hover:text-stone-700 hover:underline">
              Chính sách bảo mật
            </Link>
          </p>
        </footer>
      </body>
    </html>
  );
}
