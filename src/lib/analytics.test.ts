import { describe, expect, it } from "vitest";
import {
  addCivilDays,
  addCivilMonths,
  buildPeriodAnalytics,
  buildPlatformStats,
  buildReceipt,
  buildTimeSeries,
  buildTopShops,
  buildWalletOverview,
  formatDateParam,
  hcmMidnightToUtc,
  ordersInPeriod,
  parseDateParam,
  parseRange,
  parseWalletTab,
  periodLabel,
  resolvePeriod,
  todayInHcm,
  walletTabTypes,
  type AnalyticsOrder,
} from "./analytics";

const NOW = new Date("2026-12-25T05:00:00Z"); // 12:00 ngày 25/12/2026 giờ VN

function order(overrides: Partial<AnalyticsOrder> = {}): AnalyticsOrder {
  return {
    createdAt: new Date("2026-12-10T03:00:00Z"), // 10:00 ngày 10/12 giờ VN
    status: "PENDING",
    orderAmount: 200_000,
    cashbackAmount: 14_000,
    platform: "SHOPEE",
    shopName: "Shop A",
    ...overrides,
  };
}

describe("parseRange / parseWalletTab", () => {
  it("chấp nhận day|month|year, còn lại mặc định month", () => {
    expect(parseRange("day")).toBe("day");
    expect(parseRange("year")).toBe("year");
    expect(parseRange("month")).toBe("month");
    expect(parseRange(undefined)).toBe("month");
    expect(parseRange("week")).toBe("month");
  });

  it("chấp nhận all|order|withdrawal, còn lại mặc định all", () => {
    expect(parseWalletTab("order")).toBe("order");
    expect(parseWalletTab("withdrawal")).toBe("withdrawal");
    expect(parseWalletTab("all")).toBe("all");
    expect(parseWalletTab("xyz")).toBe("all");
  });

  it("lọc loại giao dịch theo tab", () => {
    expect(walletTabTypes("all")).toBeNull();
    expect(walletTabTypes("order")).toEqual(["CASHBACK", "CASHBACK_REVERSAL"]);
    expect(walletTabTypes("withdrawal")).toEqual([
      "WITHDRAWAL",
      "WITHDRAWAL_REFUND",
    ]);
  });
});

describe("ngày theo múi giờ Việt Nam", () => {
  it("đổi ngày UTC sang ngày VN (cộng 7 giờ)", () => {
    // 18:30 UTC ngày 31/12 = 01:30 ngày 1/1 năm sau giờ VN
    expect(todayInHcm(new Date("2026-12-31T18:30:00Z"))).toEqual({
      year: 2027,
      month: 1,
      day: 1,
    });
    expect(todayInHcm(NOW)).toEqual({ year: 2026, month: 12, day: 25 });
  });

  it("đầu ngày VN tương ứng 17:00 UTC hôm trước", () => {
    expect(hcmMidnightToUtc({ year: 2026, month: 12, day: 1 }).toISOString()).toBe(
      "2026-11-30T17:00:00.000Z",
    );
  });

  it("parse và format ngày YYYY-MM-DD, loại ngày không tồn tại", () => {
    expect(parseDateParam("2026-12-25")).toEqual({ year: 2026, month: 12, day: 25 });
    expect(parseDateParam("2026-02-30")).toBeNull();
    expect(parseDateParam("25/12/2026")).toBeNull();
    expect(parseDateParam(undefined)).toBeNull();
    expect(formatDateParam({ year: 2026, month: 2, day: 5 })).toBe("2026-02-05");
  });

  it("cộng ngày/tháng không bị tràn", () => {
    expect(addCivilDays({ year: 2026, month: 12, day: 31 }, 1)).toEqual({
      year: 2027,
      month: 1,
      day: 1,
    });
    expect(addCivilMonths({ year: 2026, month: 1, day: 1 }, -1)).toEqual({
      year: 2025,
      month: 12,
      day: 1,
    });
  });
});

describe("resolvePeriod", () => {
  it("mặc định là tháng hiện tại theo giờ VN", () => {
    const period = resolvePeriod(undefined, undefined, NOW);
    expect(period.range).toBe("month");
    expect(period.label).toBe("Tháng 12/2026");
    expect(period.start.toISOString()).toBe("2026-11-30T17:00:00.000Z");
    expect(period.end.toISOString()).toBe("2026-12-31T17:00:00.000Z");
    expect(period.prevDate).toBe("2026-11-01");
    expect(period.nextDate).toBe("2027-01-01");
    expect(period.dateParam).toBe("2026-12-01");
  });

  it("chế độ ngày: từ 00:00 đến 24:00 giờ VN", () => {
    const period = resolvePeriod("day", "2026-12-25", NOW);
    expect(period.label).toBe("25/12/2026");
    expect(period.start.toISOString()).toBe("2026-12-24T17:00:00.000Z");
    expect(period.end.toISOString()).toBe("2026-12-25T17:00:00.000Z");
    expect(period.prevDate).toBe("2026-12-24");
    expect(period.nextDate).toBe("2026-12-26");
  });

  it("chế độ năm: từ 1/1 đến hết 31/12 giờ VN", () => {
    const period = resolvePeriod("year", "2026-12-25", NOW);
    expect(period.label).toBe("Năm 2026");
    expect(period.start.toISOString()).toBe("2025-12-31T17:00:00.000Z");
    expect(period.end.toISOString()).toBe("2026-12-31T17:00:00.000Z");
    expect(period.prevDate).toBe("2025-01-01");
    expect(period.nextDate).toBe("2027-01-01");
    expect(period.dateParam).toBe("2026-01-01");
  });

  it("ngày sai thì quay về hôm nay", () => {
    const period = resolvePeriod("day", "khong-phai-ngay", NOW);
    expect(period.dateParam).toBe("2026-12-25");
  });

  it("nhãn kỳ", () => {
    expect(periodLabel("day", { year: 2026, month: 1, day: 5 })).toBe("05/01/2026");
    expect(periodLabel("month", { year: 2026, month: 3, day: 1 })).toBe("Tháng 03/2026");
    expect(periodLabel("year", { year: 2026, month: 1, day: 1 })).toBe("Năm 2026");
  });
});

