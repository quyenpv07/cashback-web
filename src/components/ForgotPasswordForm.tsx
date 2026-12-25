"use client";

import Link from "next/link";
import { useActionState } from "react";
import { forgotPasswordAction } from "@/app/auth-actions";
import type { ActionState } from "@/lib/validation";

const initialState: ActionState = {};

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(
    forgotPasswordAction,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.error && (
        <p role="alert" className="alert-error">
          {state.error}
        </p>
      )}

      <div>
        <label
          htmlFor="email"
          className="mb-1 block text-sm font-bold text-ink"
        >
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          aria-invalid={state.fieldErrors?.email ? true : undefined}
          className="field"
        />
        {state.fieldErrors?.email?.map((message) => (
          <p key={message} className="mt-1 text-sm font-semibold text-red-700">
            {message}
          </p>
        ))}
      </div>

      <button type="submit" disabled={pending} className="btn-primary w-full">
        {pending ? "Đang gửi..." : "Gửi liên kết đặt lại mật khẩu"}
      </button>

      {state.message && (
        <p role="status" className="alert-success">
          {state.message}
        </p>
      )}

      <p className="text-center text-sm">
        <Link
          href="/dang-nhap"
          className="inline-flex min-h-[44px] items-center font-bold text-brand underline-offset-4 hover:underline"
        >
          Quay lại đăng nhập
        </Link>
      </p>
    </form>
  );
}
