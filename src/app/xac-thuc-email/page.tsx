import type { Metadata } from "next";
import Link from "next/link";
import { ResendVerificationButton } from "@/components/ResendVerificationButton";
import { VerifyEmailClient } from "@/components/VerifyEmailClient";

export const metadata: Metadata = {
  title: "Xác thực email",
};

// Trang đọc searchParams và gọi server action nên không có phần tĩnh để prerender.
export const instant = false;

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const params = await searchParams;
  const raw = params.token;
  const token = (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Xác thực email</h1>
        <p className="mt-1 text-stone-600">
          Xác thực email để có thể gửi yêu cầu rút tiền.
        </p>
      </div>

      <div className="space-y-4 rounded-xl border border-stone-200 bg-white p-6">
        {token ? (
          <VerifyEmailClient token={token} />
        ) : (
          <p role="alert" className="text-sm text-red-700">
            Liên kết xác thực không hợp lệ.
          </p>
        )}
      </div>

      <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-6">
        <p className="text-sm font-medium text-stone-700">
          Không nhận được email? Nhập email đăng ký để gửi lại liên kết.
        </p>
        <ResendVerificationButton withEmailInput />
        <p className="text-sm text-stone-500">
          <Link href="/dang-nhap" className="text-orange-600 underline">
            Quay lại đăng nhập
          </Link>
        </p>
      </div>
    </div>
  );
}