describe("ordersInPeriod", () => {
  it("lấy đơn trong khoảng [start, end)", () => {
    const period = resolvePeriod("day", "2026-12-25", NOW);
    const inside = order({ createdAt: new Date("2026-12-24T17:00:00Z") });
    const atEnd = order({ createdAt: new Date("2026-12-25T17:00:00Z") });
    const before = order({ createdAt: new Date("2026-12-24T16:59:59Z") });
    expect(ordersInPeriod([inside, atEnd, before], period)).toEqual([inside]);
  });
});

describe("buildReceipt", () => {
  it("tổng chi, hoàn và thực chi; bỏ đơn REJECTED", () => {
    const receipt = buildReceipt([
      order({ status: "PENDING", orderAmount: 200_000, cashbackAmount: 14_000 }),
      order({ status: "APPROVED", orderAmount: 300_000, cashbackAmount: 21_000 }),
      order({ status: "PAID", orderAmount: 100_000, cashbackAmount: 7_000 }),
      order({ status: "REJECTED", orderAmount: 999_000, cashbackAmount: 99_000 }),
    ]);
    expect(receipt).toEqual({
      orderCount: 3,
      rejectedCount: 1,
      spent: 600_000,
      cashback: 42_000,
      netSpent: 558_000,
    });
  });

  it("không có đơn thì bằng 0", () => {
    expect(buildReceipt([])).toEqual({
      orderCount: 0,
      rejectedCount: 0,
      spent: 0,
      cashback: 0,
      netSpent: 0,
    });
  });
});

describe("buildTimeSeries", () => {
  it("xem tháng: đủ các ngày trong tháng, gom theo ngày giờ VN", () => {
    const period = resolvePeriod("month", "2026-02-01", NOW);
    const series = buildTimeSeries(
      [
        // 2026-02-28T18:00Z = 01:00 ngày 1/3 giờ VN -> nằm ngoài tháng 2
        order({ createdAt: new Date("2026-02-28T18:00:00Z") }),
        // 2026-01-31T17:30Z = 00:30 ngày 1/2 giờ VN -> ngày 1/2
        order({
          createdAt: new Date("2026-01-31T17:30:00Z"),
          status: "APPROVED",
          orderAmount: 100_000,
          cashbackAmount: 10_000,
        }),
        // 2026-02-10T03:00Z = 10:00 ngày 10/2 giờ VN -> ngày 10/2
        order({
          createdAt: new Date("2026-02-10T03:00:00Z"),
          status: "PENDING",
          orderAmount: 200_000,
          cashbackAmount: 20_000,
        }),
      ],
      period,
    );
    expect(series).toHaveLength(28);
    expect(series[0]).toEqual({
      label: "01/02",
      spent: 100_000,
      cashback: 10_000,
      pending: 0,
      approved: 10_000,
    });
    expect(series[9]).toEqual({
      label: "10/02",
      spent: 200_000,
      cashback: 20_000,
      pending: 20_000,
      approved: 0,
    });
    // Đơn ngoài kỳ không bị tính vào đâu
    expect(series.reduce((sum, point) => sum + point.spent, 0)).toBe(300_000);
  });

  it("xem năm: 12 tháng, gom theo tháng", () => {
    const period = resolvePeriod("year", "2026-01-01", NOW);
    const series = buildTimeSeries(
      [
        order({
          createdAt: new Date("2026-03-15T03:00:00Z"),
          status: "PAID",
          orderAmount: 100_000,
          cashbackAmount: 10_000,
        }),
        order({
          createdAt: new Date("2026-03-20T03:00:00Z"),
          status: "REJECTED",
          orderAmount: 999_000,
          cashbackAmount: 99_000,
        }),
        order({
          createdAt: new Date("2026-11-02T03:00:00Z"),
          status: "PENDING",
          orderAmount: 50_000,
          cashbackAmount: 5_000,
        }),
        // Năm khác -> bỏ qua
        order({ createdAt: new Date("2025-06-01T03:00:00Z") }),
      ],
      period,
    );
    expect(series).toHaveLength(12);
    expect(series[0].label).toBe("Tháng 1/2026");
    expect(series[2]).toEqual({
      label: "Tháng 3/2026",
      spent: 100_000,
      cashback: 10_000,
      pending: 0,
      approved: 10_000,
    });
    expect(series[10]).toEqual({
      label: "Tháng 11/2026",
      spent: 50_000,
      cashback: 5_000,
      pending: 5_000,
      approved: 0,
    });
  });

  it("xem ngày: 24 ô theo giờ VN", () => {
    const period = resolvePeriod("day", "2026-12-25", NOW);
    const series = buildTimeSeries(
      [
        // 2026-12-24T17:30Z = 00:30 ngày 25/12 giờ VN
        order({
          createdAt: new Date("2026-12-24T17:30:00Z"),
          status: "APPROVED",
          orderAmount: 100_000,
          cashbackAmount: 8_000,
        }),
        // 2026-12-25T10:00Z = 17:00 ngày 25/12 giờ VN
        order({
          createdAt: new Date("2026-12-25T10:00:00Z"),
          status: "PENDING",
          orderAmount: 200_000,
          cashbackAmount: 12_000,
        }),
      ],
      period,
    );
    expect(series).toHaveLength(24);
    expect(series[0]).toEqual({
      label: "00:00",
      spent: 100_000,
      cashback: 8_000,
      pending: 0,
      approved: 8_000,
    });
    expect(series[17]).toEqual({
      label: "17:00",
      spent: 200_000,
      cashback: 12_000,
      pending: 12_000,
      approved: 0,
    });
  });
});

