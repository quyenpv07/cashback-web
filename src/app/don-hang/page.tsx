import type { Metadata } from "next";
import Link from "next/link";
import { OrderStatusBadge } from "@/components/OrderStatusBadge";
import { SyncOrdersButton } from "@/components/SyncOrdersButton";
import { formatDateTime, formatVnd } from "@/lib/format";
import { PLATFORM_LABELS } from "@/lib/platform";
import { getDb } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Đơn hàng",
};

// Trang đọc cookie và dữ liệu theo người dùng nên không có phần tĩnh để prerender.
export const instant = false;

export default async function OrdersPage() {
  const user = await requireUser();
  const orders = await getDb().order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { link: { select: { originalUrl: true } } },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Đơn hàng</h1>
          <p className="mt-1 text-stone-600">
            Các đơn ghi nhận từ link hoàn tiền của bạn.
          </p>
        </div>
        <SyncOrdersButton />
      </div>

      {orders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center text-stone-500">
          <p>Chưa có đơn hàng nào.</p>
          <p className="mt-1 text-sm">
            Hãy{" "}
            <Link
              href="/"
              className="text-orange-600 underline hover:text-orange-700"
            >
              tạo link hoàn tiền
            </Link>{" "}
            rồi bấm &quot;Đồng bộ đơn hàng&quot; để nhập đơn.
          </p>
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
                    <span className="font-semibold">
                      {PLATFORM_LABELS[order.platform]}
                    </span>
                    <OrderStatusBadge status={order.status} />
                  </div>
                  <p className="break-all font-mono text-xs text-stone-500">
                    Mã đơn: {order.providerOrderId}
                  </p>
                  <p className="text-xs text-stone-500">
                    {formatDateTime(order.createdAt)}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-xs text-stone-500">Hoàn dự kiến</p>
                  <p className="text-lg font-bold text-orange-600">
                    {formatVnd(order.cashbackAmount)}
                  </p>
                </div>
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-stone-100 pt-3 text-sm">
                <div>
                  <dt className="text-xs text-stone-500">Giá trị đơn</dt>
                  <dd className="font-medium">{formatVnd(order.orderAmount)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-500">Hoa hồng sàn trả</dt>
                  <dd className="font-medium">
                    {formatVnd(order.commissionAmount)}
                  </dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
