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
    <div className="mx-auto max-w-sm space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Đặt lại mật khẩu</h1>
        <p className="mt-1 text-stone-600">
          Nhập mật khẩu mới cho tài khoản của bạn.
        </p>
      </div>
      <div className="rounded-xl border border-stone-200 bg-white p-6">
        {token ? (
          <ResetPasswordForm token={token} />
        ) : (
          <div className="space-y-4">
            <p role="alert" className="text-sm text-red-700">
              Liên kết đặt lại mật khẩu không hợp lệ.
            </p>
            <Link
              href="/quen-mat-khau"
              className="text-sm text-orange-600 underline"
            >
              Yêu cầu liên kết mới
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
