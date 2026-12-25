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
    return <p className="text-sm text-ink-soft">Đang xác thực email...</p>;
  }

  if (state.kind === "error") {
    return (
      <div className="space-y-4">
        <p role="alert" className="alert-error">
          {state.error}
        </p>
        <p className="text-sm text-ink-soft">
          Bạn có thể yêu cầu gửi lại liên kết xác thực ở trang{" "}
          <Link
            href="/bao-mat"
            className="font-bold text-brand underline underline-offset-4"
          >
            Bảo mật tài khoản
          </Link>{" "}
          hoặc dùng biểu mẫu gửi lại bên dưới.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="alert-success">
        {state.alreadyVerified
          ? "Email của bạn đã được xác thực trước đó."
          : "Xác thực email thành công. Bạn đã có thể rút tiền."}
      </p>
      <Link href="/rut-tien" className="btn-primary w-full sm:w-auto">
        Đến trang rút tiền
      </Link>
    </div>
  );
}
