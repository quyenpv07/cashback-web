import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "./prisma";

// Kiểm tra tính nhất quán của sổ cái so với đơn hàng và lệnh rút tiền.
// Phần tính toán là hàm thuần để kiểm thử không cần database.

export type LedgerTransactionType =
  | "CASHBACK"
  | "CASHBACK_REVERSAL"
  | "WITHDRAWAL"
  | "WITHDRAWAL_REFUND";

export type LedgerTransactionRow = {
  id: string;
  userId: string;
  type: LedgerTransactionType;
  amount: number;
  orderId: string | null;
  withdrawalId: string | null;
};

export type LedgerOrderRow = {
  id: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "PAID";
  cashbackAmount: number;
};

export type LedgerWithdrawalRow = {
  id: string;
  status: "PENDING" | "PAID" | "REJECTED";
  amount: number;
};

export type LedgerSnapshot = {
  transactions: LedgerTransactionRow[];
  orders: LedgerOrderRow[];
  withdrawals: LedgerWithdrawalRow[];
};

export type LedgerAnomaly = {
  code: string;
  message: string;
  refId?: string;
};

export function findLedgerAnomalies(
  snapshot: LedgerSnapshot,
): LedgerAnomaly[] {
  const anomalies: LedgerAnomaly[] = [];

  const cashbackByOrder = new Map<string, LedgerTransactionRow>();
  const reversalByOrder = new Map<string, LedgerTransactionRow>();
  const holdByWithdrawal = new Map<string, LedgerTransactionRow>();
  const refundByWithdrawal = new Map<string, LedgerTransactionRow>();

  for (const row of snapshot.transactions) {
    if (row.type === "CASHBACK" && row.orderId) {
      cashbackByOrder.set(row.orderId, row);
    } else if (row.type === "CASHBACK_REVERSAL" && row.orderId) {
      reversalByOrder.set(row.orderId, row);
    } else if (row.type === "WITHDRAWAL" && row.withdrawalId) {
      holdByWithdrawal.set(row.withdrawalId, row);
    } else if (row.type === "WITHDRAWAL_REFUND" && row.withdrawalId) {
      refundByWithdrawal.set(row.withdrawalId, row);
    }
  }

  for (const row of snapshot.transactions) {
    if (
      row.type === "CASHBACK_REVERSAL" &&
      row.orderId &&
      !cashbackByOrder.has(row.orderId)
    ) {
      anomalies.push({
        code: "REVERSAL_WITHOUT_CASHBACK",
        message: "Có dòng đảo hoàn tiền nhưng không có dòng hoàn tiền gốc.",
        refId: row.orderId,
      });
    }
    if (
      row.type === "WITHDRAWAL_REFUND" &&
      row.withdrawalId &&
      !holdByWithdrawal.has(row.withdrawalId)
    ) {
      anomalies.push({
        code: "REFUND_WITHOUT_WITHDRAWAL",
        message: "Có dòng hoàn tiền rút nhưng không có dòng giữ tiền gốc.",
        refId: row.withdrawalId,
      });
    }
  }

  for (const order of snapshot.orders) {
    const cashback = cashbackByOrder.get(order.id);

    if (order.status === "APPROVED" || order.status === "PAID") {
      if (order.cashbackAmount > 0 && !cashback) {
        anomalies.push({
          code: "ORDER_CREDIT_MISSING",
          message: "Đơn đã duyệt hoặc đã chi trả nhưng thiếu dòng cộng tiền hoàn.",
          refId: order.id,
        });
      }
      if (cashback && cashback.amount !== order.cashbackAmount) {
        anomalies.push({
          code: "ORDER_CREDIT_MISMATCH",
          message: "Số tiền hoàn đã cộng không khớp với đơn hàng.",
          refId: order.id,
        });
      }
    }

    if (
      order.status === "REJECTED" &&
      cashback &&
      !reversalByOrder.has(order.id)
    ) {
      anomalies.push({
        code: "ORDER_REVERSAL_MISSING",
        message: "Đơn đã từ chối nhưng chưa ghi dòng đảo tiền hoàn.",
        refId: order.id,
      });
    }
  }

  for (const withdrawal of snapshot.withdrawals) {
    const hold = holdByWithdrawal.get(withdrawal.id);

    if (
      (withdrawal.status === "PAID" || withdrawal.status === "REJECTED") &&
      !hold
    ) {
      anomalies.push({
        code: "WITHDRAWAL_HOLD_MISSING",
        message: "Lệnh rút đã xử lý nhưng thiếu dòng giữ tiền.",
        refId: withdrawal.id,
      });
    }

    if (hold && hold.amount !== -withdrawal.amount) {
      anomalies.push({
        code: "WITHDRAWAL_AMOUNT_MISMATCH",
        message: "Số tiền giữ không khớp với lệnh rút.",
        refId: withdrawal.id,
      });
    }

    if (
      withdrawal.status === "REJECTED" &&
      hold &&
      !refundByWithdrawal.has(withdrawal.id)
    ) {
      anomalies.push({
        code: "WITHDRAWAL_REFUND_MISSING",
        message: "Lệnh rút bị từ chối nhưng chưa ghi dòng hoàn tiền.",
        refId: withdrawal.id,
      });
    }
  }

  const balances = new Map<string, number>();
  for (const row of snapshot.transactions) {
    balances.set(row.userId, (balances.get(row.userId) ?? 0) + row.amount);
  }
  for (const [userId, balance] of balances) {
    if (balance < 0) {
      anomalies.push({
        code: "NEGATIVE_BALANCE",
        message: "Số dư sổ cái của người dùng bị âm.",
        refId: userId,
      });
    }
  }

  return anomalies.sort((a, b) => {
    if (a.code !== b.code) return a.code < b.code ? -1 : 1;
    const aRef = a.refId ?? "";
    const bRef = b.refId ?? "";
    if (aRef !== bRef) return aRef < bRef ? -1 : 1;
    return a.message < b.message ? -1 : a.message > b.message ? 1 : 0;
  });
}

type Db = Prisma.TransactionClient | ReturnType<typeof getDb>;

export async function checkLedger(db: Db = getDb()): Promise<LedgerAnomaly[]> {
  const [transactions, orders, withdrawals] = await Promise.all([
    db.walletTransaction.findMany({
      select: {
        id: true,
        userId: true,
        type: true,
        amount: true,
        orderId: true,
        withdrawalId: true,
      },
    }),
    db.order.findMany({
      select: { id: true, status: true, cashbackAmount: true },
    }),
    db.withdrawal.findMany({
      select: { id: true, status: true, amount: true },
    }),
  ]);

  return findLedgerAnomalies({ transactions, orders, withdrawals });
}
