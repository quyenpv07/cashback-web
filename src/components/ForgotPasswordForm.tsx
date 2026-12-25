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
        <p
          role="alert"
          className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {state.error}
        </p>
      )}

      <div>
        <label htmlFor="email" className="mb-1 block text-sm font-medium">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          aria-invalid={state.fieldErrors?.email ? true : undefined}
          className="w-full rounded-lg border border-stone-300 bg-white px-4 py-2.5 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
        />
        {state.fieldErrors?.email?.map((message) => (
          <p key={message} className="mt-1 text-sm text-red-600">
            {message}
          </p>
        ))}
      </div>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-orange-600 px-6 py-3 font-semibold text-white transition-colors hover:bg-orange-700 disabled:opacity-60"
      >
        {pending ? "Đang gửi..." : "Gửi liên kết đặt lại mật khẩu"}
      </button>

      {state.message && (
        <p role="status" className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-900">
          {state.message}
        </p>
      )}

      <p className="text-center text-sm text-stone-500">
        <Link href="/dang-nhap" className="text-orange-600 hover:underline">
          Quay lại đăng nhập
        </Link>
      </p>
    </form>
  );
}