describe("thống kê theo sàn và shop", () => {
  const orders = [
    order({ platform: "SHOPEE", shopName: "Shop A", cashbackAmount: 20_000, orderAmount: 200_000 }),
    order({ platform: "SHOPEE", shopName: " shop a ", cashbackAmount: 10_000, orderAmount: 100_000, status: "APPROVED" }),
    order({ platform: "LAZADA", shopName: "Shop B", cashbackAmount: 30_000, orderAmount: 300_000 }),
    order({ platform: "TIKTOK_SHOP", shopName: null, cashbackAmount: 40_000, orderAmount: 400_000 }),
    order({ platform: "SHOPEE", shopName: "Shop A", cashbackAmount: 99_000, orderAmount: 990_000, status: "REJECTED" }),
    order({ platform: "SHOPEE", shopName: "", cashbackAmount: 5_000, orderAmount: 50_000 }),
  ];

  it("theo sàn: bỏ REJECTED, gộp theo platform, sắp xếp theo tiền hoàn", () => {
    const stats = buildPlatformStats(orders);
    expect(stats).toEqual([
      { platform: "TIKTOK_SHOP", orderCount: 1, orderAmount: 400_000, cashbackAmount: 40_000 },
      { platform: "SHOPEE", orderCount: 3, orderAmount: 350_000, cashbackAmount: 35_000 },
      { platform: "LAZADA", orderCount: 1, orderAmount: 300_000, cashbackAmount: 30_000 },
    ]);
  });

  it("top shop: bỏ tên rỗng và REJECTED, gộp không phân biệt hoa thường", () => {
    const shops = buildTopShops(orders, 5);
    expect(shops).toEqual([
      { shopName: "Shop A", orderCount: 2, cashbackAmount: 30_000 },
      { shopName: "Shop B", orderCount: 1, cashbackAmount: 30_000 },
    ]);
    expect(buildTopShops(orders, 1)).toHaveLength(1);
    expect(buildTopShops([], 5)).toEqual([]);
  });

  it("buildPeriodAnalytics gộp đủ biên lai, chuỗi thời gian, sàn, shop", () => {
    const period = resolvePeriod("month", "2026-12-01", NOW);
    const result = buildPeriodAnalytics(
      [
        order({
          createdAt: new Date("2026-12-10T03:00:00Z"),
          shopName: "Shop A",
          platform: "SHOPEE",
        }),
        order({
          createdAt: new Date("2026-12-11T03:00:00Z"),
          shopName: "Shop B",
          platform: "LAZADA",
          status: "APPROVED",
          cashbackAmount: 20_000,
        }),
        // Tháng khác
        order({ createdAt: new Date("2026-11-10T03:00:00Z"), shopName: "Shop C" }),
      ],
      period,
    );
    expect(result.receipt.orderCount).toBe(2);
    expect(result.receipt.spent).toBe(400_000);
    expect(result.series).toHaveLength(31);
    expect(result.platforms.map((stat) => stat.platform)).toEqual([
      "LAZADA",
      "SHOPEE",
    ]);
    expect(result.topShops.map((shop) => shop.shopName)).toEqual([
      "Shop B",
      "Shop A",
    ]);
  });
});

describe("buildWalletOverview", () => {
  it("tách rõ 3 chỉ số ví", () => {
    expect(
      buildWalletOverview({
        availableBalance: 120_000,
        pendingCashback: 30_000,
        totalPaidOut: 500_000,
      }),
    ).toEqual({
      availableBalance: 120_000,
      pendingCashback: 30_000,
      totalPaidOut: 500_000,
    });
  });
});
