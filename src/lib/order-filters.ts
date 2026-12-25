import type { Prisma } from "@/generated/prisma/client";
import type { OrderStatus, Platform } from "@/generated/prisma/enums";

// Bộ lọc và phân trang cho trang /don-hang. Hàm thuần để kiểm thử.

export const ORDERS_PAGE_SIZE = 20;

export type OrdersQuery = {
  q: string;
  platform: Platform | "ALL";
  status: OrderStatus | "ALL";
  page: number;
};

export type OrdersSearchParams = {
  q?: string | string[];
  platform?: string | string[];
  status?: string | string[];
  page?: string | string[];
};

const PLATFORMS: readonly Platform[] = ["SHOPEE", "TIKTOK_SHOP", "LAZADA"];
const STATUSES: readonly OrderStatus[] = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "PAID",
];

function firstValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export function parseOrdersQuery(params: OrdersSearchParams): OrdersQuery {
  const q = firstValue(params.q).trim().slice(0, 100);

  const platformRaw = firstValue(params.platform).trim().toUpperCase();
  const platform = (PLATFORMS as readonly string[]).includes(platformRaw)
    ? (platformRaw as Platform)
    : "ALL";

  const statusRaw = firstValue(params.status).trim().toUpperCase();
  const status = (STATUSES as readonly string[]).includes(statusRaw)
    ? (statusRaw as OrderStatus)
    : "ALL";

  const pageRaw = Number.parseInt(firstValue(params.page), 10);
  const page =
    Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.min(pageRaw, 10_000) : 1;

  return { q, platform, status, page };
}

export function buildOrdersWhere(
  userId: string,
  query: Pick<OrdersQuery, "q" | "platform" | "status">,
): Prisma.OrderWhereInput {
  const where: Prisma.OrderWhereInput = { userId };

  if (query.platform !== "ALL") {
    where.platform = query.platform;
  }
  if (query.status !== "ALL") {
    where.status = query.status;
  }
  if (query.q) {
    where.OR = [
      { productName: { contains: query.q, mode: "insensitive" } },
      { shopName: { contains: query.q, mode: "insensitive" } },
      { providerOrderId: { contains: query.q, mode: "insensitive" } },
    ];
  }

  return where;
}

export function totalPages(total: number, pageSize = ORDERS_PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

export function clampPage(page: number, total: number, pageSize = ORDERS_PAGE_SIZE): number {
  return Math.min(Math.max(1, page), totalPages(total, pageSize));
}

// Tạo URL giữ nguyên bộ lọc hiện tại, chỉ đổi số trang.
export function buildOrdersHref(
  query: OrdersQuery,
  page: number,
): string {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.platform !== "ALL") params.set("platform", query.platform);
  if (query.status !== "ALL") params.set("status", query.status);
  if (page > 1) params.set("page", String(page));
  const search = params.toString();
  return search ? `/don-hang?${search}` : "/don-hang";
}
