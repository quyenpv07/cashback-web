"use server";

import { revalidatePath } from "next/cache";
import { isMockAffiliateProvider } from "@/lib/affiliate";
import { syncSystemOrders } from "@/lib/order-sync";
import { getCurrentUser } from "@/lib/session";

export type SyncOrdersState = {
  error?: string;
  imported?: number;
  updated?: number;
  skipped?: number;
  flagged?: number;
  total?: number;
};

// Nút đồng bộ thủ công ở trang /don-hang chỉ dùng khi chạy nhà cung cấp giả (mock).
// Với nhà cung cấp thật, đơn được đồng bộ cấp hệ thống qua cron hoặc admin.
export async function syncOrdersAction(): Promise<SyncOrdersState> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "Vui lòng đăng nhập để đồng bộ đơn hàng." };
  }

  if (!isMockAffiliateProvider()) {
    return {
      error: "Đồng bộ thủ công chỉ khả dụng khi dùng nhà cung cấp mock.",
    };
  }

  const result = await syncSystemOrders({
    triggeredBy: "USER",
    actorId: user.id,
  });
  if (!result.ok) {
    return { error: result.error };
  }

  revalidatePath("/don-hang");
  revalidatePath("/thu-chi");
  revalidatePath("/thong-bao");
  revalidatePath("/");

  return {
    imported: result.imported,
    updated: result.updated,
    skipped: result.skipped,
    flagged: result.flagged,
    total: result.total,
  };
}
