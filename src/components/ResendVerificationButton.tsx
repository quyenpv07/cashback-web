"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resendVerificationEmailAction } from "@/app/auth-actions";
import type { SimpleActionState } from "@/app/auth-actions";

const initialState: SimpleActionState = {};

// Nút gửi lại email xác thực. Dùng ở /rut-tien, /bao-mat (đã đăng nhập) và /xac-thuc-email.
export function ResendVerificationButton({
  withEmailInput = false,
}: {
  withEmailInput?: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    resendVerificationEmailAction,
    initialState,
  );

  return (
    <div className="space-y-2">
      <form
        action={formAction}
        className={
          withEmailInput
            ? "flex flex-col gap-3 sm:flex-row sm:items-end"
            : "flex flex-wrap items-end gap-2"
        }
      >
        {withEmailInput && (
          <div className="w-full sm:flex-1">
            <label
              htmlFor="resend-email"
              className="mb-1 block text-xs font-bold text-ink-soft"
            >
              Email đăng ký
            </label>
            <input
              id="resend-email"
              name="email"
              type="email"
              autoComplete="email"
              className="field"
            />
          </div>
        )}
        <button
          type="submit"
          disabled={pending}
          className="btn-secondary w-full text-sm sm:w-auto"
        >
          {pending ? "Đang gửi..." : "Gửi lại email xác thực"}
        </button>
      </form>
      {state.error && (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {state.error}
        </p>
      )}
      {state.fieldErrors &&
        Object.values(state.fieldErrors)
          .flat()
          .filter((message): message is string => Boolean(message))
          .map((message) => (
            <p key={message} role="alert" className="text-sm font-semibold text-red-700">
              {message}
            </p>
          ))}
      {state.message && (
        <p className="text-sm font-semibold text-[#166534]">{state.message}</p>
      )}
      {state.needsLogin && (
        <Link
          href="/dang-nhap"
          className="inline-flex min-h-[44px] items-center text-sm font-bold text-brand underline underline-offset-4"
        >
          Đăng nhập
        </Link>
      )}
    </div>
  );
}
