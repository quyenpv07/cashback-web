"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import { getAffiliateProvider } from "@/lib/affiliate";
import type { AffiliateOrder } from "@/lib/affiliate/types";
import { recordAudit } from "@/lib/audit";
import {
  validateAffiliateOrderForImport,
  type FraudAlertDraft,
} from "@/lib/fraud-rules";
import { errorMessage, logger } from "@/lib/logger";
import { advanceOrderStatus } from "@/lib/order-state";
import { getDb } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";

export type SyncOrdersState = {
  error?: string;
  imported?: number;
  updated?: number;
  skipped?: number;
  flagged?: number;
  total?: number;
};

// Đồng bộ đơn từ nhà cung cấp affiliate vào database.
// Idempotent nhờ ràng buộc unique trên Order.providerOrderId:
// nhập cùng một đơn nhiều lần không tạo đơn trùng.
// Đơn đã có được đối chiếu trạng thái theo máy trạng thái; việc ghi sổ cái
// (cộng tiền khi APPROVED, đảo tiền khi REJECTED) nằm trong cùng transaction.
// Đơn có số liệu bất thường bị bỏ qua và tạo cảnh báo gian lận cho admin.
export async function syncOrdersAction(): Promise<SyncOrdersState> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "Vui lòng đăng nhập để đồng bộ đơn hàng." };
  }

  let providerOrders: AffiliateOrder[];
  try {
    providerOrders = await getAffiliateProvider().getOrders();
  } catch (error) {
    logger.warn("orders_sync_failed", {
      userId: user.id,
      error: errorMessage(error),
    });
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
  const suspicious: { alert: FraudAlertDraft }[] = [];
  for (const order of providerOrders) {
    const link = linkById.get(order.subId);
    // Chỉ nhập đơn thuộc link của người dùng đang đăng nhập.
    if (!link || link.platform !== order.platform) continue;

    const check = validateAffiliateOrderForImport(order);
    if (!check.allowed) {
      if (check.alert) suspicious.push({ alert: check.alert });
      continue;
    }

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
    for (const item of suspicious) {
      // Không tạo cảnh báo trùng nếu đơn bất thường vẫn còn trong báo cáo ở lần đồng bộ sau.
      const existingAlert = await tx.fraudAlert.findFirst({
        where: {
          userId: user.id,
          kind: item.alert.kind,
          message: item.alert.message,
          status: "OPEN",
        },
        select: { id: true },
      });
      if (!existingAlert) {
        await tx.fraudAlert.create({
          data: {
            userId: user.id,
            kind: item.alert.kind,
            message: item.alert.message,
            metadata: item.alert.metadata as Prisma.InputJsonValue,
          },
        });
      }
    }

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

  const summary = {
    imported: result.imported,
    updated: result.updated,
    skipped: result.skipped,
    flagged: suspicious.length,
  };

  try {
    await recordAudit({
      actorId: user.id,
      action: "ORDERS_SYNCED",
      targetType: "User",
      targetId: user.id,
      metadata: summary,
    });
  } catch (error) {
    // Đồng bộ đã xong; lỗi ghi nhật ký không nên làm người dùng thấy thất bại.
    logger.error("audit_log_failed", {
      action: "ORDERS_SYNCED",
      userId: user.id,
      error: errorMessage(error),
    });
  }
  logger.info("orders_synced", { userId: user.id, ...summary });

  revalidatePath("/don-hang");
  revalidatePath("/thu-chi");
  revalidatePath("/");

  return {
    ...summary,
    total: rows.length,
  };
}
