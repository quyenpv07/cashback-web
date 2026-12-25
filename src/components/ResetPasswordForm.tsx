"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resetPasswordAction, type ResetPasswordState } from "@/app/auth-actions";

const initialState: ResetPasswordState = {};

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(
    resetPasswordAction,
    initialState,
  );

  if (state.done) {
    return (
      <div className="space-y-4">
        <p className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-900">
          Đặt lại mật khẩu thành công. Tất cả thiết bị đã bị đăng xuất và chức
          năng rút tiền tạm khóa 24 giờ để bảo vệ tài khoản.
        </p>
        <p className="text-sm text-stone-600">
          Bạn có thể đăng nhập bằng mật khẩu mới.
        </p>
        <Link
          href="/dang-nhap"
          className="inline-block rounded-lg bg-orange-600 px-5 py-2.5 font-semibold text-white hover:bg-orange-700"
        >
          Đăng nhập
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <input type="hidden" name="token" value={token} />

      {state.error && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {state.error}
        </p>
      )}

      <Field
        label="Mật khẩu mới"
        name="password"
        autoComplete="new-password"
        hint="Ít nhất 8 ký tự."
        errors={state.fieldErrors?.password}
      />
      <Field
        label="Nhập lại mật khẩu mới"
        name="confirmPassword"
        autoComplete="new-password"
        errors={state.fieldErrors?.confirmPassword}
      />

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-orange-600 px-6 py-3 font-semibold text-white transition-colors hover:bg-orange-700 disabled:opacity-60"
      >
        {pending ? "Đang đặt lại..." : "Đặt lại mật khẩu"}
      </button>

      <p className="text-center text-sm text-stone-500">
        <Link href="/quen-mat-khau" className="text-orange-600 hover:underline">
          Yêu cầu liên kết mới
        </Link>
      </p>
    </form>
  );
}

function Field({
  label,
  name,
  autoComplete,
  errors,
  hint,
}: {
  label: string;
  name: string;
  autoComplete: string;
  errors?: string[];
  hint?: string;
}) {
  return (
    <div>
      <label htmlFor={name} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type="password"
        autoComplete={autoComplete}
        aria-invalid={errors ? true : undefined}
        className="w-full rounded-lg border border-stone-300 bg-white px-4 py-2.5 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
      />
      {hint && !errors && <p className="mt-1 text-xs text-stone-400">{hint}</p>}
      {errors?.map((message) => (
        <p key={message} className="mt-1 text-sm text-red-600">
          {message}
        </p>
      ))}
    </div>
  );
}
