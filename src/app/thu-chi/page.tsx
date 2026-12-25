import type { Metadata } from "next";
import Link from "next/link";
import {
  buildPeriodAnalytics,
  buildWalletOverview,
  parseRange,
  parseWalletTab,
  resolvePeriod,
  WALLET_TAB_LABELS,
  walletTabTypes,
  type AnalyticsRange,
  type WalletTab,
} from "@/lib/analytics";
import { formatDateTime, formatVnd } from "@/lib/format";
import { PLATFORM_LABELS } from "@/lib/platform";
import { getDb } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { getWalletBalance } from "@/lib/wallet";
import {
  formatSignedVnd,
  WALLET_TRANSACTION_LABELS,
} from "@/lib/wallet-labels";

export const metadata: Metadata = {
  title: "Lịch sử thu chi",
};

// Trang đọc cookie, searchParams và dữ liệu theo người dùng nên không có phần tĩnh để prerender.
export const instant = false;

type TransactionsSearchParams = {
  range?: string | string[];
  date?: string | string[];
  tab?: string | string[];
};

const RANGE_OPTIONS: { value: AnalyticsRange; label: string }[] = [
  { value: "day", label: "Ngày" },
  { value: "month", label: "Tháng" },
  { value: "year", label: "Năm" },
];

const TAB_OPTIONS: WalletTab[] = ["all", "order", "withdrawal"];

