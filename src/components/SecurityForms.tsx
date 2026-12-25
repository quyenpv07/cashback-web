"use client";

import { useActionState } from "react";
import {
  changePasswordAction,
  revokeOtherSessionsAction,
  type ChangePasswordState,
  type RevokeSessionsState,
} from "@/app/auth-actions";

const initialChangeState: ChangePasswordState = {};
const initialRevokeState: RevokeSessionsState = {};

export function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState(
    changePasswordAction,
    initialChangeState,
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
          htmlFor="currentPassword"
          className="mb-1 block text-sm font-bold text-ink"
        >
          Mật khẩu hiện tại
        </label>
        <input
          id="currentPassword"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          className="field"
        />
        {state.fieldErrors?.currentPassword?.map((message) => (
          <p key={message} className="mt-1 text-sm font-semibold text-red-700">
            {message}
          </p>
        ))}
      </div>

      <div>
        <label
          htmlFor="newPassword"
          className="mb-1 block text-sm font-bold text-ink"
        >
          Mật khẩu mới
        </label>
        <input
          id="newPassword"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          className="field"
        />
        <p className="mt-1 text-xs text-ink-soft">Ít nhất 8 ký tự.</p>
        {state.fieldErrors?.newPassword?.map((message) => (
          <p key={message} className="mt-1 text-sm font-semibold text-red-700">
            {message}
          </p>
        ))}
      </div>

      <div>
        <label
          htmlFor="confirmPassword"
          className="mb-1 block text-sm font-bold text-ink"
        >
          Nhập lại mật khẩu mới
        </label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          className="field"
        />
        {state.fieldErrors?.confirmPassword?.map((message) => (
          <p key={message} className="mt-1 text-sm font-semibold text-red-700">
            {message}
          </p>
        ))}
      </div>

      <p className="rounded-2xl bg-cream px-3 py-2 text-xs text-ink-soft">
        Sau khi đổi mật khẩu, các thiết bị khác sẽ bị đăng xuất và chức năng rút
        tiền tạm khóa 24 giờ.
      </p>

      <button type="submit" disabled={pending} className="btn-primary w-full sm:w-auto">
        {pending ? "Đang đổi..." : "Đổi mật khẩu"}
      </button>

      {state.message && (
        <p role="status" className="alert-success">
          {state.message}
        </p>
      )}
    </form>
  );
}

export function RevokeOtherSessionsButton() {
  const [state, formAction, pending] = useActionState(
    revokeOtherSessionsAction,
    initialRevokeState,
  );

  return (
    <div className="space-y-2">
      <form action={formAction}>
        <button type="submit" disabled={pending} className="btn-danger w-full text-sm sm:w-auto">
          {pending ? "Đang xử lý..." : "Đăng xuất tất cả thiết bị khác"}
        </button>
      </form>
      {state.error && (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {state.error}
        </p>
      )}
      {state.message && (
        <p className="text-sm font-semibold text-[#166534]">{state.message}</p>
      )}
    </div>
  );
}
