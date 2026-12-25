import type { OrderStatus, Platform } from "@/generated/prisma/enums";
import type { WalletTransactionType } from "@/generated/prisma/enums";

// Thống kê thu chi cho người dùng. Toàn bộ hàm ở đây là hàm thuần (không đọc DB,
// không đọc giờ hệ thống) để dễ kiểm thử và tái sử dụng khi vẽ biểu đồ sau này.
//
// Mọi mốc thời gian được tính theo múi giờ Asia/Ho_Chi_Minh (UTC+7, không có giờ mùa hè).

export const HCM_OFFSET_MS = 7 * 60 * 60 * 1000;

export type AnalyticsRange = "day" | "month" | "year";
export type WalletTab = "all" | "order" | "withdrawal";

export type CivilDate = { year: number; month: number; day: number };

export type AnalyticsPeriod = {
  range: AnalyticsRange;
  /** Ngày neo của kỳ (đầu tháng với range=month, 1/1 với range=year). */
  anchor: CivilDate;
  /** Thời điểm bắt đầu kỳ (bao gồm), tính bằng UTC. */
  start: Date;
  /** Thời điểm kết thúc kỳ (không bao gồm), tính bằng UTC. */
  end: Date;
  label: string;
  /** Ngày dùng cho nút chuyển kỳ trước / kỳ sau (YYYY-MM-DD). */
  prevDate: string;
  nextDate: string;
  dateParam: string;
};

export type AnalyticsOrder = {
  createdAt: Date;
  status: OrderStatus;
  orderAmount: number;
  cashbackAmount: number;
  platform: Platform;
  shopName: string | null;
};

export type TimeSeriesPoint = {
  label: string;
  /** Tổng orderAmount của đơn không bị REJECTED trong ô thời gian. */
  spent: number;
  /** Tổng cashbackAmount của đơn không bị REJECTED trong ô thời gian. */
  cashback: number;
  /** Tổng cashbackAmount của đơn đang PENDING trong ô thời gian. */
  pending: number;
  /** Tổng cashbackAmount của đơn APPROVED/PAID trong ô thời gian. */
  approved: number;
};

export type PeriodReceipt = {
  orderCount: number;
  rejectedCount: number;
  /** Tổng orderAmount các đơn không bị REJECTED. */
  spent: number;
  /** Tổng cashbackAmount các đơn không bị REJECTED. */
  cashback: number;
  /** Thực chi = spent - cashback. */
  netSpent: number;
};

export type PlatformStat = {
  platform: Platform;
  orderCount: number;
  orderAmount: number;
  cashbackAmount: number;
};

export type ShopStat = {
  shopName: string;
  orderCount: number;
  cashbackAmount: number;
};

export type WalletOverview = {
  availableBalance: number;
  pendingCashback: number;
  totalPaidOut: number;
};

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function parseRange(value: unknown): AnalyticsRange {
  return value === "day" || value === "year" || value === "month"
    ? value
    : "month";
}

export function parseWalletTab(value: unknown): WalletTab {
  return value === "order" || value === "withdrawal" ? value : "all";
}

export function isValidCivilDate(civil: CivilDate): boolean {
  if (
    !Number.isInteger(civil.year) ||
    !Number.isInteger(civil.month) ||
    !Number.isInteger(civil.day)
  ) {
    return false;
  }
  if (civil.year < 2000 || civil.year > 9999) return false;
  if (civil.month < 1 || civil.month > 12) return false;
  if (civil.day < 1 || civil.day > 31) return false;
  const date = new Date(Date.UTC(civil.year, civil.month - 1, civil.day));
  return (
    date.getUTCFullYear() === civil.year &&
    date.getUTCMonth() === civil.month - 1 &&
    date.getUTCDate() === civil.day
  );
}

export function parseDateParam(value: unknown): CivilDate | null {
  if (typeof value !== "string") return null;
  const match = DATE_PATTERN.exec(value.trim());
  if (!match) return null;
  const civil: CivilDate = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
  return isValidCivilDate(civil) ? civil : null;
}

export function formatDateParam(civil: CivilDate): string {
  return `${String(civil.year).padStart(4, "0")}-${pad2(civil.month)}-${pad2(civil.day)}`;
}

