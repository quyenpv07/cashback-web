import type { Metadata } from "next";
import { LandingView } from "./LandingView";

export const metadata: Metadata = {
  title: "Giới thiệu",
  description:
    "Mua bình thường, vẫn được hoàn. Dán link Shopee vào CashBack Web để nhận lại 70% hoa hồng shop trả cho đơn hàng.",
};

export default function GioiThieuPage() {
  return <LandingView />;
}
