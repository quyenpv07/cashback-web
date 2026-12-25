import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Quên mật khẩu",
};

// Trang dùng server action đọc IP từ request nên không có phần tĩnh để prerender.
export const instant = false;

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto max-w-sm space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Quên mật khẩu</h1>
        <p className="mt-1 text-stone-600">
          Nhập email đăng ký, chúng tôi sẽ gửi liên kết đặt lại mật khẩu (hiệu
          lực 30 phút).
        </p>
      </div>
      <div className="rounded-xl border border-stone-200 bg-white p-6">
        <ForgotPasswordForm />
      </div>
    </div>
  );
}
