import "server-only";
import type { PrismaClient } from "@/generated/prisma/client";

// Theo dõi đơn hàng mới kể từ lần người dùng xem trang Đơn hàng gần nhất.

export function newOrdersWhere(
  userId: string,
  lastViewedOrdersAt: Date | null,
): { userId: string; createdAt?: { gt: Date } } {
  if (!lastViewedOrdersAt) return { userId };
  return { userId, createdAt: { gt: lastViewedOrdersAt } };
}

export async function countNewOrders(
  db: PrismaClient,
  userId: string,
  lastViewedOrdersAt: Date | null,
): Promise<number> {
  return db.order.count({
    where: newOrdersWhere(userId, lastViewedOrdersAt),
  });
}

export async function markOrdersViewed(
  db: PrismaClient,
  userId: string,
  now: Date = new Date(),
): Promise<void> {
  await db.user.update({
    where: { id: userId },
    data: { lastViewedOrdersAt: now },
  });
}
