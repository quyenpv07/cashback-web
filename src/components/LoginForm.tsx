"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction } from "@/app/auth-actions";
import type { ActionState } from "@/lib/validation";

const initialState: ActionState = {};

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, initialState);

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

      <div>
        <label
          htmlFor="password"
          className="mb-1 block text-sm font-bold text-ink"
        >
          Mật khẩu
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          aria-invalid={state.fieldErrors?.password ? true : undefined}
          className="field"
        />
        {state.fieldErrors?.password?.map((message) => (
          <p key={message} className="mt-1 text-sm font-semibold text-red-700">
            {message}
          </p>
        ))}
      </div>

      <button type="submit" disabled={pending} className="btn-primary w-full">
        {pending ? "Đang đăng nhập..." : "Đăng nhập"}
      </button>

      <p className="text-center text-sm text-ink-soft">
        Chưa có tài khoản?{" "}
        <Link
          href="/dang-ky"
          className="inline-flex min-h-[44px] items-center font-bold text-brand underline-offset-4 hover:underline"
        >
          Đăng ký
        </Link>
      </p>
      <p className="text-center text-sm">
        <Link
          href="/quen-mat-khau"
          className="inline-flex min-h-[44px] items-center font-bold text-brand underline-offset-4 hover:underline"
        >
          Quên mật khẩu?
        </Link>
      </p>
    </form>
  );
}
