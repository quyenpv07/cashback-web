import type { Prisma } from "@/generated/prisma/client";
import { describe, expect, it } from "vitest";
import { requestWithdrawal } from "./withdrawal-request";

type FakeWithdrawal = {
  id: string;
  userId: string;
  amount?: number;
  bankCode: string;
  bankAccount: string;
  status: "PENDING" | "PAID" | "REJECTED";
  createdAt: Date;
};

const now = new Date("2026-12-24T12:00:00Z");
const input = {
  userId: "user-1",
  amount: 50_000,
  bankCode: "970436",
  bankAccount: "123456789",
  accountName: "NGUYEN VAN A",
  now,
};

function createFakeTx(
  options: {
    accountCreatedAt?: Date;
    balance?: number;
    withdrawals?: FakeWithdrawal[];
    status?: "ACTIVE" | "LOCKED" | "SUSPENDED";
    emailVerifiedAt?: Date | null;
    passwordChangedAt?: Date | null;
    withdrawalLockedUntil?: Date | null;
  } = {},
) {
  const created: Record<string, unknown>[] = [];
  const ledger: Record<string, unknown>[] = [];
  const alerts: Record<string, unknown>[] = [];
  const withdrawals = options.withdrawals ?? [];

  const tx = {
    user: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        where.id === "user-1"
          ? {
              createdAt: options.accountCreatedAt ?? new Date("2026-01-01T00:00:00Z"),
              status: options.status ?? "ACTIVE",
              emailVerifiedAt:
                options.emailVerifiedAt === undefined
                  ? new Date("2026-01-01T00:00:00Z")
                  : options.emailVerifiedAt,
              passwordChangedAt: options.passwordChangedAt ?? null,
              withdrawalLockedUntil: options.withdrawalLockedUntil ?? null,
            }
          : null,
    },
    walletTransaction: {
      aggregate: async () => ({ _sum: { amount: options.balance ?? 0 } }),
      create: async ({ data }: { data: Record<string, unknown> }) => {
        ledger.push(data);
        return data;
      },
    },
    withdrawal: {
      count: async ({
        where,
      }: {
        where: { userId: string; status?: string; createdAt?: { gte: Date } };
      }) => {
        if (where.status) {
          return withdrawals.filter(
            (w) => w.userId === where.userId && w.status === where.status,
          ).length;
        }
        return withdrawals.filter(
          (w) =>
            w.userId === where.userId &&
            w.createdAt >= (where.createdAt?.gte ?? new Date(0)),
        ).length;
      },
      findMany: async ({
        where,
      }: {
        where: {
          bankCode: string;
          bankAccount: string;
          userId: { not: string };
          status: { in: string[] };
        };
      }) =>
        withdrawals
          .filter(
            (w) =>
              w.bankCode === where.bankCode &&
              w.bankAccount === where.bankAccount &&
              w.userId !== where.userId.not &&
              where.status.in.includes(w.status),
          )
          .map((w) => ({ userId: w.userId })),
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const withdrawal = { id: "w-new", ...data };
        created.push(withdrawal);
        return withdrawal;
      },
    },
    fraudAlert: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        alerts.push(data);
        return data;
      },
    },
  };

  return {
    tx: tx as unknown as Prisma.TransactionClient,
    created,
    ledger,
    alerts,
  };
}

