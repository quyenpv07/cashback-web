import { describe, expect, it } from "vitest";
import { cashbackFromCommission, roundDownToThousand } from "./cashback";

describe("cashback", () => {
  it("người dùng nhận 70% hoa hồng, làm tròn xuống nghìn", () => {
    expect(cashbackFromCommission(50_000)).toBe(35_000);
    expect(cashbackFromCommission(49_999)).toBe(34_000);
    expect(cashbackFromCommission(1_000)).toBe(0);
  });

  it("hoa hồng không dương hoặc không hợp lệ thì hoàn tiền 0", () => {
    expect(cashbackFromCommission(0)).toBe(0);
    expect(cashbackFromCommission(-10_000)).toBe(0);
    expect(cashbackFromCommission(Number.NaN)).toBe(0);
    expect(cashbackFromCommission(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it("làm tròn xuống nghìn", () => {
    expect(roundDownToThousand(12_345)).toBe(12_000);
    expect(roundDownToThousand(1_999)).toBe(1_000);
    expect(roundDownToThousand(999)).toBe(0);
  });
});
