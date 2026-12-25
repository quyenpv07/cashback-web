import type { Metadata } from "next";
import Link from "next/link";
import { OrderStatusBadge } from "@/components/OrderStatusBadge";
import { SyncOrdersButton } from "@/components/SyncOrdersButton";
import { isMockAffiliateProvider } from "@/lib/affiliate";
import { formatDateTime, formatVnd } from "@/lib/format";
import { markOrdersViewed } from "@/lib/order-activity";
import {
  buildOrdersHref,
  buildOrdersWhere,
  clampPage,
  ORDERS_PAGE_SIZE,
  parseOrdersQuery,
  totalPages,
  type OrdersSearchParams,
} from "@/lib/order-filters";
import { getLastSuccessfulSyncRun } from "@/lib/order-sync";
import { PLATFORM_LABELS } from "@/lib/platform";
import { getDb } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Đơn hàng",
};

// Trang đọc cookie, searchParams và dữ liệu theo người dùng nên không có phần tĩnh để prerender.
export const instant = false;

const PLATFORM_OPTIONS = [
  { value: "ALL", label: "Tất cả sàn" },
  { value: "SHOPEE", label: PLATFORM_LABELS.SHOPEE },
  { value: "TIKTOK_SHOP", label: PLATFORM_LABELS.TIKTOK_SHOP },
  { value: "LAZADA", label: PLATFORM_LABELS.LAZADA },
] as const;

