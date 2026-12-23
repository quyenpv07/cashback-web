import type { Metadata } from "next";
import Link from "next/link";
import { formatDateTime, formatVnd } from "@/lib/format";
import { PLATFORM_LABELS } from "@/lib/platform";
import { getDb } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { getWalletSummary } from "@/lib/wallet";
import {
  formatSignedVnd,
  WALLET_TRANSACTION_LABELS,
} from "@/lib/wallet-labels";

export const metadata: Metadata = {
  title: "Lịch sử thu chi",
};

// Trang đọc cookie và dữ liệu theo người dùng nên không có phần tĩnh để prerender.
export const instant = false;

export default async function TransactionsPage() {
  const user = await requireUser();
  const db = getDb();
  const [summary, transactions] = await Promise.all([
    getWalletSummary(user.id, db),
    db.walletTransaction.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        order: { select: { providerOrderId: true, platform: true } },
        withdrawal: { select: { bankCode: true, bankAccount: true } },
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Lịch sử thu chi</h1>
        <p className="mt-1 text-stone-600">
          Mọi lần tiền vào và tiền ra của ví.
        </p>
      </div>

      <dl className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <dt className="text-sm text-stone-500">Số dư hiện tại</dt>
          <dd className="mt-1 text-xl font-bold">{formatVnd(summary.balance)}</dd>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <dt className="text-sm text-stone-500">Tổng tiền vào</dt>
          <dd className="mt-1 text-xl font-bold text-green-700">
            {formatSignedVnd(summary.totalIn)}
          </dd>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <dt className="text-sm text-stone-500">Tổng tiền ra</dt>
          <dd className="mt-1 text-xl font-bold text-stone-700">
            {summary.totalOut === 0 ? formatVnd(0) : formatSignedVnd(summary.totalOut)}
          </dd>
        </div>
      </dl>

      {transactions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center text-stone-500">
          <p>Chưa có giao dịch nào.</p>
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
    </div>
  );
}
