"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { verifyEmailTokenAction } from "@/app/auth-actions";

type State =
  | { kind: "loading" }
  | { kind: "ok"; alreadyVerified?: boolean }
  | { kind: "error"; error: string };

// Gọi xác thực token trong effect (POST server action) để tránh ghi database khi prefetch.
export function VerifyEmailClient({ token }: { token: string }) {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;
    verifyEmailTokenAction(token)
      .then((result) => {
        if (cancelled) return;
        if (result.ok) {
          setState({ kind: "ok", alreadyVerified: result.alreadyVerified });
        } else {
          setState({ kind: "error", error: result.error ?? "Xác thực thất bại." });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState({ kind: "error", error: "Không xác thực được. Vui lòng thử lại." });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (state.kind === "loading") {
    return <p className="text-sm text-stone-600">Đang xác thực email...</p>;
  }

  if (state.kind === "error") {
    return (
      <div className="space-y-4">
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {state.error}
        </p>
        <p className="text-sm text-stone-600">
          Bạn có thể yêu cầu gửi lại liên kết xác thực ở trang{" "}
          <Link href="/bao-mat" className="text-orange-600 underline">
            Bảo mật tài khoản
          </Link>{" "}
          hoặc dùng biểu mẫu gửi lại bên dưới.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-900">
        {state.alreadyVerified
          ? "Email của bạn đã được xác thực trước đó."
          : "Xác thực email thành công. Bạn đã có thể rút tiền."}
      </p>
      <Link
        href="/rut-tien"
        className="inline-block rounded-lg bg-orange-600 px-5 py-2.5 font-semibold text-white hover:bg-orange-700"
      >
        Đến trang rút tiền
      </Link>
    </div>
  );
}
