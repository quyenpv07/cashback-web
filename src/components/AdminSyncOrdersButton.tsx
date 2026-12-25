"use client";

import { useActionState } from "react";
import {
  adminSyncOrdersAction,
  type AdminSyncOrdersState,
} from "@/app/admin-actions";

const initialState: AdminSyncOrdersState = {};

export function AdminSyncOrdersButton() {
  const [state, formAction, pending] = useActionState(
    adminSyncOrdersAction,
    initialState,
  );

  return (
    <div className="flex flex-col items-stretch gap-2 sm:items-end">
      <form action={formAction}>
        <button
          type="submit"
          disabled={pending}
          className="btn-primary w-full !px-4 text-sm sm:w-auto"
        >
          {pending ? "Đang đồng bộ..." : "Đồng bộ đơn toàn hệ thống"}
        </button>
      </form>

      {state.error && (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {state.error}
        </p>
      )}
      {state.imported !== undefined && (
        <p className="text-sm text-ink-soft">
          Đã thêm {state.imported} đơn mới
          {state.updated ? `, cập nhật ${state.updated} đơn` : ""}
          {state.skipped ? `, bỏ qua ${state.skipped} đơn không đổi` : ""}
          {state.flagged
            ? `, ${state.flagged} đơn bất thường đã được gắn cờ`
            : ""}
          .
        </p>
      )}
    </div>
  );
}
