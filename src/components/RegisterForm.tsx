"use client";

import Link from "next/link";
import { useActionState } from "react";
import { registerAction } from "@/app/auth-actions";
import { PRIVACY_PATH, TERMS_PATH } from "@/lib/legal";
import type { ActionState } from "@/lib/validation";

const initialState: ActionState = {};

type RegisterFormProps = {
  /** Chỉ hiện ô mã mời khi server bật BETA_INVITE_CODE. */
  betaInviteRequired?: boolean;
};

export function RegisterForm({ betaInviteRequired = false }: RegisterFormProps) {
  const [state, formAction, pending] = useActionState(
    registerAction,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.error && (
        <p role="alert" className="alert-error">
          {state.error}
        </p>
      )}

      <Field
        label="Tên hiển thị"
        name="name"
        type="text"
        autoComplete="name"
        errors={state.fieldErrors?.name}
      />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        errors={state.fieldErrors?.email}
      />
      <Field
        label="Mật khẩu"
        name="password"
        type="password"
        autoComplete="new-password"
        errors={state.fieldErrors?.password}
        hint="Ít nhất 8 ký tự."
      />

      {betaInviteRequired && (
        <Field
          label="Mã mời Beta"
          name="inviteCode"
          type="text"
          autoComplete="off"
          errors={state.fieldErrors?.inviteCode}
          hint="Bắt buộc trong giai đoạn beta kín."
        />
      )}

      <div>
        <label className="flex items-start gap-2.5 text-sm text-ink">
          <input
            type="checkbox"
            name="termsAccepted"
            required
            aria-invalid={state.fieldErrors?.termsAccepted ? true : undefined}
            className="mt-1 h-5 w-5 shrink-0 rounded border-line/40 accent-brand"
          />
          <span>
            Tôi đã đọc và đồng ý với{" "}
            <Link
              href={TERMS_PATH}
              target="_blank"
              className="font-bold text-brand underline underline-offset-4"
            >
              Điều khoản sử dụng
            </Link>{" "}
            và{" "}
            <Link
              href={PRIVACY_PATH}
              target="_blank"
              className="font-bold text-brand underline underline-offset-4"
            >
              Chính sách bảo mật
            </Link>
            .
          </span>
        </label>
        {state.fieldErrors?.termsAccepted?.map((message) => (
          <p key={message} className="mt-1 text-sm font-semibold text-red-700">
            {message}
          </p>
        ))}
      </div>

      <button type="submit" disabled={pending} className="btn-primary w-full">
        {pending ? "Đang tạo tài khoản..." : "Đăng ký"}
      </button>

      <p className="text-center text-sm text-ink-soft">
        Đã có tài khoản?{" "}
        <Link
          href="/dang-nhap"
          className="inline-flex min-h-[44px] items-center font-bold text-brand underline-offset-4 hover:underline"
        >
          Đăng nhập
        </Link>
      </p>
    </form>
  );
}

function Field({
  label,
  name,
  type,
  autoComplete,
  errors,
  hint,
}: {
  label: string;
  name: string;
  type: string;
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
        type={type}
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
