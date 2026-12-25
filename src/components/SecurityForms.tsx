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
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {state.error}
        </p>
      )}

      <div>
        <label htmlFor="currentPassword" className="mb-1 block text-sm font-medium">
          Mật khẩu hiện tại
        </label>
        <input
          id="currentPassword"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          className="w-full rounded-lg border border-stone-300 bg-white px-4 py-2.5 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
        />
        {state.fieldErrors?.currentPassword?.map((message) => (
          <p key={message} className="mt-1 text-sm text-red-600">
            {message}
          </p>
        ))}
      </div>

      <div>
        <label htmlFor="newPassword" className="mb-1 block text-sm font-medium">
          Mật khẩu mới
        </label>
        <input
          id="newPassword"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          className="w-full rounded-lg border border-stone-300 bg-white px-4 py-2.5 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
        />
        <p className="mt-1 text-xs text-stone-500">Ít nhất 8 ký tự.</p>
        {state.fieldErrors?.newPassword?.map((message) => (
          <p key={message} className="mt-1 text-sm text-red-600">
            {message}
          </p>
        ))}
      </div>

      <div>
        <label htmlFor="confirmPassword" className="mb-1 block text-sm font-medium">
          Nhập lại mật khẩu mới
        </label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          className="w-full rounded-lg border border-stone-300 bg-white px-4 py-2.5 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
        />
        {state.fieldErrors?.confirmPassword?.map((message) => (
          <p key={message} className="mt-1 text-sm text-red-600">
            {message}
          </p>
        ))}
      </div>

      <p className="text-xs text-stone-500">
        Sau khi đổi mật khẩu, các thiết bị khác sẽ bị đăng xuất và chức năng rút
        tiền tạm khóa 24 giờ.
      </p>

      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-orange-600 px-5 py-2.5 font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
      >
        {pending ? "Đang đổi..." : "Đổi mật khẩu"}
      </button>

      {state.message && (
        <p role="status" className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-900">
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
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
        >
          {pending ? "Đang xử lý..." : "Đăng xuất tất cả thiết bị khác"}
        </button>
      </form>
      {state.error && (
        <p role="alert" className="text-sm text-red-600">
          {state.error}
        </p>
      )}
      {state.message && <p className="text-sm text-green-700">{state.message}</p>}
    </div>
  );
}
