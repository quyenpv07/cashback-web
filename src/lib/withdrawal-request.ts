import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { evaluateWithdrawalRequest } from "./fraud-rules";
import { getWalletBalance } from "./wallet";

// Tạo yêu cầu rút tiền trong transaction đang mở:
// kiểm tra số dư, chạy quy tắc chống gian lận, ghi cảnh báo nếu có,
// rồi tạo lệnh rút và dòng giữ tiền trong sổ cái.
// Người gọi chịu trách nhiệm chạy trong transaction Serializable và xử lý thử lại.

const WITHDRAWAL_WINDOW_MS = 24 * 60 * 60 * 1000;

export type WithdrawalRequestInput = {
  userId: string;
  amount: number;
  bankCode: string;
  bankAccount: string;
  accountName: string;
  now?: Date;
};

export type WithdrawalRequestResult =
  | {
      ok: true;
      withdrawal: {
        id: string;
        amount: number;
        bankCode: string;
        bankAccount: string;
        accountName: string;
      };
    }
  | { ok: false; error: string };

export async function requestWithdrawal(
  tx: Prisma.TransactionClient,
  input: WithdrawalRequestInput,
): Promise<WithdrawalRequestResult> {
  const now = input.now ?? new Date();

  const user = await tx.user.findUnique({
    where: { id: input.userId },
    select: {
      createdAt: true,
      status: true,
      emailVerifiedAt: true,
      passwordChangedAt: true,
      withdrawalLockedUntil: true,
    },
  });
  if (!user) {
    return { ok: false, error: "Không tìm thấy tài khoản." };
  }
  if (user.status !== "ACTIVE") {
    return {
      ok: false,
      error: "Tài khoản của bạn đang bị khóa. Vui lòng liên hệ hỗ trợ.",
    };
  }

  const balance = await getWalletBalance(input.userId, tx);
  if (input.amount > balance) {
    return { ok: false, error: "Số dư khả dụng không đủ cho yêu cầu này." };
  }

  const [pendingWithdrawalCount, withdrawalsLast24h, sharedAccounts] =
    await Promise.all([
      tx.withdrawal.count({
        where: { userId: input.userId, status: "PENDING" },
      }),
      tx.withdrawal.count({
        where: {
          userId: input.userId,
          createdAt: { gte: new Date(now.getTime() - WITHDRAWAL_WINDOW_MS) },
        },
      }),
      tx.withdrawal.findMany({
        where: {
          bankCode: input.bankCode,
          bankAccount: input.bankAccount,
          userId: { not: input.userId },
          status: { in: ["PENDING", "PAID"] },
        },
        select: { userId: true },
        distinct: ["userId"],
      }),
    ]);

  const evaluation = evaluateWithdrawalRequest({
    accountCreatedAt: user.createdAt,
    now,
    pendingWithdrawalCount,
    withdrawalsLast24h,
    sharedBankAccountUsers: sharedAccounts.map((item) => item.userId),
    emailVerifiedAt: user.emailVerifiedAt,
    passwordChangedAt: user.passwordChangedAt,
    withdrawalLockedUntil: user.withdrawalLockedUntil,
  });

  if (!evaluation.allowed) {
    if (evaluation.alert) {
      await tx.fraudAlert.create({
        data: {
          userId: input.userId,
          kind: evaluation.alert.kind,
          message: evaluation.alert.message,
          metadata: evaluation.alert.metadata as Prisma.InputJsonValue,
        },
      });
    }
    return { ok: false, error: evaluation.error };
  }

  const withdrawal = await tx.withdrawal.create({
    data: {
      userId: input.userId,
      amount: input.amount,
      bankCode: input.bankCode,
      bankAccount: input.bankAccount,
      accountName: input.accountName,
      status: "PENDING",
    },
    select: {
      id: true,
      amount: true,
      bankCode: true,
      bankAccount: true,
      accountName: true,
    },
  });

  await tx.walletTransaction.create({
    data: {
      userId: input.userId,
      type: "WITHDRAWAL",
      amount: -input.amount,
      withdrawalId: withdrawal.id,
    },
  });

  return { ok: true, withdrawal };
}
