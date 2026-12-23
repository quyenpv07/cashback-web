"use server";

import { revalidatePath } from "next/cache";
import { getAffiliateProvider } from "@/lib/affiliate";
import type { AffiliateOrder } from "@/lib/affiliate/types";
import { advanceOrderStatus } from "@/lib/order-state";
import { getDb } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";

export type SyncOrdersState = {
  error?: string;
  imported?: number;
  updated?: number;
  skipped?: number;
  total?: number;
};

// Đồng bộ đơn từ nhà cung cấp affiliate vào database.
// Idempotent nhờ ràng buộc unique trên Order.providerOrderId:
// nhập cùng một đơn nhiều lần không tạo đơn trùng.
// Đơn đã có được đối chiếu trạng thái theo máy trạng thái; việc ghi sổ cái
// (cộng tiền khi APPROVED, đảo tiền khi REJECTED) nằm trong cùng transaction.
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

  const rows: {
    providerOrderId: string;
    userId: string;
    linkId: string;
    platform: AffiliateOrder["platform"];
    orderAmount: number;
    commissionAmount: number;
    cashbackAmount: number;
    createdAt: Date;
    targetStatus: AffiliateOrder["status"];
  }[] = [];
  for (const order of providerOrders) {
    const link = linkById.get(order.subId);
    // Chỉ nhập đơn thuộc link của người dùng đang đăng nhập.
    if (!link || link.platform !== order.platform) continue;

    rows.push({
      providerOrderId: order.providerOrderId,
      userId: user.id,
      linkId: link.id,
      platform: order.platform,
      orderAmount: order.orderAmount,
      commissionAmount: order.commissionAmount,
      cashbackAmount: order.cashbackAmount,
      createdAt: order.orderedAt,
      targetStatus: order.status,
    });
  }

  const result = await db.$transaction(async (tx) => {
    const existing = rows.length
      ? await tx.order.findMany({
          where: { providerOrderId: { in: rows.map((row) => row.providerOrderId) } },
          select: {
            id: true,
            providerOrderId: true,
            userId: true,
            status: true,
            cashbackAmount: true,
          },
        })
      : [];
    const existingByProviderId = new Map(
      existing.map((order) => [order.providerOrderId, order]),
    );

    let imported = 0;
    let updated = 0;
    let skipped = 0;

    for (const row of rows) {
      const { targetStatus, ...data } = row;
      const current = existingByProviderId.get(row.providerOrderId);

      if (!current) {
        // Tạo ở PENDING rồi đi theo đường hợp lệ tới trạng thái nhà cung cấp báo,
        // để trạng thái APPROVED/PAID vẫn đi qua bước cộng tiền.
        const created = await tx.order.create({
          data: { ...data, status: "PENDING" },
          select: { id: true, userId: true, status: true, cashbackAmount: true },
        });
        await advanceOrderStatus(tx, created, targetStatus);
        imported += 1;
        continue;
      }

      // Không đụng tới đơn của người dùng khác.
      if (current.userId !== user.id) {
        skipped += 1;
        continue;
      }

      const changed = await advanceOrderStatus(tx, current, targetStatus);
      if (changed) {
        updated += 1;
      } else {
        skipped += 1;
      }
    }

    return { imported, updated, skipped };
  });

  revalidatePath("/don-hang");
  revalidatePath("/thu-chi");
  revalidatePath("/");

  return {
    imported: result.imported,
    updated: result.updated,
    skipped: result.skipped,
    total: rows.length,
  };
}
