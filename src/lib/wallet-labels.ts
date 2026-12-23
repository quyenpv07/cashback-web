import type { WalletTransactionType } from "@/generated/prisma/enums";
import { formatVnd } from "./format";

export const WALLET_TRANSACTION_LABELS: Record<WalletTransactionType, string> = {
  CASHBACK: "Hoàn tiền đơn hàng",
  CASHBACK_REVERSAL: "Trừ lại tiền hoàn",
  WITHDRAWAL: "Rút tiền",
  WITHDRAWAL_REFUND: "Hoàn tiền rút",
};

// Hiển thị số tiền có dấu: +120.000 ₫ / -120.000 ₫.
export function formatSignedVnd(amount: number): string {
  if (amount === 0) return formatVnd(0);
  return `${amount > 0 ? "+" : "-"}${formatVnd(Math.abs(amount))}`;
}
