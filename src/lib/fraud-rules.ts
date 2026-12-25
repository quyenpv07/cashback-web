// Quy tắc chống gian lận dạng hàm thuần, không phụ thuộc database.
// Mọi ngưỡng nằm ở một chỗ để dễ xem lại và điều chỉnh khi có người dùng thật.

export const MIN_ACCOUNT_AGE_HOURS = 24;
export const MAX_WITHDRAWALS_PER_DAY = 3;
export const PASSWORD_CHANGE_COOLDOWN_HOURS = 24;
// Xác thực email là điều kiện bắt buộc để gửi yêu cầu rút tiền.
export const EMAIL_VERIFICATION_REQUIRED_FOR_WITHDRAWAL = true;

const HOUR_MS = 60 * 60 * 1000;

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
  // Thời điểm xác thực email; null/không khai báo (dữ liệu cũ) được coi là chưa xác thực.
  emailVerifiedAt?: Date | null;
  // Khóa rút tiền tạm thời (ví dụ sau khi đổi/đặt lại mật khẩu hoặc admin khôi phục email).
  withdrawalLockedUntil?: Date | null;
  passwordChangedAt?: Date | null;
};

export type CooldownRuleInput = {
  now: Date;
  withdrawalLockedUntil?: Date | null;
  passwordChangedAt?: Date | null;
};

export type CooldownResult =
  | { allowed: true }
  | { allowed: false; unlockAt: Date; error: string };

// Quy tắc khóa rút tiền sau khi thay đổi thông tin bảo mật.
// Chặn nếu withdrawalLockedUntil còn hiệu lực hoặc mật khẩu vừa đổi trong 24 giờ gần nhất.
export function evaluateWithdrawalCooldown(
  input: CooldownRuleInput,
): CooldownResult {
  const nowMs = input.now.getTime();
  const fromPasswordChange = input.passwordChangedAt
    ? input.passwordChangedAt.getTime() + PASSWORD_CHANGE_COOLDOWN_HOURS * HOUR_MS
    : null;
  const fromLock = input.withdrawalLockedUntil
    ? input.withdrawalLockedUntil.getTime()
    : null;

  const candidates = [fromPasswordChange, fromLock].filter(
    (value): value is number => value !== null && value > nowMs,
  );
  if (candidates.length === 0) return { allowed: true };

  const unlockAt = new Date(Math.max(...candidates));
  return {
    allowed: false,
    unlockAt,
    error: `Chức năng rút tiền tạm khóa sau khi thay đổi thông tin bảo mật. Bạn có thể rút tiền lại từ ${formatUnlockTime(unlockAt)}.`,
  };
}

// Giờ mở khóa theo giờ Việt Nam, dạng dd/mm/yyyy HH:mm.
export function formatUnlockTime(date: Date): string {
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(date);
}

// Cộng thêm thời gian khóa nhưng không rút ngắn thời hạn khóa đang có (max hiện tại, mốc mới).
export function extendWithdrawalLock(
  existing: Date | null | undefined,
  newLockUntil: Date,
): Date {
  if (existing && existing.getTime() > newLockUntil.getTime()) return existing;
  return newLockUntil;
}

export function evaluateWithdrawalRequest(
  input: WithdrawalRuleInput,
): RuleResult {
  if (EMAIL_VERIFICATION_REQUIRED_FOR_WITHDRAWAL && !input.emailVerifiedAt) {
    return {
      allowed: false,
      error:
        "Bạn cần xác thực email trước khi rút tiền. Vui lòng kiểm tra hộp thư hoặc gửi lại email xác thực.",
    };
  }

  const cooldown = evaluateWithdrawalCooldown({
    now: input.now,
    withdrawalLockedUntil: input.withdrawalLockedUntil,
    passwordChangedAt: input.passwordChangedAt,
  });
  if (!cooldown.allowed) {
    return { allowed: false, error: cooldown.error };
  }

  const accountAgeMs = input.now.getTime() - input.accountCreatedAt.getTime();
  if (accountAgeMs < MIN_ACCOUNT_AGE_HOURS * HOUR_MS) {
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