export function todayInHcm(now: Date): CivilDate {
  const shifted = new Date(now.getTime() + HCM_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

export function hcmMidnightToUtc(civil: CivilDate): Date {
  return new Date(
    Date.UTC(civil.year, civil.month - 1, civil.day) - HCM_OFFSET_MS,
  );
}

export function addCivilDays(civil: CivilDate, days: number): CivilDate {
  const date = new Date(Date.UTC(civil.year, civil.month - 1, civil.day + days));
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

export function addCivilMonths(civil: CivilDate, months: number): CivilDate {
  // Luôn neo ở ngày 1 để cộng/trừ tháng không bị tràn ngày (31/1 + 1 tháng).
  const date = new Date(Date.UTC(civil.year, civil.month - 1 + months, 1));
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: 1,
  };
}

function normalizeAnchor(range: AnalyticsRange, civil: CivilDate): CivilDate {
  if (range === "month") return { year: civil.year, month: civil.month, day: 1 };
  if (range === "year") return { year: civil.year, month: 1, day: 1 };
  return civil;
}

export function periodLabel(range: AnalyticsRange, anchor: CivilDate): string {
  if (range === "day") {
    return `${pad2(anchor.day)}/${pad2(anchor.month)}/${anchor.year}`;
  }
  if (range === "month") {
    return `Tháng ${pad2(anchor.month)}/${anchor.year}`;
  }
  return `Năm ${anchor.year}`;
}

// Xác định kỳ thống kê từ query params. Không có / sai date thì lấy ngày hiện tại
// theo múi giờ Việt Nam.
export function resolvePeriod(
  rangeInput: unknown,
  dateInput: unknown,
  now: Date,
): AnalyticsPeriod {
  const range = parseRange(rangeInput);
  const parsed = parseDateParam(dateInput);
  const anchor = normalizeAnchor(range, parsed ?? todayInHcm(now));

  let startCivil: CivilDate;
  let endCivil: CivilDate;
  let prevAnchor: CivilDate;
  let nextAnchor: CivilDate;

  if (range === "day") {
    startCivil = anchor;
    endCivil = addCivilDays(anchor, 1);
    prevAnchor = addCivilDays(anchor, -1);
    nextAnchor = addCivilDays(anchor, 1);
  } else if (range === "month") {
    startCivil = anchor;
    endCivil = addCivilMonths(anchor, 1);
    prevAnchor = addCivilMonths(anchor, -1);
    nextAnchor = addCivilMonths(anchor, 1);
  } else {
    startCivil = anchor;
    endCivil = { year: anchor.year + 1, month: 1, day: 1 };
    prevAnchor = { year: anchor.year - 1, month: 1, day: 1 };
    nextAnchor = { year: anchor.year + 1, month: 1, day: 1 };
  }

  return {
    range,
    anchor,
    start: hcmMidnightToUtc(startCivil),
    end: hcmMidnightToUtc(endCivil),
    label: periodLabel(range, anchor),
    prevDate: formatDateParam(prevAnchor),
    nextDate: formatDateParam(nextAnchor),
    dateParam: formatDateParam(anchor),
  };
}

export function ordersInPeriod<T extends { createdAt: Date }>(
  orders: readonly T[],
  period: Pick<AnalyticsPeriod, "start" | "end">,
): T[] {
  return orders.filter(
    (order) =>
      order.createdAt.getTime() >= period.start.getTime() &&
      order.createdAt.getTime() < period.end.getTime(),
  );
}

function hcmParts(date: Date): { year: number; month: number; day: number; hour: number } {
  const shifted = new Date(date.getTime() + HCM_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
  };
}

function emptyPoint(label: string): TimeSeriesPoint {
  return { label, spent: 0, cashback: 0, pending: 0, approved: 0 };
}

function accumulate(
  point: TimeSeriesPoint,
  order: Pick<AnalyticsOrder, "status" | "orderAmount" | "cashbackAmount">,
): void {
  if (order.status === "REJECTED") return;
  point.spent += order.orderAmount;
  point.cashback += order.cashbackAmount;
  if (order.status === "PENDING") {
    point.pending += order.cashbackAmount;
  } else {
    point.approved += order.cashbackAmount;
  }
}

// Dựng khung chuỗi thời gian đầy đủ cho kỳ đang xem (kể cả các ô không có đơn),
// sẵn sàng cho việc vẽ biểu đồ:
// - range=day: 24 ô theo giờ.
// - range=month: từng ngày trong tháng.
// - range=year: 12 ô theo tháng.
export function buildTimeSeries(
  orders: readonly AnalyticsOrder[],
  period: Pick<AnalyticsPeriod, "range" | "anchor" | "start" | "end">,
): TimeSeriesPoint[] {
  const points: TimeSeriesPoint[] = [];
  const indexByKey = new Map<string, number>();

  if (period.range === "day") {
    for (let hour = 0; hour < 24; hour++) {
      indexByKey.set(`h${hour}`, points.length);
      points.push(emptyPoint(`${pad2(hour)}:00`));
    }
  } else if (period.range === "month") {
    const { year, month } = period.anchor;
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    for (let day = 1; day <= daysInMonth; day++) {
      indexByKey.set(`d${day}`, points.length);
      points.push(emptyPoint(`${pad2(day)}/${pad2(month)}`));
    }
  } else {
    for (let month = 1; month <= 12; month++) {
      indexByKey.set(`m${month}`, points.length);
      points.push(emptyPoint(`Tháng ${month}/${period.anchor.year}`));
    }
  }

  for (const order of ordersInPeriod(orders, period)) {
    const parts = hcmParts(order.createdAt);
    const key =
      period.range === "day"
        ? `h${parts.hour}`
        : period.range === "month"
          ? `d${parts.day}`
          : `m${parts.month}`;
    const index = indexByKey.get(key);
    if (index === undefined) continue;
    accumulate(points[index], order);
  }

  return points;
}

// Biên lai kỳ đang xem. Đơn bị REJECTED không tính vào chi tiền hàng / tiền hoàn.
export function buildReceipt(orders: readonly AnalyticsOrder[]): PeriodReceipt {
  let orderCount = 0;
  let rejectedCount = 0;
  let spent = 0;
  let cashback = 0;

  for (const order of orders) {
    if (order.status === "REJECTED") {
      rejectedCount += 1;
      continue;
    }
    orderCount += 1;
    spent += order.orderAmount;
    cashback += order.cashbackAmount;
  }

  return {
    orderCount,
    rejectedCount,
    spent,
    cashback,
    netSpent: spent - cashback,
  };
}

// Thống kê theo sàn trong kỳ (không tính đơn REJECTED), sắp xếp tiền hoàn giảm dần.
export function buildPlatformStats(
  orders: readonly AnalyticsOrder[],
): PlatformStat[] {
  const byPlatform = new Map<Platform, PlatformStat>();
  for (const order of orders) {
    if (order.status === "REJECTED") continue;
    const stat = byPlatform.get(order.platform) ?? {
      platform: order.platform,
      orderCount: 0,
      orderAmount: 0,
      cashbackAmount: 0,
    };
    stat.orderCount += 1;
    stat.orderAmount += order.orderAmount;
    stat.cashbackAmount += order.cashbackAmount;
    byPlatform.set(order.platform, stat);
  }
  return [...byPlatform.values()].sort(
    (a, b) =>
      b.cashbackAmount - a.cashbackAmount ||
      b.orderCount - a.orderCount ||
      a.platform.localeCompare(b.platform),
  );
}

// Top shop ruột trong kỳ: bỏ đơn REJECTED và đơn không có shopName.
// Gộp tên shop không phân biệt hoa thường / khoảng trắng thừa.
export function buildTopShops(
  orders: readonly AnalyticsOrder[],
  limit = 5,
): ShopStat[] {
  const byKey = new Map<string, ShopStat>();
  for (const order of orders) {
    if (order.status === "REJECTED") continue;
    const name = order.shopName?.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const stat = byKey.get(key) ?? {
      shopName: name,
      orderCount: 0,
      cashbackAmount: 0,
    };
    stat.orderCount += 1;
    stat.cashbackAmount += order.cashbackAmount;
    byKey.set(key, stat);
  }
  return [...byKey.values()]
    .sort(
      (a, b) =>
        b.cashbackAmount - a.cashbackAmount ||
        b.orderCount - a.orderCount ||
        a.shopName.localeCompare(b.shopName, "vi"),
    )
    .slice(0, Math.max(0, limit));
}

export type PeriodAnalytics = {
  receipt: PeriodReceipt;
  series: TimeSeriesPoint[];
  platforms: PlatformStat[];
  topShops: ShopStat[];
};

export function buildPeriodAnalytics(
  allOrders: readonly AnalyticsOrder[],
  period: Pick<AnalyticsPeriod, "range" | "anchor" | "start" | "end">,
  topShopLimit = 5,
): PeriodAnalytics {
  const orders = ordersInPeriod(allOrders, period);
  return {
    receipt: buildReceipt(orders),
    series: buildTimeSeries(allOrders, period),
    platforms: buildPlatformStats(orders),
    topShops: buildTopShops(orders, topShopLimit),
  };
}

// Ba chỉ số ví của người dùng, tách rõ để không nhầm với nhau:
// - availableBalance: tổng WalletTransaction (số dư khả dụng).
// - pendingCashback: tổng cashbackAmount các đơn đang PENDING (chưa vào ví).
// - totalPaidOut: tổng amount các lệnh rút đã PAID.
export function buildWalletOverview(input: {
  availableBalance: number;
  pendingCashback: number;
  totalPaidOut: number;
}): WalletOverview {
  return {
    availableBalance: input.availableBalance,
    pendingCashback: input.pendingCashback,
    totalPaidOut: input.totalPaidOut,
  };
}

export const WALLET_TAB_TYPES: Record<
  WalletTab,
  readonly WalletTransactionType[] | null
> = {
  all: null,
  order: ["CASHBACK", "CASHBACK_REVERSAL"],
  withdrawal: ["WITHDRAWAL", "WITHDRAWAL_REFUND"],
};

export const WALLET_TAB_LABELS: Record<WalletTab, string> = {
  all: "Tất cả",
  order: "Đơn hàng",
  withdrawal: "Rút tiền",
};

export function walletTabTypes(
  tab: WalletTab,
): readonly WalletTransactionType[] | null {
  return WALLET_TAB_TYPES[tab];
}
