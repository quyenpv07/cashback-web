import { describe, expect, it } from "vitest";
import {
  evaluateWithdrawalCooldown,
  evaluateWithdrawalRequest,
  extendWithdrawalLock,
  formatUnlockTime,
  PASSWORD_CHANGE_COOLDOWN_HOURS,
} from "./fraud-rules";

const now = new Date("2026-12-25T12:00:00Z");
const oldAccount = new Date(now.getTime() - 48 * 60 * 60 * 1000);

const base = {
  accountCreatedAt: oldAccount,
  now,
  pendingWithdrawalCount: 0,
  withdrawalsLast24h: 0,
  sharedBankAccountUsers: [] as string[],
  emailVerifiedAt: new Date("2026-12-01T00:00:00Z") as Date | null,
  passwordChangedAt: null as Date | null,
  withdrawalLockedUntil: null as Date | null,
};

describe("quy tắc xác thực email khi rút tiền", () => {
  it("chặn khi chưa xác thực email", () => {
    const result = evaluateWithdrawalRequest({ ...base, emailVerifiedAt: null });
    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.error).toContain("xác thực email");
      expect(result.alert).toBeUndefined();
    }
  });

  it("chặn khi emailVerifiedAt không được truyền (dữ liệu cũ)", () => {
    const withoutEmail = {
      accountCreatedAt: base.accountCreatedAt,
      now: base.now,
      pendingWithdrawalCount: base.pendingWithdrawalCount,
      withdrawalsLast24h: base.withdrawalsLast24h,
      sharedBankAccountUsers: base.sharedBankAccountUsers,
    };
    const result = evaluateWithdrawalRequest(withoutEmail);
    expect(result.allowed).toBe(false);
  });

  it("cho phép khi đã xác thực email và các điều kiện khác đạt", () => {
    expect(evaluateWithdrawalRequest(base)).toEqual({ allowed: true });
  });
});

describe("quy tắc khóa rút tiền 24 giờ sau khi đổi mật khẩu", () => {
  it("chặn khi withdrawalLockedUntil còn hiệu lực", () => {
    const unlock = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    const result = evaluateWithdrawalCooldown({
      now,
      withdrawalLockedUntil: unlock,
    });
    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.unlockAt.getTime()).toBe(unlock.getTime());
      expect(result.error).toContain("tạm khóa");
    }
  });

  it("chặn khi mật khẩu vừa đổi trong vòng 24 giờ", () => {
    const changedAt = new Date(now.getTime() - 23 * 60 * 60 * 1000);
    const result = evaluateWithdrawalCooldown({
      now,
      passwordChangedAt: changedAt,
    });
    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.unlockAt.getTime()).toBe(
        changedAt.getTime() + PASSWORD_CHANGE_COOLDOWN_HOURS * 60 * 60 * 1000,
      );
    }
  });

  it("cho phép khi đã qua đủ 24 giờ kể từ lần đổi mật khẩu", () => {
    const changedAt = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    expect(
      evaluateWithdrawalCooldown({ now, passwordChangedAt: changedAt }),
    ).toEqual({ allowed: true });
  });

  it("lấy thời điểm mở khóa muộn hơn khi cả hai mốc cùng tồn tại", () => {
    const changedAt = new Date(now.getTime() - 60 * 60 * 1000);
    const lock = new Date(now.getTime() + 48 * 60 * 60 * 1000);
    const result = evaluateWithdrawalCooldown({
      now,
      passwordChangedAt: changedAt,
      withdrawalLockedUntil: lock,
    });
    expect(result.allowed).toBe(false);
    if (!result.allowed) expect(result.unlockAt.getTime()).toBe(lock.getTime());
  });

  it("evaluateWithdrawalRequest áp dụng khóa rút tiền sau đổi mật khẩu", () => {
    const result = evaluateWithdrawalRequest({
      ...base,
      passwordChangedAt: new Date(now.getTime() - 60 * 60 * 1000),
    });
    expect(result.allowed).toBe(false);
    if (!result.allowed) expect(result.error).toContain("tạm khóa");
  });

  it("evaluateWithdrawalRequest áp dụng withdrawalLockedUntil", () => {
    const result = evaluateWithdrawalRequest({
      ...base,
      withdrawalLockedUntil: new Date(now.getTime() + 60 * 60 * 1000),
    });
    expect(result.allowed).toBe(false);
  });
});

describe("extendWithdrawalLock và formatUnlockTime", () => {
  it("không rút ngắn thời hạn khóa đang có", () => {
    const existing = new Date("2026-12-30T00:00:00Z");
    const earlier = new Date("2026-12-26T00:00:00Z");
    const later = new Date("2027-01-01T00:00:00Z");
    expect(extendWithdrawalLock(existing, earlier)).toBe(existing);
    expect(extendWithdrawalLock(existing, later)).toBe(later);
    expect(extendWithdrawalLock(null, later)).toBe(later);
  });

  it("định dạng giờ mở khóa theo giờ Việt Nam", () => {
    // 2026-12-25T12:00:00Z = 19:00 cùng ngày giờ Việt Nam.
    expect(formatUnlockTime(new Date("2026-12-25T12:00:00Z"))).toContain("19:00");
  });
});
