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
    <li className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="font-extrabold text-ink">
            {user.name}{" "}
            <span className="pill ml-1 border-[1.5px] border-line/20 bg-cream text-ink-soft">
              {STATUS_LABELS[user.status] ?? user.status}
            </span>
          </p>
          <p className="break-all text-sm text-ink-soft">{user.email}</p>
          <p className="text-xs text-ink-soft">
            Email: {user.emailVerifiedAt ? "đã xác thực" : "chưa xác thực"}
            {user.lockedReason ? ` · Lý do khóa: ${user.lockedReason}` : ""}
          </p>
        </div>
      </div>

      <div className="dashed-divider mt-4 space-y-3 pt-4">
        <form
          action={isLocked ? unlockAction : lockAction}
          className="flex flex-col gap-2 sm:flex-row sm:items-end"
        >
          <input type="hidden" name="id" value={user.id} />
          <div className="min-w-0 flex-1">
            <label
              htmlFor={`reason-${user.id}`}
              className="mb-1 block text-xs font-bold text-ink-soft"
            >
              {isLocked ? "Lý do mở khóa" : "Lý do khóa"}
            </label>
            <input
              id={`reason-${user.id}`}
              name="reason"
              type="text"
              placeholder="Nhập lý do..."
              className="field"
            />
          </div>
          <button
            type="submit"
            disabled={isLocked ? unlockPending : lockPending}
            className={
              isLocked
                ? "btn-primary !px-4 text-sm disabled:opacity-60"
                : "btn-danger text-sm"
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
          <p className="text-sm font-semibold text-red-700">
            {lockState.error}
          </p>
        )}
        {isLocked && unlockState.error && (
          <p className="text-sm font-semibold text-red-700">
            {unlockState.error}
          </p>
        )}
        {!isLocked && lockState.error && (
          <p className="text-sm font-semibold text-red-700">
            {lockState.error}
          </p>
        )}
        {!isLocked && lockState.message && (
          <p className="text-sm font-semibold text-[#166534]">
            {lockState.message}
          </p>
        )}
        {isLocked && unlockState.message && (
          <p className="text-sm font-semibold text-[#166534]">
            {unlockState.message}
          </p>
        )}

        <div>
          <button
            type="button"
            onClick={() => setShowRecover((value) => !value)}
            className="inline-flex min-h-[44px] items-center text-sm font-bold text-brand underline-offset-4 hover:underline"
          >
            {showRecover ? "Ẩn khôi phục email" : "Khôi phục email thủ công"}
          </button>

          {showRecover && (
            <form action={recoverAction} className="mt-2 space-y-2">
              <input type="hidden" name="id" value={user.id} />
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor={`newEmail-${user.id}`}
                    className="mb-1 block text-xs font-bold text-ink-soft"
                  >
                    Email mới
                  </label>
                  <input
                    id={`newEmail-${user.id}`}
                    name="newEmail"
                    type="email"
                    placeholder="email-moi@example.com"
                    className="field"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`recoverReason-${user.id}`}
                    className="mb-1 block text-xs font-bold text-ink-soft"
                  >
                    Lý do / mã ticket
                  </label>
                  <input
                    id={`recoverReason-${user.id}`}
                    name="reason"
                    type="text"
                    placeholder="Ví dụ: Ticket #123"
                    className="field"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={recoverPending}
                className="btn-primary !px-4 text-sm"
              >
                {recoverPending ? "Đang xử lý..." : "Xác nhận khôi phục email"}
              </button>
              {recoverState.error && (
                <p className="text-sm font-semibold text-red-700">
                  {recoverState.error}
                </p>
              )}
              {recoverState.message && (
                <p className="text-sm font-semibold text-[#166534]">
                  {recoverState.message}
                </p>
              )}
            </form>
          )}
        </div>
      </div>
    </li>
  );
}
