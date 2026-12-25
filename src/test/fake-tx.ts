import type { Prisma } from "@/generated/prisma/client";

// Transaction giả lưu trong bộ nhớ, đủ để kiểm tra logic sổ cái và máy trạng thái
// mà không cần database. Mô phỏng ràng buộc unique (orderId, type) và (withdrawalId, type).

export type LedgerRow = {
  userId: string;
  type: string;
  amount: number;
  orderId?: string | null;
  withdrawalId?: string | null;
};

export type NotificationRow = {
  userId: string;
  type: string;
  title: string;
  body: string;
  href?: string | null;
};

export function createFakeTx() {
  const ledger: LedgerRow[] = [];
  const orders = new Map<string, { status: string }>();
  const withdrawals = new Map<string, { status: string; processedAt?: Date }>();
  const notifications: NotificationRow[] = [];

  const isDuplicate = (row: LedgerRow) =>
    ledger.some(
      (r) =>
        r.type === row.type &&
        ((row.orderId && r.orderId === row.orderId) ||
          (row.withdrawalId && r.withdrawalId === row.withdrawalId)),
    );

  const tx = {
    order: {
      update: async ({ where, data }: { where: { id: string }; data: { status: string } }) => {
        orders.set(where.id, { status: data.status });
      },
    },
    withdrawal: {
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { status: string; processedAt: Date };
      }) => {
        withdrawals.set(where.id, data);
      },
    },
    walletTransaction: {
      createMany: async ({
        data,
        skipDuplicates,
      }: {
        data: LedgerRow | LedgerRow[];
        skipDuplicates?: boolean;
      }) => {
        for (const row of [data].flat()) {
          if (isDuplicate(row)) {
            if (skipDuplicates) continue;
            throw new Error("Unique constraint violation");
          }
          ledger.push(row);
        }
      },
      findUnique: async ({
        where,
      }: {
        where: { orderId_type: { orderId: string; type: string } };
      }) => {
        const { orderId, type } = where.orderId_type;
        return ledger.find((r) => r.orderId === orderId && r.type === type) ?? null;
      },
    },
    notification: {
      create: async ({ data }: { data: NotificationRow }) => {
        notifications.push(data);
        return data;
      },
    },
  };

  return {
    tx: tx as unknown as Prisma.TransactionClient,
    ledger,
    orders,
    withdrawals,
    notifications,
    balance: (userId: string) =>
      ledger.filter((r) => r.userId === userId).reduce((sum, r) => sum + r.amount, 0),
  };
}
