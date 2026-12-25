"use client";

import { useActionState, useState } from "react";
import {
  lockUserAction,
  recoverUserEmailAction,
  unlockUserAction,
  type AdminUserActionState,
} from "@/app/admin-actions";

const initialState: AdminUserActionState = {};

type AdminUserRow = {
  id: string;
  email: string;
  name: string;
  status: "ACTIVE" | "LOCKED" | "SUSPENDED";
  lockedReason: string | null;
  emailVerifiedAt: Date | null;
};

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Đang hoạt động",
  LOCKED: "Đã khóa",
  SUSPENDED: "Tạm ngưng",
};

// Một dòng người dùng trong khu vực quản lý tài khoản của /admin:
// khóa / mở khóa (kèm lý do) và khôi phục email thủ công.
export function AdminUserActions({ user }: { user: AdminUserRow }) {
  const [lockState, lockAction, lockPending] = useActionState(
    lockUserAction,
    initialState,
  );
  const [unlockState, unlockAction, unlockPending] = useActionState(
    unlockUserAction,
    initialState,
  );
  const [recoverState, recoverAction, recoverPending] = useActionState(
    recoverUserEmailAction,
    initialState,
  );
  const [showRecover, setShowRecover] = useState(false);

  const isLocked = user.status === "LOCKED";

  return (
    <li className="rounded-xl border border-stone-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="font-semibold text-stone-800">
            {user.name}{" "}
            <span className="ml-1 rounded bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700">
              {STATUS_LABELS[user.status] ?? user.status}
            </span>
          </p>
          <p className="break-all text-sm text-stone-600">{user.email}</p>
          <p className="text-xs text-stone-500">
            Email: {user.emailVerifiedAt ? "đã xác thực" : "chưa xác thực"}
            {user.lockedReason ? ` · Lý do khóa: ${user.lockedReason}` : ""}
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-3 border-t border-stone-100 pt-4">
        <form action={isLocked ? unlockAction : lockAction} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="id" value={user.id} />
          <div className="min-w-0 flex-1">
            <label
              htmlFor={`reason-${user.id}`}
              className="mb-1 block text-xs font-medium text-stone-500"
            >
              {isLocked ? "Lý do mở khóa" : "Lý do khóa"}
            </label>
            <input
              id={`reason-${user.id}`}
              name="reason"
              type="text"
              placeholder="Nhập lý do..."
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
            />
          </div>
          <button
            type="submit"
            disabled={isLocked ? unlockPending : lockPending}
            className={
              isLocked
                ? "rounded-lg bg-green-600 px-3 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60"
                : "rounded-lg border border-red-300 bg-white px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
            }
          >
            {isLocked
              ? unlockPending
                ? "Đang mở khóa..."
                : "Mở khóa tài khoản"
              : lockPending
                ? "Đang khóa..."
                : "Khóa tài khoản"}
          </button>
        </form>

        {isLocked && lockState.error && (
          <p className="text-sm text-red-600">{lockState.error}</p>
        )}
        {isLocked && unlockState.error && (
          <p className="text-sm text-red-600">{unlockState.error}</p>
        )}
        {!isLocked && lockState.error && (
          <p className="text-sm text-red-600">{lockState.error}</p>
        )}
        {!isLocked && lockState.message && (
          <p className="text-sm text-green-700">{lockState.message}</p>
        )}
        {isLocked && unlockState.message && (
          <p className="text-sm text-green-700">{unlockState.message}</p>
        )}

        <div>
          <button
            type="button"
            onClick={() => setShowRecover((value) => !value)}
            className="text-sm font-medium text-orange-700 hover:underline"
          >
            {showRecover ? "Ẩn khôi phục email" : "Khôi phục email thủ công"}
          </button>

          {showRecover && (
            <form action={recoverAction} className="mt-3 space-y-2">
              <input type="hidden" name="id" value={user.id} />
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor={`newEmail-${user.id}`}
                    className="mb-1 block text-xs font-medium text-stone-500"
                  >
                    Email mới
                  </label>
                  <input
                    id={`newEmail-${user.id}`}
                    name="newEmail"
                    type="email"
                    placeholder="email-moi@example.com"
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`recoverReason-${user.id}`}
                    className="mb-1 block text-xs font-medium text-stone-500"
                  >
                    Lý do / mã ticket
                  </label>
                  <input
                    id={`recoverReason-${user.id}`}
                    name="reason"
                    type="text"
                    placeholder="Ví dụ: Ticket #123"
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={recoverPending}
                className="rounded-lg bg-orange-600 px-3 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
              >
                {recoverPending ? "Đang xử lý..." : "Xác nhận khôi phục email"}
              </button>
              {recoverState.error && (
                <p className="text-sm text-red-600">{recoverState.error}</p>
              )}
              {recoverState.message && (
                <p className="text-sm text-green-700">{recoverState.message}</p>
              )}
            </form>
          )}
        </div>
      </div>
    </li>
  );
}
