"use client";

import { useActionState } from "react";
import { syncOrdersAction, type SyncOrdersState } from "@/app/order-actions";

const initialState: SyncOrdersState = {};

export function SyncOrdersButton() {
  const [state, formAction, pending] = useActionState(
    syncOrdersAction,
    initialState,
  );

  return (
    <div className="flex flex-col items-stretch gap-2 sm:items-end">
      <form action={formAction}>
        <button
          type="submit"
          disabled={pending}
          className="btn-secondary w-full !px-4 text-sm sm:w-auto"
        >
          {pending ? "Đang đồng bộ..." : "Đồng bộ đơn hàng"}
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
