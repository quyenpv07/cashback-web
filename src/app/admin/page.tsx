import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { AdminSyncOrdersButton } from "@/components/AdminSyncOrdersButton";
import { AdminUserActions } from "@/components/AdminUserActions";
import { OrderStatusBadge } from "@/components/OrderStatusBadge";
import { WithdrawalStatusBadge } from "@/components/WithdrawalStatusBadge";
import { findBank } from "@/lib/banks";
import { auditActionLabel } from "@/lib/audit";
import { formatDateTime, formatVnd } from "@/lib/format";
import { fraudAlertKindLabel } from "@/lib/fraud-rules";
import { checkLedger } from "@/lib/ledger-check";
import { getLastSuccessfulSyncRun } from "@/lib/order-sync";
import { getDb } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { buildVietQrUrl, withdrawalTransferContent } from "@/lib/withdrawal";
import {
  resolveFraudAlertAction,
  reviewOrderAction,
  reviewWithdrawalAction,
} from "../admin-actions";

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

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ userQ?: string | string[] }>;
}) {
  const admin = await requireAdmin();
  const db = getDb();
  const params = await searchParams;
  const rawUserQ = params.userQ;
  const userQ = (Array.isArray(rawUserQ) ? rawUserQ[0] : rawUserQ)?.trim().slice(0, 100) ?? "";

  const [withdrawals, orders, fraudAlerts, auditLogs, ledgerAnomalies, lastSync, users] =
    await Promise.all([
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
      db.fraudAlert.findMany({
        where: { status: "OPEN" },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: { user: { select: { name: true, email: true } } },
      }),
      db.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 30,
        include: { actor: { select: { name: true, email: true } } },
      }),
      checkLedger(db),
      getLastSuccessfulSyncRun(db),
      db.user.findMany({
        where: userQ
          ? {
              OR: [
                { email: { contains: userQ, mode: "insensitive" } },
                { name: { contains: userQ, mode: "insensitive" } },
              ],
            }
          : undefined,
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          email: true,
          name: true,
          status: true,
          lockedReason: true,
          emailVerifiedAt: true,
        },
      }),
    ]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Admin</h1>
          <p className="mt-1 text-stone-600">
            Duyệt yêu cầu rút tiền, đơn hàng, xem cảnh báo gian lận và tình trạng sổ cái.
          </p>
        </div>
        <AdminSyncOrdersButton />
      </div>

      <div className="rounded-lg border border-stone-200 bg-white px-4 py-3 text-sm text-stone-600">
        {lastSync ? (
          <>
            Lần đồng bộ thành công gần nhất:{" "}
            <span className="font-medium text-stone-800">
              {formatDateTime(lastSync.finishedAt)}
            </span>{" "}
            (nhà cung cấp {lastSync.provider}, thêm {lastSync.imported} đơn, cập nhật{" "}
            {lastSync.updated} đơn)
          </>
        ) : (
          "Chưa có lần đồng bộ thành công nào."
        )}
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">
          Cảnh báo gian lận chưa xử lý ({fraudAlerts.length})
        </h2>

        {fraudAlerts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-white p-6 text-center text-stone-500">
            Không có cảnh báo nào.
          </div>
        ) : (
          <ul className="space-y-3">
            {fraudAlerts.map((alert) => (
              <li
                key={alert.id}
                className="rounded-xl border border-amber-200 bg-amber-50 p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-amber-900">
                      {fraudAlertKindLabel(alert.kind)}
                    </p>
                    <p className="text-sm text-stone-700">{alert.message}</p>
                    <p className="break-all text-xs text-stone-500">
                      {alert.user.name} ({alert.user.email}) ·{" "}
                      {formatDateTime(alert.createdAt)}
                    </p>
                  </div>
                  <form action={resolveFraudAlertAction}>
                    <input type="hidden" name="id" value={alert.id} />
                    <button
                      type="submit"
                      className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-50"
                    >
                      Đánh dấu đã xử lý
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Sức khỏe sổ cái</h2>
        {ledgerAnomalies.length === 0 ? (
          <div className="rounded-xl border border-green-200 bg-green-50 p-5 text-sm text-green-800">
            Sổ cái nhất quán: mọi đơn và lệnh rút đều có dòng giao dịch tương ứng,
            không có số dư âm.
          </div>
        ) : (
          <div className="rounded-xl border border-red-200 bg-red-50 p-5">
            <p className="text-sm font-semibold text-red-800">
              Phát hiện {ledgerAnomalies.length} điểm bất thường cần kiểm tra:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-red-700">
              {ledgerAnomalies.slice(0, 20).map((anomaly, index) => (
                <li key={`${anomaly.code}-${anomaly.refId ?? index}`}>
                  <span className="font-mono text-xs">{anomaly.code}</span>{" "}
                  {anomaly.message}
                  {anomaly.refId ? (
                    <>
                      {" "}
                      <span className="font-mono text-xs">{anomaly.refId}</span>
                    </>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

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
                    {order.productName && (
                      <p className="text-sm font-medium text-stone-800">
                        {order.productName}
                      </p>
                    )}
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

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Quản lý người dùng</h2>
        <form
          method="get"
          action="/admin"
          className="flex flex-wrap items-end gap-2 rounded-xl border border-stone-200 bg-white p-4"
        >
          <div className="min-w-0 flex-1">
            <label
              htmlFor="userQ"
              className="mb-1 block text-xs font-medium text-stone-500"
            >
              Tìm theo email hoặc tên
            </label>
            <input
              id="userQ"
              name="userQ"
              type="search"
              defaultValue={userQ}
              placeholder="Ví dụ: an@example.com hoặc Nguyễn Văn A"
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
          >
            Tìm
          </button>
          {userQ && (
            <Link
              href="/admin"
              className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
            >
              Xóa tìm kiếm
            </Link>
          )}
        </form>

        {users.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-white p-6 text-center text-stone-500">
            {userQ ? "Không tìm thấy người dùng phù hợp." : "Chưa có người dùng nào."}
          </div>
        ) : (
          <ul className="space-y-3">
            {users.map((user) => (
              <AdminUserActions key={user.id} user={user} />
            ))}
          </ul>
        )}
        <p className="text-xs text-stone-500">
          Đang đăng nhập với tư cách{" "}
          <span className="font-medium text-stone-700">{admin.email}</span>.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">
          Nhật ký thao tác gần đây ({auditLogs.length})
        </h2>

        {auditLogs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-white p-6 text-center text-stone-500">
            Chưa có thao tác nào được ghi nhận.
          </div>
        ) : (
          <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white">
            {auditLogs.map((entry) => (
              <li key={entry.id} className="flex flex-wrap justify-between gap-2 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-stone-800">
                    {auditActionLabel(entry.action)}
                  </p>
                  <p className="break-all text-xs text-stone-500">
                    {entry.actor
                      ? `${entry.actor.name} (${entry.actor.email})`
                      : "Hệ thống"}
                    {entry.targetType && entry.targetId
                      ? ` · ${entry.targetType} ${entry.targetId}`
                      : ""}
                  </p>
                </div>
                <p className="text-xs text-stone-500">
                  {formatDateTime(entry.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
