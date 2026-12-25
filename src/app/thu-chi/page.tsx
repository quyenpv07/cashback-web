import type { Metadata } from "next";
import Link from "next/link";
import {
  MonthlyChart,
  ReceiptCard,
  StatusBreakdown,
  WalletHero,
  type BreakdownRow,
  type MonthlyPoint,
} from "@/components/ThuChiWidgets";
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

const RANGE_CAPTIONS: Record<AnalyticsRange, string> = {
  day: "Từ 0h đến 24h theo giờ Việt Nam",
  month: "Từ ngày 1 đến cuối tháng",
  year: "Từ tháng 1 đến tháng 12",
};

const TIPS = [
  {
    title: "Dọn giỏ trước",
    body: "Món nào sẵn trong giỏ từ trước thì có thể không tính tiền hoàn link mới. Xoá đi, mở link rồi mới thêm lại.",
  },
  {
    title: "Đổi link rồi mới mua",
    body: "Dán link sản phẩm vào CashBack Web, bấm lấy link hoàn tiền rồi đặt. Mua trước, bấm sau là không được hoàn.",
  },
  {
    title: "Mở bằng Safari hoặc Chrome",
    body: "Đừng mở link ngay trong Zalo, Messenger hay Facebook. Copy link rồi mở bằng trình duyệt điện thoại.",
  },
  {
    title: "Đặt luôn, đừng ghé Live/Video",
    body: "Shopee tính đơn cho link bấm gần nhất, kể cả quảng cáo hay link bạn bè gửi.",
  },
  {
    title: "Cùng một máy, một tài khoản",
    body: "Link và đặt hàng trên cùng máy, cùng tài khoản Shopee.",
  },
] as const;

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
  const now = new Date();
  const period = resolvePeriod(range, firstValue(params.date), now);
  const yearPeriod = resolvePeriod("year", period.dateParam, now);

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
  const yearAnalytics = buildPeriodAnalytics(allOrders, yearPeriod);

  // Ba nhóm tiền hoàn: đã về ví (đơn đã duyệt/đã chi trả), chờ duyệt (đơn chờ xác nhận),
  // đang xử lý (đơn chưa giao xong, có thể còn hủy).
  const approvedTotal = yearAnalytics.series.reduce(
    (sum, point) => sum + point.approved,
    0,
  );
  const pendingTotal = yearAnalytics.series.reduce(
    (sum, point) => sum + point.pending,
    0,
  );
  const cashbackTotal = approvedTotal + pendingTotal;

  const breakdownRows: BreakdownRow[] = [
    {
      key: "wallet",
      label: "Đã về ví · rút được ngay",
      hint: "Tiền hoàn đã cộng vào số dư khả dụng",
      amount: approvedTotal,
    },
    {
      key: "pending",
      label: "Chờ duyệt · chờ sàn đối soát",
      hint: "Đơn đã ghi nhận, chưa cộng vào ví",
      amount: pendingTotal,
    },
    {
      key: "processing",
      label: "Đang xử lý · chưa giao xong",
      hint: "Đơn còn đang giao, có thể bị huỷ",
      amount: Math.max(0, cashbackTotal - approvedTotal - pendingTotal),
    },
  ];

  const monthlyPoints: MonthlyPoint[] = yearAnalytics.series.map((point) => ({
    label: point.label,
    spent: point.spent,
    cashback: point.cashback,
    approved: point.approved,
    pending: point.pending,
  }));

  return (
    <div className="space-y-5">
      <h1 className="sr-only">Lịch sử thu chi</h1>

      <WalletHero
        availableBalance={overview.availableBalance}
        pendingCashback={overview.pendingCashback}
        totalPaidOut={overview.totalPaidOut}
      />

      <section className="card space-y-4 p-4 sm:p-5">
        <div className="flex rounded-full border-[1.5px] border-line bg-cream p-1">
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
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[44px] flex-1 items-center justify-center rounded-full px-3 text-sm font-bold transition-colors ${
                  active
                    ? "border-[1.5px] border-line bg-paper text-brand shadow-[2px_2px_0_0_#4A2511]"
                    : "text-ink-soft hover:text-ink"
                }`}
              >
                {option.label}
              </Link>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 text-sm">
          <Link
            href={buildHref({ range, date: period.prevDate, tab })}
            className="inline-flex min-h-[44px] items-center rounded-full border-[1.5px] border-line/30 bg-paper px-3.5 font-bold text-ink hover:bg-cream"
          >
            ← Kỳ trước
          </Link>
          <span className="text-center text-sm font-extrabold text-ink">
            {period.label}
          </span>
          <Link
            href={buildHref({ range, date: period.nextDate, tab })}
            className="inline-flex min-h-[44px] items-center rounded-full border-[1.5px] border-line/30 bg-paper px-3.5 font-bold text-ink hover:bg-cream"
          >
            Kỳ sau →
          </Link>
        </div>

        <ReceiptCard
          periodLabel={period.label}
          rangeCaption={RANGE_CAPTIONS[range]}
          spent={analytics.receipt.spent}
          cashback={analytics.receipt.cashback}
          netSpent={analytics.receipt.netSpent}
          orderCount={analytics.receipt.orderCount}
          rejectedCount={analytics.receipt.rejectedCount}
        />
      </section>

      <section className="card space-y-3 p-4 sm:p-5">
        <div>
          <h2 className="text-base font-extrabold text-ink">
            Tiền hoàn đang ở đâu?
          </h2>
          <p className="text-xs text-ink-soft">
            Theo đơn trong năm {yearPeriod.label.replace("Năm ", "")}
          </p>
        </div>
        <StatusBreakdown rows={breakdownRows} />
      </section>

      <section className="card p-4 sm:p-5">
        <MonthlyChart
          points={monthlyPoints}
          year={yearPeriod.anchor.year}
        />
      </section>

      <section className="card space-y-3 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-ink">
              Thống kê theo kỳ · {period.label}
            </h2>
            <p className="text-xs text-ink-soft">
              {range === "day"
                ? "Theo giờ"
                : range === "month"
                  ? "Theo ngày"
                  : "Theo tháng"}
            </p>
          </div>
        </div>
        <ul className="divide-y divide-line/10 text-sm">
          {analytics.series.map((point) => (
            <li key={point.label} className="space-y-1 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-ink">{point.label}</span>
                <span className="text-xs font-bold text-[#166534]">
                  Hoàn {formatVnd(point.cashback)}
                </span>
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-ink-soft">
                <span>Chi {formatVnd(point.spent)}</span>
                <span>Chờ duyệt {formatVnd(point.pending)}</span>
                <span>Đã duyệt {formatVnd(point.approved)}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="card p-4">
          <h3 className="text-sm font-extrabold text-ink">Theo sàn</h3>
          {analytics.platforms.length === 0 ? (
            <p className="mt-3 text-sm text-ink-soft">Chưa có đơn trong kỳ.</p>
          ) : (
            <ul className="mt-2 divide-y divide-line/10 text-sm">
              {analytics.platforms.map((stat) => (
                <li
                  key={stat.platform}
                  className="flex items-center justify-between gap-2 py-2"
                >
                  <span className="font-bold text-ink">
                    {PLATFORM_LABELS[stat.platform]}
                  </span>
                  <span className="text-right text-xs text-ink-soft">
                    {stat.orderCount} đơn ·{" "}
                    <span className="font-bold text-[#166534]">
                      {formatVnd(stat.cashbackAmount)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card p-4">
          <h3 className="text-sm font-extrabold text-ink">Top 5 shop ruột</h3>
          {analytics.topShops.length === 0 ? (
            <p className="mt-3 text-sm text-ink-soft">
              Chưa có dữ liệu shop trong kỳ.
            </p>
          ) : (
            <ol className="mt-2 divide-y divide-line/10 text-sm">
              {analytics.topShops.map((shop, index) => (
                <li
                  key={shop.shopName}
                  className="flex items-center justify-between gap-2 py-2"
                >
                  <span className="min-w-0 truncate font-bold text-ink">
                    {index + 1}. {shop.shopName}
                  </span>
                  <span className="shrink-0 text-xs text-ink-soft">
                    {shop.orderCount} đơn ·{" "}
                    <span className="font-bold text-[#166534]">
                      {formatVnd(shop.cashbackAmount)}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      <section className="card space-y-4 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-ink">
            Hoàn tiền đúng cách
          </h2>
          <span className="pill border-[1.5px] border-line/25 bg-gold/70 text-ink">
            5 việc trước khi bấm Đặt
          </span>
        </div>
        <ol className="relative space-y-4">
          {TIPS.map((tip, index) => (
            <li key={tip.title} className="relative flex gap-3">
              {index < TIPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className="absolute left-[15px] top-8 h-[calc(100%+0.25rem)] border-l-2 border-dotted border-line/30"
                />
              )}
              <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-[1.5px] border-line bg-paper text-xs font-black text-brand shadow-[2px_2px_0_0_#4A2511]">
                {index + 1}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-ink">{tip.title}</p>
                <p className="text-xs leading-relaxed text-ink-soft">
                  {tip.body}
                </p>
              </div>
            </li>
          ))}
        </ol>
        <p className="rounded-2xl border-[1.5px] border-[#FCD34D] bg-[#FEF3C7] px-4 py-3 text-sm font-semibold leading-relaxed text-[#92400E]">
          Vẫn áp được mã giảm giá, freeship và Shopee Xu như thường.
        </p>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-ink">Sổ thu chi</h2>
          <div className="flex rounded-full border-[1.5px] border-line bg-paper p-1">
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
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-[44px] items-center justify-center rounded-full px-3.5 text-sm font-bold transition-colors ${
                    active
                      ? "bg-line text-cream"
                      : "text-ink-soft hover:text-ink"
                  }`}
                >
                  {WALLET_TAB_LABELS[option]}
                </Link>
              );
            })}
          </div>
        </div>

        {transactions.length === 0 ? (
          <div className="rounded-2xl border-[1.5px] border-dashed border-line/30 bg-paper p-8 text-center text-sm text-ink-soft">
            <p>
              {tab === "all"
                ? "Chưa có giao dịch nào."
                : "Chưa có giao dịch nào trong mục này."}
            </p>
            <p className="mt-1 text-xs">
              Khi đơn hàng được duyệt, tiền hoàn sẽ được cộng vào ví và hiện ở
              đây. Xem trạng thái tại{" "}
              <Link
                href="/don-hang"
                className="font-bold text-brand underline underline-offset-4"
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
                <li key={tx.id} className="card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="font-extrabold text-ink">
                        {WALLET_TRANSACTION_LABELS[tx.type]}
                      </p>
                      <p className="text-xs text-ink-soft">
                        {formatDateTime(tx.createdAt)}
                      </p>
                      <p className="break-all font-mono text-xs text-ink-soft">
                        {tx.order
                          ? `${PLATFORM_LABELS[tx.order.platform]} · Mã đơn: ${tx.order.providerOrderId}`
                          : tx.withdrawal
                            ? `Rút tiền về ${tx.withdrawal.bankCode} · ${tx.withdrawal.bankAccount}`
                            : "Không gắn với đơn hoặc lệnh rút"}
                      </p>
                    </div>

                    <p
                      className={`text-lg font-extrabold tabular-nums ${
                        isIncoming ? "text-[#166534]" : "text-ink"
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