describe("requestWithdrawal", () => {
  it("tạo lệnh rút và giữ tiền trong sổ cái", async () => {
    const fake = createFakeTx({ balance: 100_000 });
    const result = await requestWithdrawal(fake.tx, input);

    expect(result.ok).toBe(true);
    expect(fake.created).toHaveLength(1);
    expect(fake.created[0]).toMatchObject({
      userId: "user-1",
      amount: 50_000,
      status: "PENDING",
    });
    expect(fake.ledger).toHaveLength(1);
    expect(fake.ledger[0]).toMatchObject({
      userId: "user-1",
      type: "WITHDRAWAL",
      amount: -50_000,
      withdrawalId: "w-new",
    });
    expect(fake.alerts).toHaveLength(0);
  });

  it("từ chối khi số dư không đủ", async () => {
    const fake = createFakeTx({ balance: 10_000 });
    const result = await requestWithdrawal(fake.tx, input);

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("Số dư");
    expect(fake.created).toHaveLength(0);
    expect(fake.ledger).toHaveLength(0);
  });

  it("từ chối tài khoản mới chưa đủ 24 giờ", async () => {
    const fake = createFakeTx({
      balance: 100_000,
      accountCreatedAt: new Date(now.getTime() - 60 * 60 * 1000),
    });
    const result = await requestWithdrawal(fake.tx, input);

    expect(result.ok).toBe(false);
    expect(fake.created).toHaveLength(0);
    expect(fake.ledger).toHaveLength(0);
    expect(fake.alerts).toHaveLength(0);
  });

  it("từ chối khi đang có yêu cầu chờ duyệt", async () => {
    const fake = createFakeTx({
      balance: 100_000,
      withdrawals: [
        {
          id: "w-old",
          userId: "user-1",
          bankCode: "970436",
          bankAccount: "123456789",
          status: "PENDING",
          createdAt: new Date(now.getTime() - 60 * 60 * 1000),
        },
      ],
    });
    const result = await requestWithdrawal(fake.tx, input);

    expect(result.ok).toBe(false);
    expect(fake.created).toHaveLength(0);
  });

  it("từ chối khi đã gửi quá số yêu cầu cho phép trong 24 giờ", async () => {
    const recent = (index: number): FakeWithdrawal => ({
      id: `w-${index}`,
      userId: "user-1",
      bankCode: "970436",
      bankAccount: "123456789",
      status: "REJECTED",
      createdAt: new Date(now.getTime() - (index + 1) * 60 * 60 * 1000),
    });
    const fake = createFakeTx({
      balance: 100_000,
      withdrawals: [recent(0), recent(1), recent(2)],
    });
    const result = await requestWithdrawal(fake.tx, input);

    expect(result.ok).toBe(false);
    expect(fake.created).toHaveLength(0);
  });

  it("không tính yêu cầu cũ hơn 24 giờ vào giới hạn tần suất", async () => {
    const old = (index: number): FakeWithdrawal => ({
      id: `w-old-${index}`,
      userId: "user-1",
      bankCode: "970436",
      bankAccount: "123456789",
      status: "REJECTED",
      createdAt: new Date(now.getTime() - (25 + index) * 60 * 60 * 1000),
    });
    const fake = createFakeTx({
      balance: 100_000,
      withdrawals: [old(0), old(1), old(2)],
    });
    const result = await requestWithdrawal(fake.tx, input);
    expect(result.ok).toBe(true);
  });

  it("chặn và tạo cảnh báo khi tài khoản ngân hàng dùng chung với người khác", async () => {
    const fake = createFakeTx({
      balance: 100_000,
      withdrawals: [
        {
          id: "w-other",
          userId: "user-2",
          bankCode: "970436",
          bankAccount: "123456789",
          status: "PAID",
          createdAt: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000),
        },
      ],
    });
    const result = await requestWithdrawal(fake.tx, input);

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("ngân hàng");
    expect(fake.created).toHaveLength(0);
    expect(fake.ledger).toHaveLength(0);
    expect(fake.alerts).toHaveLength(1);
    expect(fake.alerts[0]).toMatchObject({
      userId: "user-1",
      kind: "SHARED_BANK_ACCOUNT",
    });
  });

  it("từ chối khi không tìm thấy người dùng", async () => {
    const fake = createFakeTx({ balance: 100_000 });
    const result = await requestWithdrawal(fake.tx, {
      ...input,
      userId: "missing-user",
    });
    expect(result.ok).toBe(false);
  });

  it("từ chối khi chưa xác thực email", async () => {
    const fake = createFakeTx({ balance: 100_000, emailVerifiedAt: null });
    const result = await requestWithdrawal(fake.tx, input);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("xác thực email");
    expect(fake.created).toHaveLength(0);
    expect(fake.ledger).toHaveLength(0);
  });

  it("từ chối khi tài khoản bị khóa hoặc tạm ngưng", async () => {
    for (const status of ["LOCKED", "SUSPENDED"] as const) {
      const fake = createFakeTx({ balance: 100_000, status });
      const result = await requestWithdrawal(fake.tx, input);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toContain("bị khóa");
      expect(fake.created).toHaveLength(0);
    }
  });

  it("từ chối khi đang trong thời gian khóa rút tiền sau đổi mật khẩu", async () => {
    const fake = createFakeTx({
      balance: 100_000,
      passwordChangedAt: new Date(now.getTime() - 60 * 60 * 1000),
    });
    const result = await requestWithdrawal(fake.tx, input);
    expect(result.ok).toBe(false);
    expect(fake.created).toHaveLength(0);
    expect(fake.ledger).toHaveLength(0);
  });

  it("từ chối khi withdrawalLockedUntil còn hiệu lực", async () => {
    const fake = createFakeTx({
      balance: 100_000,
      withdrawalLockedUntil: new Date(now.getTime() + 12 * 60 * 60 * 1000),
    });
    const result = await requestWithdrawal(fake.tx, input);
    expect(result.ok).toBe(false);
    expect(fake.created).toHaveLength(0);
  });
});
