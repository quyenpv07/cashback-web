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
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <form action={formAction}>
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-orange-700 disabled:opacity-60"
        >
          {pending ? "Đang đồng bộ..." : "Đồng bộ đơn hàng"}
        </button>
      </form>

      {state.error && (
        <p role="alert" className="text-sm text-red-600">
          {state.error}
        </p>
      )}
      {state.imported !== undefined && (
        <p className="text-sm text-stone-600">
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
