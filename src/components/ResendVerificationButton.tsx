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
      <form action={formAction} className="flex flex-wrap items-end gap-2">
        {withEmailInput && (
          <div>
            <label
              htmlFor="resend-email"
              className="mb-1 block text-xs font-medium text-stone-600"
            >
              Email đăng ký
            </label>
            <input
              id="resend-email"
              name="email"
              type="email"
              autoComplete="email"
              className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
            />
          </div>
        )}
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-60"
        >
          {pending ? "Đang gửi..." : "Gửi lại email xác thực"}
        </button>
      </form>
      {state.error && (
        <p role="alert" className="text-sm text-red-600">
          {state.error}
        </p>
      )}
      {state.fieldErrors &&
        Object.values(state.fieldErrors)
          .flat()
          .filter((message): message is string => Boolean(message))
          .map((message) => (
            <p key={message} role="alert" className="text-sm text-red-600">
              {message}
            </p>
          ))}
      {state.message && <p className="text-sm text-green-700">{state.message}</p>}
      {state.needsLogin && (
        <Link href="/dang-nhap" className="text-sm text-orange-600 underline">
          Đăng nhập
        </Link>
      )}
    </div>
  );
}
