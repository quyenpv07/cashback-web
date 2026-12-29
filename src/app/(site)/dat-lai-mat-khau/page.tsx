import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Đặt lại mật khẩu",
};

// Trang đọc token từ searchParams nên không có phần tĩnh để prerender.
export const instant = false;

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const params = await searchParams;
  const raw = params.token;
  const token = (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";

  return (
    <div className="mx-auto max-w-sm space-y-5">
      <div className="space-y-2">
        <h1 className="text-2xl font-black tracking-tight text-ink">
          Đặt lại mật khẩu
        </h1>
        <p className="text-sm text-ink-soft">
          Nhập mật khẩu mới cho tài khoản của bạn.
        </p>
      </div>
      <div className="card p-5 sm:p-6">
        {token ? (
          <ResetPasswordForm token={token} />
        ) : (
          <div className="space-y-4">
            <p role="alert" className="alert-error">
              Liên kết đặt lại mật khẩu không hợp lệ.
            </p>
            <Link
              href="/quen-mat-khau"
              className="inline-flex min-h-[44px] items-center text-sm font-bold text-brand underline underline-offset-4"
            >
              Yêu cầu liên kết mới
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