function firstValue(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

function buildHref(input: {
  range: AnalyticsRange;
  date: string;
  tab: WalletTab;
}): string {
  const params = new URLSearchParams();
  params.set("range", input.range);
  params.set("date", input.date);
  if (input.tab !== "all") params.set("tab", input.tab);
  return `/thu-chi?${params.toString()}`;
}

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<TransactionsSearchParams>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const range = parseRange(firstValue(params.range));
  const tab = parseWalletTab(firstValue(params.tab));
  const period = resolvePeriod(range, firstValue(params.date), new Date());

  const db = getDb();
  const tabTypes = walletTabTypes(tab);

  const [
    availableBalance,
    pendingAgg,
    paidOutAgg,
    allOrders,
    transactions,
  ] = await Promise.all([
    getWalletBalance(user.id, db),
    db.order.aggregate({
      where: { userId: user.id, status: "PENDING" },
      _sum: { cashbackAmount: true },
    }),
    db.withdrawal.aggregate({
      where: { userId: user.id, status: "PAID" },
      _sum: { amount: true },
    }),
    db.order.findMany({
      where: { userId: user.id },
      select: {
        createdAt: true,
        status: true,
        orderAmount: true,
        cashbackAmount: true,
        platform: true,
        shopName: true,
      },
    }),
    db.walletTransaction.findMany({
      where: {
        userId: user.id,
        ...(tabTypes ? { type: { in: [...tabTypes] } } : {}),
      },
      orderBy: { createdAt: "desc" },
      include: {
        order: { select: { providerOrderId: true, platform: true } },
        withdrawal: { select: { bankCode: true, bankAccount: true } },
      },
    }),
  ]);

  const overview = buildWalletOverview({
    availableBalance,
    pendingCashback: pendingAgg._sum.cashbackAmount ?? 0,
    totalPaidOut: paidOutAgg._sum.amount ?? 0,
  });
  const analytics = buildPeriodAnalytics(allOrders, period);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Lịch sử thu chi</h1>
        <p className="mt-1 text-stone-600">
          Mọi lần tiền vào và tiền ra của ví.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Tổng quan ví</h2>
        <dl className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-stone-200 bg-white p-5">
            <dt className="text-sm text-stone-500">Số dư khả dụng</dt>
            <dd className="mt-1 text-xl font-bold">
              {formatVnd(overview.availableBalance)}
            </dd>
            <p className="mt-1 text-xs text-stone-400">
              Tổng các giao dịch đã ghi sổ
            </p>
          </div>
          <div className="rounded-xl border border-stone-200 bg-white p-5">
            <dt className="text-sm text-stone-500">Tiền hoàn chờ duyệt</dt>
            <dd className="mt-1 text-xl font-bold text-amber-700">
              {formatVnd(overview.pendingCashback)}
            </dd>
            <p className="mt-1 text-xs text-stone-400">
              Đơn đang chờ xác nhận, chưa vào ví
            </p>
          </div>
          <div className="rounded-xl border border-stone-200 bg-white p-5">
            <dt className="text-sm text-stone-500">Đã rút về ngân hàng</dt>
            <dd className="mt-1 text-xl font-bold text-stone-700">
              {formatVnd(overview.totalPaidOut)}
            </dd>
            <p className="mt-1 text-xs text-stone-400">
              Các lệnh rút đã chuyển khoản
            </p>
          </div>
        </dl>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">
            Thống kê theo kỳ · {period.label}
          </h2>
          <div className="flex flex-wrap items-center gap-1 text-sm">
            {RANGE_OPTIONS.map((option) => {
              const active = option.value === range;
              return (
                <Link
                  key={option.value}
                  href={buildHref({
                    range: option.value,
                    date: period.dateParam,
                    tab,
                  })}
                  className={`rounded-md px-3 py-1.5 font-medium ${
                    active
                      ? "bg-orange-100 text-orange-700"
                      : "text-stone-600 hover:bg-stone-100"
                  }`}
                >
                  {option.label}
                </Link>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 text-sm">
          <Link
            href={buildHref({ range, date: period.prevDate, tab })}
            className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-medium text-stone-700 hover:bg-stone-50"
          >
            ← Kỳ trước
          </Link>
          <span className="font-medium text-stone-700">{period.label}</span>
          <Link
            href={buildHref({ range, date: period.nextDate, tab })}
            className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-medium text-stone-700 hover:bg-stone-50"
          >
            Kỳ sau →
          </Link>
        </div>

        <dl className="grid gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-stone-200 bg-white p-4">
            <dt className="text-xs text-stone-500">Tổng chi tiền hàng</dt>
            <dd className="mt-1 text-lg font-bold">
              {formatVnd(analytics.receipt.spent)}
            </dd>
          </div>
          <div className="rounded-xl border border-stone-200 bg-white p-4">
            <dt className="text-xs text-stone-500">Tổng tiền hoàn</dt>
            <dd className="mt-1 text-lg font-bold text-green-700">
              {formatVnd(analytics.receipt.cashback)}
            </dd>
          </div>
          <div className="rounded-xl border border-stone-200 bg-white p-4">
            <dt className="text-xs text-stone-500">Thực chi</dt>
            <dd className="mt-1 text-lg font-bold text-orange-700">
              {formatVnd(analytics.receipt.netSpent)}
            </dd>
          </div>
          <div className="rounded-xl border border-stone-200 bg-white p-4">
            <dt className="text-xs text-stone-500">Đơn trong kỳ</dt>
            <dd className="mt-1 text-lg font-bold">
              {analytics.receipt.orderCount}
              {analytics.receipt.rejectedCount > 0 && (
                <span className="ml-1 text-xs font-normal text-stone-500">
                  ({analytics.receipt.rejectedCount} bị từ chối)
                </span>
              )}
            </dd>
          </div>
        </dl>

        <div className="rounded-xl border border-stone-200 bg-white">
          <h3 className="border-b border-stone-100 px-4 py-3 text-sm font-semibold">
            {range === "day"
              ? "Theo giờ"
              : range === "month"
                ? "Theo ngày"
                : "Theo tháng"}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50 text-xs text-stone-500">
                <tr>
                  <th className="px-4 py-2 font-medium">Thời gian</th>
                  <th className="px-4 py-2 text-right font-medium">Chi tiền hàng</th>
                  <th className="px-4 py-2 text-right font-medium">Tiền hoàn</th>
                  <th className="px-4 py-2 text-right font-medium">Chờ duyệt</th>
                  <th className="px-4 py-2 text-right font-medium">Đã duyệt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {analytics.series.map((point) => (
                  <tr key={point.label}>
                    <td className="px-4 py-2 font-medium text-stone-700">
                      {point.label}
                    </td>
                    <td className="px-4 py-2 text-right">
                      {formatVnd(point.spent)}
                    </td>
                    <td className="px-4 py-2 text-right text-green-700">
                      {formatVnd(point.cashback)}
                    </td>
                    <td className="px-4 py-2 text-right text-amber-700">
                      {formatVnd(point.pending)}
                    </td>
                    <td className="px-4 py-2 text-right">
                      {formatVnd(point.approved)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-stone-200 bg-white">
            <h3 className="border-b border-stone-100 px-4 py-3 text-sm font-semibold">
              Theo sàn
            </h3>
            {analytics.platforms.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-stone-500">
                Chưa có đơn trong kỳ.
              </p>
            ) : (
              <ul className="divide-y divide-stone-100 text-sm">
                {analytics.platforms.map((stat) => (
                  <li
                    key={stat.platform}
                    className="flex items-center justify-between gap-2 px-4 py-2.5"
                  >
                    <span className="font-medium">
                      {PLATFORM_LABELS[stat.platform]}
                    </span>
                    <span className="text-right text-xs text-stone-500">
                      {stat.orderCount} đơn ·{" "}
                      <span className="font-medium text-green-700">
                        {formatVnd(stat.cashbackAmount)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-stone-200 bg-white">
            <h3 className="border-b border-stone-100 px-4 py-3 text-sm font-semibold">
              Top 5 shop ruột
            </h3>
            {analytics.topShops.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-stone-500">
                Chưa có dữ liệu shop trong kỳ.
              </p>
            ) : (
              <ol className="divide-y divide-stone-100 text-sm">
                {analytics.topShops.map((shop, index) => (
                  <li
                    key={shop.shopName}
                    className="flex items-center justify-between gap-2 px-4 py-2.5"
                  >
                    <span className="min-w-0 truncate font-medium">
                      {index + 1}. {shop.shopName}
                    </span>
                    <span className="shrink-0 text-xs text-stone-500">
                      {shop.orderCount} đơn ·{" "}
                      <span className="font-medium text-green-700">
                        {formatVnd(shop.cashbackAmount)}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Sổ thu chi</h2>
          <div className="flex items-center gap-1 text-sm">
            {TAB_OPTIONS.map((option) => {
              const active = option === tab;
              return (
                <Link
                  key={option}
                  href={buildHref({
                    range,
                    date: period.dateParam,
                    tab: option,
                  })}
                  className={`rounded-md px-3 py-1.5 font-medium ${
                    active
                      ? "bg-orange-100 text-orange-700"
                      : "text-stone-600 hover:bg-stone-100"
                  }`}
                >
                  {WALLET_TAB_LABELS[option]}
                </Link>
              );
            })}
          </div>
        </div>

        {transactions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center text-stone-500">
            <p>
              {tab === "all"
                ? "Chưa có giao dịch nào."
                : "Chưa có giao dịch nào trong mục này."}
            </p>
            <p className="mt-1 text-sm">
              Khi đơn hàng được duyệt, tiền hoàn sẽ được cộng vào ví và hiện ở đây.
              Xem trạng thái tại{" "}
              <Link
                href="/don-hang"
                className="text-orange-600 underline hover:text-orange-700"
              >
                Đơn hàng
              </Link>
              .
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {transactions.map((tx) => {
              const isIncoming = tx.amount > 0;
              return (
                <li
                  key={tx.id}
                  className="rounded-xl border border-stone-200 bg-white p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="font-semibold">
                        {WALLET_TRANSACTION_LABELS[tx.type]}
                      </p>
                      <p className="text-xs text-stone-500">
                        {formatDateTime(tx.createdAt)}
                      </p>
                      <p className="break-all font-mono text-xs text-stone-500">
                        {tx.order
                          ? `${PLATFORM_LABELS[tx.order.platform]} · Mã đơn: ${tx.order.providerOrderId}`
                          : tx.withdrawal
                            ? `Rút tiền về ${tx.withdrawal.bankCode} · ${tx.withdrawal.bankAccount}`
                            : "Không gắn với đơn hoặc lệnh rút"}
                      </p>
                    </div>

                    <p
                      className={`text-lg font-bold ${
                        isIncoming ? "text-green-700" : "text-stone-700"
                      }`}
                    >
                      {formatSignedVnd(tx.amount)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
