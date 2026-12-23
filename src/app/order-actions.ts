"use server";

import { revalidatePath } from "next/cache";
import { getAffiliateProvider } from "@/lib/affiliate";
import type { AffiliateOrder } from "@/lib/affiliate/types";
import { getDb } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";

export type SyncOrdersState = {
  error?: string;
  imported?: number;
  skipped?: number;
  total?: number;
};

// Đồng bộ đơn từ nhà cung cấp affiliate vào database.
// Idempotent nhờ ràng buộc unique trên Order.providerOrderId:
// nhập cùng một đơn nhiều lần thì createMany skipDuplicates bỏ qua, không tạo trùng.
export async function syncOrdersAction(): Promise<SyncOrdersState> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "Vui lòng đăng nhập để đồng bộ đơn hàng." };
  }

  let providerOrders: AffiliateOrder[];
  try {
    providerOrders = await getAffiliateProvider().getOrders();
  } catch {
    return { error: "Không lấy được đơn hàng từ nhà cung cấp. Vui lòng thử lại." };
  }

  const db = getDb();
  const subIds = [...new Set(providerOrders.map((order) => order.subId))];
  const links = subIds.length
    ? await db.link.findMany({
        where: { id: { in: subIds }, userId: user.id },
        select: { id: true, platform: true },
      })
    : [];
  const linkById = new Map(links.map((link) => [link.id, link]));

  const rows = [];
  for (const order of providerOrders) {
    const link = linkById.get(order.subId);
    // Chỉ nhập đơn thuộc link của người dùng đang đăng nhập.
    if (!link || link.platform !== order.platform) continue;

    rows.push({
      providerOrderId: order.providerOrderId,
      userId: user.id,
      linkId: link.id,
      platform: order.platform,
      status: order.status,
      orderAmount: order.orderAmount,
      commissionAmount: order.commissionAmount,
      cashbackAmount: order.cashbackAmount,
      createdAt: order.orderedAt,
    });
  }

  const inserted = rows.length
    ? await db.order.createMany({ data: rows, skipDuplicates: true })
    : { count: 0 };

  revalidatePath("/don-hang");
  revalidatePath("/");

  return {
    imported: inserted.count,
    skipped: rows.length - inserted.count,
    total: rows.length,
  };
}
