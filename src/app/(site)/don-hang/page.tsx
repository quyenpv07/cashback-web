import type { Metadata } from "next";
import Link from "next/link";
import { OrderStatusBadge } from "@/components/OrderStatusBadge";
import { SyncOrdersButton } from "@/components/SyncOrdersButton";
import { IconBox } from "@/components/icons";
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
  const hasFilter =
    Boolean(query.q) || query.platform !== "ALL" || query.status !== "ALL";
  const current = { ...query, page };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-ink">
            Đơn hàng
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            Các đơn ghi nhận từ link hoàn tiền của bạn.
          </p>
        </div>
        {showManualSync && <SyncOrdersButton />}
      </div>

      <p className="rounded-2xl border-[1.5px] border-line/20 bg-paper px-4 py-3 text-sm text-ink-soft">
        {lastSync ? (
          <>
            Lần đồng bộ thành công gần nhất:{" "}
            <span className="font-bold text-ink">
              {formatDateTime(lastSync.finishedAt)}
            </span>{" "}
            (nhà cung cấp {lastSync.provider})
          </>
        ) : (
          "Chưa có lần đồng bộ thành công nào."
        )}
      </p>

      <form
        method="get"
        action="/don-hang"
        className="card flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-end"
      >
        <div className="w-full sm:min-w-[220px] sm:flex-1">
          <label
            htmlFor="order-q"
            className="mb-1 block text-xs font-bold text-ink-soft"
          >
            Tìm theo tên sản phẩm, shop hoặc mã đơn
          </label>
          <input
            id="order-q"
            name="q"
            type="search"
            defaultValue={query.q}
            placeholder="Ví dụ: áo thun, Shop A, 2612..."
            className="field"
          />
        </div>

        <div className="w-full sm:w-40">
          <label
            htmlFor="order-platform"
            className="mb-1 block text-xs font-bold text-ink-soft"
          >
            Sàn
          </label>
          <select
            id="order-platform"
            name="platform"
            defaultValue={query.platform}
            className="field"
          >
            {PLATFORM_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="w-full sm:w-44">
          <label
            htmlFor="order-status"
            className="mb-1 block text-xs font-bold text-ink-soft"
          >
            Trạng thái
          </label>
          <select
            id="order-status"
            name="status"
            defaultValue={query.status}
            className="field"
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-2">
          <button type="submit" className="btn-primary flex-1 !px-5 sm:flex-none">
            Lọc
          </button>
          {hasFilter && (
            <Link href="/don-hang" className="btn-secondary flex-1 !px-4 sm:flex-none">
              Xóa lọc
            </Link>
          )}
        </div>
      </form>

      <p className="text-sm text-ink-soft">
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
        <div className="rounded-2xl border-[1.5px] border-dashed border-line/30 bg-paper p-8 text-center text-sm text-ink-soft">
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border-[1.5px] border-line bg-gold/70 text-ink">
            <IconBox className="h-5 w-5" />
          </span>
          {hasFilter ? (
            <>
              <p className="font-bold text-ink">
                Không có đơn hàng nào khớp bộ lọc.
              </p>
              <p className="mt-1">
                Thử{" "}
                <Link
                  href="/don-hang"
                  className="font-bold text-brand underline underline-offset-4"
                >
                  xóa bộ lọc
                </Link>{" "}
                hoặc đổi từ khóa.
              </p>
            </>
          ) : (
            <>
              <p className="font-bold text-ink">Chưa có đơn hàng nào.</p>
              <p className="mt-1">
                Hãy{" "}
                <Link
                  href="/"
                  className="font-bold text-brand underline underline-offset-4"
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
            const productLabel =
              order.productName?.trim() || "Chưa có tên sản phẩm";
            return (
              <li key={order.id} className="card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-ink">
                        {PLATFORM_LABELS[order.platform]}
                      </span>
                      <OrderStatusBadge status={order.status} />
                    </div>
                    <p className="break-words text-sm font-bold text-ink">
                      {productLabel}
                    </p>
                    <p className="text-xs text-ink-soft">Shop: {shopLabel}</p>
                    <p className="break-all font-mono text-xs text-ink-soft">
                      Mã đơn: {order.providerOrderId}
                    </p>
                    <p className="text-xs text-ink-soft">
                      {formatDateTime(order.createdAt)}
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="text-xs text-ink-soft">Hoàn dự kiến</p>
                    <p className="text-lg font-extrabold text-brand">
                      {formatVnd(order.cashbackAmount)}
                    </p>
                  </div>
                </div>

                <dl className="dashed-divider mt-3 grid grid-cols-2 gap-3 pt-3 text-sm">
                  <div>
                    <dt className="text-xs text-ink-soft">Giá trị đơn</dt>
                    <dd className="font-bold text-ink">
                      {formatVnd(order.orderAmount)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-soft">Hoa hồng sàn trả</dt>
                    <dd className="font-bold text-ink">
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
          className="flex items-center justify-between gap-2 text-sm"
        >
          {page > 1 ? (
            <Link
              href={buildOrdersHref(current, page - 1)}
              className="btn-secondary !px-3.5 text-sm"
            >
              ← Trang trước
            </Link>
          ) : (
            <span className="btn-secondary pointer-events-none !px-3.5 text-sm opacity-40">
              ← Trang trước
            </span>
          )}

          <span className="text-ink-soft">
            Trang {page} / {pageCount}
          </span>

          {page < pageCount ? (
            <Link
              href={buildOrdersHref(current, page + 1)}
              className="btn-secondary !px-3.5 text-sm"
            >
              Trang sau →
            </Link>
          ) : (
            <span className="btn-secondary pointer-events-none !px-3.5 text-sm opacity-40">
              Trang sau →
            </span>
          )}
        </nav>
      )}
    </div>
  );
}
