import type { Metadata } from "next";
import Image from "next/image";
import { OrderStatusBadge } from "@/components/OrderStatusBadge";
import { WithdrawalStatusBadge } from "@/components/WithdrawalStatusBadge";
import { findBank } from "@/lib/banks";
import { formatDateTime, formatVnd } from "@/lib/format";
import { getDb } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { buildVietQrUrl, withdrawalTransferContent } from "@/lib/withdrawal";
import { reviewOrderAction, reviewWithdrawalAction } from "../admin-actions";

export const metadata: Metadata = {
  title: "Admin",
};

// Trang đọc cookie và dữ liệu theo người dùng nên không có phần tĩnh để prerender.
export const instant = false;

function ActionButton({
  action,
  id,
  to,
  label,
  tone,
}: {
  action: (formData: FormData) => Promise<void>;
  id: string;
  to: string;
  label: string;
  tone: "primary" | "danger";
}) {
  const style =
    tone === "primary"
      ? "bg-green-600 text-white hover:bg-green-700"
      : "border border-red-300 text-red-700 hover:bg-red-50";
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="to" value={to} />
      <button
        type="submit"
        className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${style}`}
      >
        {label}
      </button>
    </form>
  );
}

export default async function AdminPage() {
  await requireAdmin();
  const db = getDb();

  const [withdrawals, orders] = await Promise.all([
    db.withdrawal.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      include: { user: { select: { name: true, email: true } } },
    }),
    db.order.findMany({
      where: { status: { in: ["PENDING", "APPROVED"] } },
      orderBy: { createdAt: "asc" },
      include: { user: { select: { name: true, email: true } } },
    }),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Admin</h1>
        <p className="mt-1 text-stone-600">
          Duyệt yêu cầu rút tiền và đơn hàng đang chờ xử lý.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">
          Yêu cầu rút tiền chờ duyệt ({withdrawals.length})
        </h2>

        {withdrawals.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center text-stone-500">
            Không có yêu cầu rút tiền nào đang chờ.
          </div>
        ) : (
          <ul className="space-y-3">
            {withdrawals.map((withdrawal) => {
              const bank = findBank(withdrawal.bankCode);
              const content = withdrawalTransferContent(withdrawal.id);
              return (
                <li
                  key={withdrawal.id}
                  className="rounded-xl border border-stone-200 bg-white p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">
                          {withdrawal.user.name}
                        </span>
                        <WithdrawalStatusBadge status={withdrawal.status} />
                      </div>
                      <p className="break-all text-xs text-stone-500">
                        {withdrawal.user.email} · gửi lúc{" "}
                        {formatDateTime(withdrawal.createdAt)}
                      </p>
                      <p className="break-all text-sm text-stone-600">
                        {bank?.shortName ?? withdrawal.bankCode} ·{" "}
                        <span className="font-mono">
                          {withdrawal.bankAccount}
                        </span>{" "}
                        · {withdrawal.accountName}
                      </p>
                      <p className="text-xs text-stone-500">
                        Nội dung CK:{" "}
                        <span className="font-mono">{content}</span>
                      </p>
                    </div>
                    <p className="text-lg font-bold">
                      {formatVnd(withdrawal.amount)}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-col gap-4 border-t border-stone-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <Image
                      src={buildVietQrUrl({
                        bankCode: withdrawal.bankCode,
                        bankAccount: withdrawal.bankAccount,
                        accountName: withdrawal.accountName,
                        amount: withdrawal.amount,
                        content,
                      })}
                      alt={`Mã VietQR ${formatVnd(withdrawal.amount)}`}
                      width={260}
                      height={300}
                      className="h-auto w-[180px] rounded-lg border border-stone-200"
                    />
                    <div className="flex flex-wrap gap-2">
                      <ActionButton
                        action={reviewWithdrawalAction}
                        id={withdrawal.id}
                        to="PAID"
                        label="Đã chuyển khoản"
                        tone="primary"
                      />
                      <ActionButton
                        action={reviewWithdrawalAction}
                        id={withdrawal.id}
                        to="REJECTED"
                        label="Từ chối (hoàn tiền)"
                        tone="danger"
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">
          Đơn hàng chờ xử lý ({orders.length})
        </h2>

        {orders.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center text-stone-500">
            Không có đơn hàng nào đang chờ.
          </div>
        ) : (
          <ul className="space-y-3">
            {orders.map((order) => (
              <li
                key={order.id}
                className="rounded-xl border border-stone-200 bg-white p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold">
                        {order.providerOrderId}
                      </span>
                      <OrderStatusBadge status={order.status} />
                    </div>
                    <p className="break-all text-xs text-stone-500">
                      {order.user.name} ({order.user.email}) ·{" "}
                      {formatDateTime(order.createdAt)}
                    </p>
                    <p className="text-sm text-stone-600">
                      Giá trị đơn {formatVnd(order.orderAmount)} · hoa hồng{" "}
                      {formatVnd(order.commissionAmount)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-stone-500">Tiền hoàn</p>
                    <p className="text-lg font-bold">
                      {formatVnd(order.cashbackAmount)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-stone-100 pt-4">
                  {order.status === "PENDING" && (
                    <ActionButton
                      action={reviewOrderAction}
                      id={order.id}
                      to="APPROVED"
                      label="Duyệt (cộng tiền hoàn)"
                      tone="primary"
                    />
                  )}
                  {order.status === "APPROVED" && (
                    <ActionButton
                      action={reviewOrderAction}
                      id={order.id}
                      to="PAID"
                      label="Đánh dấu đã chi trả"
                      tone="primary"
                    />
                  )}
                  <ActionButton
                    action={reviewOrderAction}
                    id={order.id}
                    to="REJECTED"
                    label="Từ chối"
                    tone="danger"
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
