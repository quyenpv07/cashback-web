import { describe, expect, it } from "vitest";
import {
  MAX_WITHDRAWALS_PER_DAY,
  MIN_ACCOUNT_AGE_HOURS,
  evaluateWithdrawalRequest,
  validateAffiliateOrderForImport,
} from "./fraud-rules";

const now = new Date("2026-12-24T12:00:00Z");
const oldAccount = new Date(
  now.getTime() - (MIN_ACCOUNT_AGE_HOURS + 1) * 60 * 60 * 1000,
);

const baseWithdrawal = {
  accountCreatedAt: oldAccount,
  now,
  pendingWithdrawalCount: 0,
  withdrawalsLast24h: 0,
  sharedBankAccountUsers: [] as string[],
  emailVerifiedAt: new Date("2026-01-01T00:00:00Z") as Date | null,
  passwordChangedAt: null as Date | null,
  withdrawalLockedUntil: null as Date | null,
};

describe("evaluateWithdrawalRequest", () => {
  it("cho phép khi mọi điều kiện đều đạt", () => {
    expect(evaluateWithdrawalRequest(baseWithdrawal)).toEqual({ allowed: true });
  });

  it("chặn tài khoản mới chưa đủ 24 giờ", () => {
    const result = evaluateWithdrawalRequest({
      ...baseWithdrawal,
      accountCreatedAt: new Date(now.getTime() - 23 * 60 * 60 * 1000),
    });
    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.error).toContain("24 giờ");
      expect(result.alert).toBeUndefined();
    }
  });

  it("cho phép tài khoản đúng tròn 24 giờ tuổi", () => {
    const result = evaluateWithdrawalRequest({
      ...baseWithdrawal,
      accountCreatedAt: new Date(
        now.getTime() - MIN_ACCOUNT_AGE_HOURS * 60 * 60 * 1000,
      ),
    });
    expect(result).toEqual({ allowed: true });
  });

  it("chặn khi đang có yêu cầu rút tiền chờ duyệt", () => {
    const result = evaluateWithdrawalRequest({
      ...baseWithdrawal,
      pendingWithdrawalCount: 1,
    });
    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.error).toContain("chờ duyệt");
    }
  });

  it("chặn khi đã gửi tối đa 3 yêu cầu trong 24 giờ", () => {
    const blocked = evaluateWithdrawalRequest({
      ...baseWithdrawal,
      withdrawalsLast24h: MAX_WITHDRAWALS_PER_DAY,
    });
    expect(blocked.allowed).toBe(false);

    const allowed = evaluateWithdrawalRequest({
      ...baseWithdrawal,
      withdrawalsLast24h: MAX_WITHDRAWALS_PER_DAY - 1,
    });
    expect(allowed).toEqual({ allowed: true });
  });

  it("chặn và tạo cảnh báo khi tài khoản ngân hàng đã được người khác dùng", () => {
    const result = evaluateWithdrawalRequest({
      ...baseWithdrawal,
      sharedBankAccountUsers: ["user-2", "user-3"],
    });
    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.error).toContain("ngân hàng");
      expect(result.alert?.kind).toBe("SHARED_BANK_ACCOUNT");
      expect(result.alert?.metadata?.otherUserIds).toEqual(["user-2", "user-3"]);
    }
  });
});

describe("validateAffiliateOrderForImport", () => {
  const goodOrder = {
    providerOrderId: "SHOPEE-1",
    orderAmount: 200_000,
    commissionAmount: 20_000,
    cashbackAmount: 14_000,
  };

  it("chấp nhận đơn hợp lệ", () => {
    expect(validateAffiliateOrderForImport(goodOrder)).toEqual({ allowed: true });
  });

  it("chặn số tiền âm", () => {
    const result = validateAffiliateOrderForImport({
      ...goodOrder,
      cashbackAmount: -1,
    });
    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.alert?.kind).toBe("SUSPICIOUS_ORDER");
    }
  });

  it("chặn tiền hoàn lớn hơn hoa hồng", () => {
    const result = validateAffiliateOrderForImport({
      ...goodOrder,
      cashbackAmount: 30_000,
    });
    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.error).toContain("SHOPEE-1");
      expect(result.alert?.kind).toBe("SUSPICIOUS_ORDER");
    }
  });

  it("chặn hoa hồng lớn hơn giá trị đơn", () => {
    const result = validateAffiliateOrderForImport({
      ...goodOrder,
      commissionAmount: 300_000,
      cashbackAmount: 100_000,
    });
    expect(result.allowed).toBe(false);
  });

  it("chặn số tiền không phải số nguyên hoặc không hữu hạn", () => {
    expect(
      validateAffiliateOrderForImport({ ...goodOrder, orderAmount: 100.5 }).allowed,
    ).toBe(false);
    expect(
      validateAffiliateOrderForImport({
        ...goodOrder,
        orderAmount: Number.NaN,
      }).allowed,
    ).toBe(false);
    expect(
      validateAffiliateOrderForImport({
        ...goodOrder,
        orderAmount: Number.POSITIVE_INFINITY,
      }).allowed,
    ).toBe(false);
  });

  it("báo mã đơn trong thông báo cảnh báo", () => {
    const result = validateAffiliateOrderForImport({
      ...goodOrder,
      providerOrderId: "ORDER-XYZ",
      commissionAmount: -5,
    });
    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.error).toContain("ORDER-XYZ");
      expect(result.alert?.metadata?.providerOrderId).toBe("ORDER-XYZ");
    }
  });
});
