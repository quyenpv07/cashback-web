// Quy tắc chống gian lận dạng hàm thuần, không phụ thuộc database.
// Mọi ngưỡng nằm ở một chỗ để dễ xem lại và điều chỉnh khi có người dùng thật.

export const MIN_ACCOUNT_AGE_HOURS = 24;
export const MAX_WITHDRAWALS_PER_DAY = 3;

export type FraudAlertKind = "SHARED_BANK_ACCOUNT" | "SUSPICIOUS_ORDER";

export const FRAUD_ALERT_KIND_LABELS: Record<string, string> = {
  SHARED_BANK_ACCOUNT: "Dùng chung tài khoản ngân hàng",
  SUSPICIOUS_ORDER: "Đơn hàng có số liệu bất thường",
};

export function fraudAlertKindLabel(kind: string): string {
  return FRAUD_ALERT_KIND_LABELS[kind] ?? kind;
}

export type FraudAlertDraft = {
  kind: FraudAlertKind;
  message: string;
  metadata: Record<string, unknown>;
};

export type RuleResult =
  | { allowed: true }
  | { allowed: false; error: string; alert?: FraudAlertDraft };

export type WithdrawalRuleInput = {
  accountCreatedAt: Date;
  now: Date;
  pendingWithdrawalCount: number;
  withdrawalsLast24h: number;
  // Id của những người dùng khác đang có lệnh rút PENDING/PAID tới cùng tài khoản ngân hàng.
  sharedBankAccountUsers: string[];
};

export function evaluateWithdrawalRequest(
  input: WithdrawalRuleInput,
): RuleResult {
  const accountAgeMs = input.now.getTime() - input.accountCreatedAt.getTime();
  if (accountAgeMs < MIN_ACCOUNT_AGE_HOURS * 60 * 60 * 1000) {
    return {
      allowed: false,
      error: `Tài khoản mới cần chờ đủ ${MIN_ACCOUNT_AGE_HOURS} giờ trước khi rút tiền.`,
    };
  }

  if (input.pendingWithdrawalCount > 0) {
    return {
      allowed: false,
      error: "Bạn đang có yêu cầu rút tiền chờ duyệt. Vui lòng chờ xử lý xong trước.",
    };
  }

  if (input.withdrawalsLast24h >= MAX_WITHDRAWALS_PER_DAY) {
    return {
      allowed: false,
      error: `Bạn đã gửi tối đa ${MAX_WITHDRAWALS_PER_DAY} yêu cầu rút tiền trong 24 giờ. Vui lòng thử lại sau.`,
    };
  }

  if (input.sharedBankAccountUsers.length > 0) {
    return {
      allowed: false,
      error:
        "Tài khoản ngân hàng này đang được dùng bởi tài khoản khác. Vui lòng dùng tài khoản chính chủ hoặc liên hệ hỗ trợ.",
      alert: {
        kind: "SHARED_BANK_ACCOUNT",
        message:
          "Yêu cầu rút tiền dùng tài khoản ngân hàng đã xuất hiện ở tài khoản người dùng khác.",
        metadata: { otherUserIds: input.sharedBankAccountUsers },
      },
    };
  }

  return { allowed: true };
}

export type OrderFraudCheckInput = {
  providerOrderId: string;
  orderAmount: number;
  commissionAmount: number;
  cashbackAmount: number;
};

export function validateAffiliateOrderForImport(
  order: OrderFraudCheckInput,
): RuleResult {
  const amounts = [
    order.orderAmount,
    order.commissionAmount,
    order.cashbackAmount,
  ];
  const invalidAmount = amounts.some(
    (value) => !Number.isSafeInteger(value) || value < 0,
  );

  let reason: string | undefined;
  if (invalidAmount) {
    reason = "có số tiền không hợp lệ";
  } else if (order.cashbackAmount > order.commissionAmount) {
    reason = "có tiền hoàn lớn hơn hoa hồng";
  } else if (order.commissionAmount > order.orderAmount) {
    reason = "có hoa hồng lớn hơn giá trị đơn";
  }

  if (!reason) return { allowed: true };

  const message = `Đơn ${order.providerOrderId} ${reason}.`;
  return {
    allowed: false,
    error: message,
    alert: {
      kind: "SUSPICIOUS_ORDER",
      message,
      metadata: {
        providerOrderId: order.providerOrderId,
        orderAmount: order.orderAmount,
        commissionAmount: order.commissionAmount,
        cashbackAmount: order.cashbackAmount,
      },
    },
  };
}
