import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { WithdrawalStatus } from "@/generated/prisma/enums";
import {
  createNotification,
  withdrawalPaidNotification,
  withdrawalRejectedNotification,
} from "./notifications";

// Máy trạng thái của yêu cầu rút tiền. Giữ tiền và hoàn tiền đều đi qua đây.
// - Tạo yêu cầu (PENDING): ghi một dòng WITHDRAWAL âm để giữ tiền.
// - PENDING -> PAID: đã chuyển khoản cho người dùng, không ghi thêm sổ cái.
// - PENDING -> REJECTED: hoàn lại tiền đã giữ bằng dòng WITHDRAWAL_REFUND dương.

export const WITHDRAWAL_STATUS_TRANSITIONS: Record<
  WithdrawalStatus,
  readonly WithdrawalStatus[]
> = {
  PENDING: ["PAID", "REJECTED"],
  PAID: [],
  REJECTED: [],
};

export function canTransitionWithdrawal(
  from: WithdrawalStatus,
  to: WithdrawalStatus,
): boolean {
  return WITHDRAWAL_STATUS_TRANSITIONS[from].includes(to);
}

type WithdrawalRow = {
  id: string;
  userId: string;
  amount: number;
  status: WithdrawalStatus;
};

export async function transitionWithdrawal(
  tx: Prisma.TransactionClient,
  withdrawal: Pick<WithdrawalRow, "id" | "userId" | "amount" | "status">,
  to: WithdrawalStatus,
): Promise<boolean> {
  if (!canTransitionWithdrawal(withdrawal.status, to)) return false;

  await tx.withdrawal.update({
    where: { id: withdrawal.id },
    data: { status: to, processedAt: new Date() },
  });

  if (to === "REJECTED") {
    await tx.walletTransaction.createMany({
      data: {
        userId: withdrawal.userId,
        type: "WITHDRAWAL_REFUND",
        amount: withdrawal.amount,
        withdrawalId: withdrawal.id,
      },
      skipDuplicates: true,
    });
    await createNotification(tx, withdrawalRejectedNotification(withdrawal));
  } else if (to === "PAID") {
    await createNotification(tx, withdrawalPaidNotification(withdrawal));
  }

  return true;
}
