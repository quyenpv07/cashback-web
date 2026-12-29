import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Quên mật khẩu",
};

// Trang dùng server action đọc IP từ request nên không có phần tĩnh để prerender.
export const instant = false;

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto max-w-sm space-y-5">
      <div className="space-y-2">
        <h1 className="text-2xl font-black tracking-tight text-ink">
          Quên mật khẩu
        </h1>
        <p className="text-sm text-ink-soft">
          Nhập email đăng ký, chúng tôi sẽ gửi liên kết đặt lại mật khẩu (hiệu
          lực 30 phút).
        </p>
      </div>
      <div className="card p-5 sm:p-6">
        <ForgotPasswordForm />
      </div>
    </div>
  );
}
