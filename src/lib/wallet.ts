import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "./prisma";

// Sổ cái chỉ-thêm: chỉ ghi dòng mới, không sửa hay xóa dòng đã có.
// Số dư luôn tính lại từ tổng các dòng của người dùng.

type Db = Prisma.TransactionClient | ReturnType<typeof getDb>;

type OrderRef = {
  id: string;
  userId: string;
  cashbackAmount: number;
};

export async function getWalletBalance(
  userId: string,
  db: Db = getDb(),
): Promise<number> {
  const result = await db.walletTransaction.aggregate({
    where: { userId },
    _sum: { amount: true },
  });
  return result._sum.amount ?? 0;
}

export type WalletSummary = {
  balance: number;
  totalIn: number;
  totalOut: number;
};

export async function getWalletSummary(
  userId: string,
  db: Db = getDb(),
): Promise<WalletSummary> {
  const [incoming, outgoing] = await Promise.all([
    db.walletTransaction.aggregate({
      where: { userId, amount: { gt: 0 } },
      _sum: { amount: true },
    }),
    db.walletTransaction.aggregate({
      where: { userId, amount: { lt: 0 } },
      _sum: { amount: true },
    }),
  ]);
  const totalIn = incoming._sum.amount ?? 0;
  const totalOut = outgoing._sum.amount ?? 0;
  return { balance: totalIn + totalOut, totalIn, totalOut };
}

// Cộng hoàn tiền khi đơn được duyệt. Idempotent nhờ unique (orderId, type)
// nên gọi lại nhiều lần cũng không tạo thêm dòng.
export async function creditOrderCashback(
  tx: Prisma.TransactionClient,
  order: OrderRef,
): Promise<void> {
  if (order.cashbackAmount <= 0) return;

  await tx.walletTransaction.createMany({
    data: {
      userId: order.userId,
      type: "CASHBACK",
      amount: order.cashbackAmount,
      orderId: order.id,
    },
    skipDuplicates: true,
  });
}

// Trừ lại tiền hoàn khi đơn đã cộng tiền bị từ chối.
// Chỉ ghi khi thực sự có dòng CASHBACK và chưa có dòng đảo ngược.
export async function reverseOrderCashback(
  tx: Prisma.TransactionClient,
  order: OrderRef,
): Promise<void> {
  const credited = await tx.walletTransaction.findUnique({
    where: { orderId_type: { orderId: order.id, type: "CASHBACK" } },
    select: { amount: true },
  });
  if (!credited || credited.amount <= 0) return;

  await tx.walletTransaction.createMany({
    data: {
      userId: order.userId,
      type: "CASHBACK_REVERSAL",
      amount: -credited.amount,
      orderId: order.id,
    },
    skipDuplicates: true,
  });
}
