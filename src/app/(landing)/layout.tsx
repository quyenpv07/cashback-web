import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Fraunces } from "next/font/google";
import type { ReactNode } from "react";
import "./gioi-thieu/landing-scrollcraft.css";
import "./gioi-thieu/landing-styles.css";

// Root layout riêng cho landing /gioi-thieu: không import globals.css của app
// chính (Tailwind), chỉ nạp bộ CSS đã scope dưới .gioi-thieu và font của trang.
const landingDisplay = Fraunces({
  subsets: ["latin", "vietnamese"],
  weight: ["600", "700", "800"],
  variable: "--font-landing-display",
  display: "swap",
});

const landingText = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-landing-text",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "CashBack Web · Mua bình thường, vẫn được hoàn",
    template: "%s | CashBack Web",
  },
  description:
    "Dán link Shopee vào CashBack Web, nhận lại 70% hoa hồng shop trả cho đơn hàng. Mua bình thường, vẫn được hoàn.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FFF8E7",
};

export default function LandingRootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html
      lang="vi"
      className={`gioi-thieu-html ${landingDisplay.variable} ${landingText.variable}`}
    >
      <body className="gioi-thieu">{children}</body>
    </html>
  );
}
