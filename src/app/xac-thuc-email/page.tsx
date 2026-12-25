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
    <div className="mx-auto max-w-md space-y-5">
      <div className="space-y-2">
        <h1 className="text-2xl font-black tracking-tight text-ink">
          Xác thực email
        </h1>
        <p className="text-sm text-ink-soft">
          Xác thực email để có thể gửi yêu cầu rút tiền.
        </p>
      </div>

      <div className="card space-y-4 p-5 sm:p-6">
        {token ? (
          <VerifyEmailClient token={token} />
        ) : (
          <p role="alert" className="alert-error">
            Liên kết xác thực không hợp lệ.
          </p>
        )}
      </div>

      <div className="card space-y-3 p-5 sm:p-6">
        <p className="text-sm font-bold text-ink">
          Không nhận được email? Nhập email đăng ký để gửi lại liên kết.
        </p>
        <ResendVerificationButton withEmailInput />
        <Link
          href="/dang-nhap"
          className="inline-flex min-h-[44px] items-center text-sm font-bold text-brand underline underline-offset-4"
        >
          Quay lại đăng nhập
        </Link>
      </div>
    </div>
  );
}
