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
        <p
          role="alert"
          className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700"
        >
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
        <label className="flex items-start gap-2 text-sm text-stone-700">
          <input
            type="checkbox"
            name="termsAccepted"
            required
            aria-invalid={state.fieldErrors?.termsAccepted ? true : undefined}
            className="mt-0.5 h-4 w-4 rounded border-stone-300 accent-orange-600"
          />
          <span>
            Tôi đã đọc và đồng ý với{" "}
            <Link
              href={TERMS_PATH}
              target="_blank"
              className="text-orange-600 underline hover:text-orange-700"
            >
              Điều khoản sử dụng
            </Link>{" "}
            và{" "}
            <Link
              href={PRIVACY_PATH}
              target="_blank"
              className="text-orange-600 underline hover:text-orange-700"
            >
              Chính sách bảo mật
            </Link>
            .
          </span>
        </label>
        {state.fieldErrors?.termsAccepted?.map((message) => (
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
        {pending ? "Đang tạo tài khoản..." : "Đăng ký"}
      </button>

      <p className="text-center text-sm text-stone-500">
        Đã có tài khoản?{" "}
        <Link href="/dang-nhap" className="text-orange-600 hover:underline">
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
      <label htmlFor={name} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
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