const STATUS_OPTIONS = [
  { value: "ALL", label: "Tất cả trạng thái" },
  { value: "PENDING", label: "Chờ xác nhận" },
  { value: "APPROVED", label: "Đã duyệt" },
  { value: "REJECTED", label: "Bị từ chối" },
  { value: "PAID", label: "Đã chi trả" },
] as const;

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<OrdersSearchParams>;
}) {
  const user = await requireUser();
  const query = parseOrdersQuery(await searchParams);
  const db = getDb();

  const where = buildOrdersWhere(user.id, query);
  const [total, firstPageOrders, lastSync] = await Promise.all([
    db.order.count({ where }),
    db.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * ORDERS_PAGE_SIZE,
      take: ORDERS_PAGE_SIZE,
      include: { link: { select: { originalUrl: true } } },
    }),
    getLastSuccessfulSyncRun(db),
  ]);

  const pageCount = totalPages(total);
  const page = clampPage(query.page, total);

  // Người dùng mở trang với trang ngoài phạm vi (ví dụ vừa xóa bộ lọc) thì lấy lại trang cuối.
  const orders =
    page === query.page
      ? firstPageOrders
      : await db.order.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * ORDERS_PAGE_SIZE,
          take: ORDERS_PAGE_SIZE,
          include: { link: { select: { originalUrl: true } } },
        });

  // Ghi nhận thời điểm người dùng mở trang để trang chủ đếm "Đơn mới từ lần xem trước".
  await markOrdersViewed(db, user.id);

  const showManualSync = isMockAffiliateProvider();
  const hasFilter = Boolean(query.q) || query.platform !== "ALL" || query.status !== "ALL";
  const current = { ...query, page };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Đơn hàng</h1>
          <p className="mt-1 text-stone-600">
            Các đơn ghi nhận từ link hoàn tiền của bạn.
          </p>
        </div>
        {showManualSync && <SyncOrdersButton />}
      </div>

      <div className="rounded-lg border border-stone-200 bg-white px-4 py-3 text-sm text-stone-600">
        {lastSync ? (
          <>
            Lần đồng bộ thành công gần nhất:{" "}
            <span className="font-medium text-stone-800">
              {formatDateTime(lastSync.finishedAt)}
            </span>{" "}
            (nhà cung cấp {lastSync.provider})
          </>
        ) : (
          "Chưa có lần đồng bộ thành công nào."
        )}
      </div>

      <form
        method="get"
        action="/don-hang"
        className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-white p-4 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label htmlFor="order-q" className="mb-1 block text-xs font-medium text-stone-500">
            Tìm kiếm theo tên sản phẩm, tên shop hoặc mã đơn
          </label>
          <input
            id="order-q"
            name="q"
            type="search"
            defaultValue={query.q}
            placeholder="Ví dụ: áo thun, Shop A, 2612..."
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
          />
        </div>

        <div>
          <label htmlFor="order-platform" className="mb-1 block text-xs font-medium text-stone-500">
            Sàn
          </label>
          <select
            id="order-platform"
            name="platform"
            defaultValue={query.platform}
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200 sm:w-40"
          >
            {PLATFORM_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="order-status" className="mb-1 block text-xs font-medium text-stone-500">
            Trạng thái
          </label>
          <select
            id="order-status"
            name="status"
            defaultValue={query.status}
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200 sm:w-44"
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-2">
          <button
            type="submit"
            className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
          >
            Lọc
          </button>
          {hasFilter && (
            <Link
              href="/don-hang"
              className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
            >
              Xóa lọc
            </Link>
          )}
        </div>
      </form>

      <p className="text-sm text-stone-500">
        {total === 0
          ? hasFilter
            ? "Không tìm thấy đơn hàng phù hợp."
            : ""
          : `Hiển thị ${(page - 1) * ORDERS_PAGE_SIZE + 1}–${Math.min(
              page * ORDERS_PAGE_SIZE,
              total,
            )} / ${total} đơn · Trang ${page}/${pageCount}`}
      </p>

      {orders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center text-stone-500">
          {hasFilter ? (
            <>
              <p>Không có đơn hàng nào khớp bộ lọc.</p>
              <p className="mt-1 text-sm">
                Thử{" "}
                <Link
                  href="/don-hang"
                  className="text-orange-600 underline hover:text-orange-700"
                >
                  xóa bộ lọc
                </Link>{" "}
                hoặc đổi từ khóa.
              </p>
            </>
          ) : (
            <>
              <p>Chưa có đơn hàng nào.</p>
              <p className="mt-1 text-sm">
                Hãy{" "}
                <Link
                  href="/"
                  className="text-orange-600 underline hover:text-orange-700"
                >
                  tạo link hoàn tiền
                </Link>{" "}
                rồi chờ hệ thống đồng bộ đơn hàng.
              </p>
            </>
          )}
        </div>
      ) : (
        <ul className="space-y-3">
          {orders.map((order) => {
            const shopLabel = order.shopName?.trim() || order.providerOrderId;
            const productLabel = order.productName?.trim() || "Chưa có tên sản phẩm";
            return (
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
                    <p className="font-medium text-stone-800">{productLabel}</p>
                    <p className="text-xs text-stone-500">Shop: {shopLabel}</p>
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
            );
          })}
        </ul>
      )}

      {total > 0 && (
        <nav
          aria-label="Phân trang đơn hàng"
          className="flex items-center justify-between gap-3 text-sm"
        >
          {page > 1 ? (
            <Link
              href={buildOrdersHref(current, page - 1)}
              className="rounded-lg border border-stone-300 bg-white px-4 py-2 font-medium text-stone-700 hover:bg-stone-50"
            >
              ← Trang trước
            </Link>
          ) : (
            <span className="rounded-lg border border-stone-200 px-4 py-2 text-stone-400">
              ← Trang trước
            </span>
          )}

          <span className="text-stone-500">
            Trang {page} / {pageCount}
          </span>

          {page < pageCount ? (
            <Link
              href={buildOrdersHref(current, page + 1)}
              className="rounded-lg border border-stone-300 bg-white px-4 py-2 font-medium text-stone-700 hover:bg-stone-50"
            >
              Trang sau →
            </Link>
          ) : (
            <span className="rounded-lg border border-stone-200 px-4 py-2 text-stone-400">
              Trang sau →
            </span>
          )}
        </nav>
      )}
    </div>
  );
}
