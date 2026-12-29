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
} from "@/app/admin-actions";

export const metadata: Metadata = {
  title: "Quản trị",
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
      ? "border-[#166534] bg-[#16A34A] text-white shadow-[0_3px_0_0_#166534] hover:bg-[#15803D]"
      : "border-[#FCA5A5] bg-paper text-[#B91C1C] hover:bg-[#FEF2F2]";
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="to" value={to} />
      <button
        type="submit"
        className={`inline-flex min-h-[44px] items-center justify-center rounded-full border-[1.5px] px-4 py-2 text-sm font-bold transition-colors disabled:opacity-60 ${style}`}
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
  const userQ =
    (Array.isArray(rawUserQ) ? rawUserQ[0] : rawUserQ)?.trim().slice(0, 100) ??
    "";

  const [
    withdrawals,
    orders,
    fraudAlerts,
    auditLogs,
    ledgerAnomalies,
    lastSync,
    users,
  ] = await Promise.all([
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
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-ink">
            Quản trị
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            Duyệt yêu cầu rút tiền, đơn hàng, xem cảnh báo gian lận và tình
            trạng sổ cái.
          </p>
        </div>
        <AdminSyncOrdersButton />
      </div>

      <div className="rounded-2xl border-[1.5px] border-line/20 bg-paper px-4 py-3 text-sm text-ink-soft">
        {lastSync ? (
          <>
            Lần đồng bộ thành công gần nhất:{" "}
            <span className="font-bold text-ink">
              {formatDateTime(lastSync.finishedAt)}
            </span>{" "}
            (nhà cung cấp {lastSync.provider}, thêm {lastSync.imported} đơn, cập
            nhật {lastSync.updated} đơn)
          </>
        ) : (
          "Chưa có lần đồng bộ thành công nào."
        )}
      </div>

      <section className="space-y-3">
        <h2 className="text-base font-extrabold text-ink">
          Cảnh báo gian lận chưa xử lý ({fraudAlerts.length})
        </h2>

        {fraudAlerts.length === 0 ? (
          <div className="rounded-2xl border-[1.5px] border-dashed border-line/30 bg-paper p-6 text-center text-sm text-ink-soft">
            Không có cảnh báo nào.
          </div>
        ) : (
          <ul className="space-y-3">
            {fraudAlerts.map((alert) => (
              <li
                key={alert.id}
                className="rounded-2xl border-[1.5px] border-[#FCD34D] bg-[#FEF3C7] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-extrabold text-[#92400E]">
                      {fraudAlertKindLabel(alert.kind)}
                    </p>
                    <p className="text-sm text-ink">{alert.message}</p>
                    <p className="break-all text-xs text-ink-soft">
                      {alert.user.name} ({alert.user.email}) ·{" "}
                      {formatDateTime(alert.createdAt)}
                    </p>
                  </div>
                  <form action={resolveFraudAlertAction}>
                    <input type="hidden" name="id" value={alert.id} />
                    <button
                      type="submit"
                      className="btn-secondary !min-h-[44px] !px-4 text-sm"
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
        <h2 className="text-base font-extrabold text-ink">Sức khỏe sổ cái</h2>
        {ledgerAnomalies.length === 0 ? (
          <div className="rounded-2xl border-[1.5px] border-[#86EFAC] bg-[#DCFCE7] p-4 text-sm font-semibold text-[#166534]">
            Sổ cái nhất quán: mọi đơn và lệnh rút đều có dòng giao dịch tương
            ứng, không có số dư âm.
          </div>
        ) : (
          <div className="rounded-2xl border-[1.5px] border-[#FCA5A5] bg-[#FEE2E2] p-4">
            <p className="text-sm font-extrabold text-[#991B1B]">
              Phát hiện {ledgerAnomalies.length} điểm bất thường cần kiểm tra:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[#991B1B]">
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
        <h2 className="text-base font-extrabold text-ink">
          Yêu cầu rút tiền chờ duyệt ({withdrawals.length})
        </h2>

        {withdrawals.length === 0 ? (
          <div className="rounded-2xl border-[1.5px] border-dashed border-line/30 bg-paper p-8 text-center text-sm text-ink-soft">
            Không có yêu cầu rút tiền nào đang chờ.
          </div>
        ) : (
          <ul className="space-y-3">
            {withdrawals.map((withdrawal) => {
              const bank = findBank(withdrawal.bankCode);
              const content = withdrawalTransferContent(withdrawal.id);
              return (
                <li key={withdrawal.id} className="card p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-ink">
                          {withdrawal.user.name}
                        </span>
                        <WithdrawalStatusBadge status={withdrawal.status} />
                      </div>
                      <p className="break-all text-xs text-ink-soft">
                        {withdrawal.user.email} · gửi lúc{" "}
                        {formatDateTime(withdrawal.createdAt)}
                      </p>
                      <p className="break-all text-sm text-ink-soft">
                        {bank?.shortName ?? withdrawal.bankCode} ·{" "}
                        <span className="font-mono">
                          {withdrawal.bankAccount}
                        </span>{" "}
                        · {withdrawal.accountName}
                      </p>
                      <p className="text-xs text-ink-soft">
                        Nội dung CK:{" "}
                        <span className="font-mono">{content}</span>
                      </p>
                    </div>
                    <p className="text-lg font-extrabold text-ink">
                      {formatVnd(withdrawal.amount)}
                    </p>
                  </div>

                  <div className="dashed-divider mt-4 flex flex-col gap-4 pt-4 sm:flex-row sm:items-center sm:justify-between">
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
                      className="h-auto w-[180px] max-w-full rounded-xl border-[1.5px] border-line/25 bg-white"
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
        <h2 className="text-base font-extrabold text-ink">
          Đơn hàng chờ xử lý ({orders.length})
        </h2>

        {orders.length === 0 ? (
          <div className="rounded-2xl border-[1.5px] border-dashed border-line/30 bg-paper p-8 text-center text-sm text-ink-soft">
            Không có đơn hàng nào đang chờ.
          </div>
        ) : (
          <ul className="space-y-3">
            {orders.map((order) => (
              <li key={order.id} className="card p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-ink">
                        {order.providerOrderId}
                      </span>
                      <OrderStatusBadge status={order.status} />
                    </div>
                    <p className="break-all text-xs text-ink-soft">
                      {order.user.name} ({order.user.email}) ·{" "}
                      {formatDateTime(order.createdAt)}
                    </p>
                    {order.productName && (
                      <p className="text-sm font-bold text-ink">
                        {order.productName}
                      </p>
                    )}
                    <p className="text-sm text-ink-soft">
                      Giá trị đơn {formatVnd(order.orderAmount)} · hoa hồng{" "}
                      {formatVnd(order.commissionAmount)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-ink-soft">Tiền hoàn</p>
                    <p className="text-lg font-extrabold text-ink">
                      {formatVnd(order.cashbackAmount)}
                    </p>
                  </div>
                </div>

                <div className="dashed-divider mt-4 flex flex-wrap gap-2 pt-4">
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
        <h2 className="text-base font-extrabold text-ink">
          Quản lý người dùng
        </h2>
        <form
          method="get"
          action="/admin"
          className="card flex flex-wrap items-end gap-2 p-4"
        >
          <div className="min-w-0 flex-1">
            <label
              htmlFor="userQ"
              className="mb-1 block text-xs font-bold text-ink-soft"
            >
              Tìm theo email hoặc tên
            </label>
            <input
              id="userQ"
              name="userQ"
              type="search"
              defaultValue={userQ}
              placeholder="Ví dụ: an@example.com hoặc Nguyễn Văn A"
              className="field"
            />
          </div>
          <button type="submit" className="btn-primary !px-5 text-sm">
            Tìm
          </button>
          {userQ && (
            <Link href="/admin" className="btn-secondary !px-4 text-sm">
              Xóa tìm kiếm
            </Link>
          )}
        </form>

        {users.length === 0 ? (
          <div className="rounded-2xl border-[1.5px] border-dashed border-line/30 bg-paper p-6 text-center text-sm text-ink-soft">
            {userQ
              ? "Không tìm thấy người dùng phù hợp."
              : "Chưa có người dùng nào."}
          </div>
        ) : (
          <ul className="space-y-3">
            {users.map((user) => (
              <AdminUserActions key={user.id} user={user} />
            ))}
          </ul>
        )}
        <p className="text-xs text-ink-soft">
          Đang đăng nhập với tư cách{" "}
          <span className="font-bold text-ink">{admin.email}</span>.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-extrabold text-ink">
          Nhật ký thao tác gần đây ({auditLogs.length})
        </h2>

        {auditLogs.length === 0 ? (
          <div className="rounded-2xl border-[1.5px] border-dashed border-line/30 bg-paper p-6 text-center text-sm text-ink-soft">
            Chưa có thao tác nào được ghi nhận.
          </div>
        ) : (
          <ul className="card divide-y divide-line/10">
            {auditLogs.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap justify-between gap-2 px-4 py-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-bold text-ink">
                    {auditActionLabel(entry.action)}
                  </p>
                  <p className="break-all text-xs text-ink-soft">
                    {entry.actor
                      ? `${entry.actor.name} (${entry.actor.email})`
                      : "Hệ thống"}
                    {entry.targetType && entry.targetId
                      ? ` · ${entry.targetType} ${entry.targetId}`
                      : ""}
                  </p>
                </div>
                <p className="text-xs text-ink-soft">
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
