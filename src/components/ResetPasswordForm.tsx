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
        <p className="alert-success">
          Đặt lại mật khẩu thành công. Tất cả thiết bị đã bị đăng xuất và chức
          năng rút tiền tạm khóa 24 giờ để bảo vệ tài khoản.
        </p>
        <p className="text-sm text-ink-soft">
          Bạn có thể đăng nhập bằng mật khẩu mới.
        </p>
        <Link href="/dang-nhap" className="btn-primary w-full sm:w-auto">
          Đăng nhập
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <input type="hidden" name="token" value={token} />

      {state.error && (
        <p role="alert" className="alert-error">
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

      <button type="submit" disabled={pending} className="btn-primary w-full">
        {pending ? "Đang đặt lại..." : "Đặt lại mật khẩu"}
      </button>

      <p className="text-center text-sm">
        <Link
          href="/quen-mat-khau"
          className="inline-flex min-h-[44px] items-center font-bold text-brand underline-offset-4 hover:underline"
        >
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
      <label htmlFor={name} className="mb-1 block text-sm font-bold text-ink">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type="password"
        autoComplete={autoComplete}
        aria-invalid={errors ? true : undefined}
        className="field"
      />
      {hint && !errors && <p className="mt-1 text-xs text-ink-soft">{hint}</p>}
      {errors?.map((message) => (
        <p key={message} className="mt-1 text-sm font-semibold text-red-700">
          {message}
        </p>
      ))}
    </div>
  );
}
