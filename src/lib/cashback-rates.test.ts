import { describe, expect, it } from "vitest";
import {
  estimateCashback,
  filterRatesByQuery,
  SHOPEE_CASHBACK_RATES,
} from "./cashback-rates";

describe("estimateCashback", () => {
  it("tính theo phần trăm và làm tròn xuống nghìn", () => {
    expect(estimateCashback(100_000, 8)).toBe(8_000);
    expect(estimateCashback(199_000, 8)).toBe(15_000);
    expect(estimateCashback(99_000, 3.5)).toBe(3_000);
  });

  it("áp mức hoàn tối đa cho mỗi đơn", () => {
    expect(estimateCashback(2_000_000, 8, 50_000)).toBe(50_000);
    expect(estimateCashback(100_000, 8, 50_000)).toBe(8_000);
    expect(estimateCashback(2_000_000, 8, null)).toBe(160_000);
    expect(estimateCashback(2_000_000, 8)).toBe(160_000);
  });

  it("trả 0 khi số tiền hoặc tỷ lệ không hợp lệ", () => {
    expect(estimateCashback(0, 8)).toBe(0);
    expect(estimateCashback(-100_000, 8)).toBe(0);
    expect(estimateCashback(Number.NaN, 8)).toBe(0);
    expect(estimateCashback(100_000, 0)).toBe(0);
    expect(estimateCashback(100_000, Number.POSITIVE_INFINITY)).toBe(0);
    expect(estimateCashback(999, 1)).toBe(0);
  });
});

describe("filterRatesByQuery", () => {
  it("chuỗi rỗng trả về toàn bộ bảng", () => {
    expect(filterRatesByQuery("")).toHaveLength(SHOPEE_CASHBACK_RATES.length);
    expect(filterRatesByQuery("   ")).toHaveLength(SHOPEE_CASHBACK_RATES.length);
  });

  it("tìm không phân biệt dấu và hoa/thường", () => {
    const results = filterRatesByQuery("dien tu");
    expect(results.map((item) => item.id)).toEqual(["dien-tu-cong-nghe"]);

    const accented = filterRatesByQuery("Điện tử");
    expect(accented.map((item) => item.id)).toEqual(["dien-tu-cong-nghe"]);
  });

  it("tìm theo ghi chú hoặc nhiều từ khóa", () => {
    const results = filterRatesByQuery("mỹ phẩm");
    expect(results.some((item) => item.id === "sac-dep-my-pham")).toBe(true);
    expect(filterRatesByQuery("khong ton tai")).toEqual([]);
  });

  it("mỗi ngành hàng có đủ trường và id duy nhất", () => {
    const ids = new Set<string>();
    for (const rate of SHOPEE_CASHBACK_RATES) {
      expect(rate.id).toBeTruthy();
      expect(rate.category).toBeTruthy();
      expect(rate.rateRange).toMatch(/\d+%\s*-\s*\d+%/);
      expect(rate.estimatedDays).toBeTruthy();
      expect(rate.notes).toBeTruthy();
      expect(
        rate.maxCapPerOrder === null ||
          (Number.isInteger(rate.maxCapPerOrder) && rate.maxCapPerOrder > 0),
      ).toBe(true);
      ids.add(rate.id);
    }
    expect(ids.size).toBe(SHOPEE_CASHBACK_RATES.length);
  });
});
