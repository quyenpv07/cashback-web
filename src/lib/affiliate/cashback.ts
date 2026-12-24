// Tỷ lệ hoàn tiền dùng chung cho mọi nhà cung cấp: người dùng nhận 70% hoa hồng sàn trả.
export const CASHBACK_RATE = 0.7;

export function roundDownToThousand(amount: number): number {
  return Math.floor(amount / 1000) * 1000;
}

export function cashbackFromCommission(commissionAmount: number): number {
  if (!Number.isFinite(commissionAmount) || commissionAmount <= 0) return 0;
  return roundDownToThousand(commissionAmount * CASHBACK_RATE);
}
