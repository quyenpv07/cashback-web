import "server-only";
import { createHash } from "node:crypto";
import type { OrderStatus } from "@/generated/prisma/enums";
import { cashbackFromCommission } from "./cashback";
import type {
  AffiliateLink,
  AffiliateOrder,
  AffiliateProvider,
  CreateLinkInput,
  GetOrdersInput,
} from "./types";

// Adapter cho Shopee Affiliate Open API (GraphQL).
// Tài liệu: https://affiliate.shopee.vn/open_api/list
//
// Chữ ký: Authorization: SHA256 Credential=<appId>, Timestamp=<giây>, Signature=<hex>
// với Signature = SHA256(appId + timestamp + body + secret).
// Đơn lấy từ conversionReport; subId (id của Link) nằm trong utmContent.

export const SHOPEE_ENDPOINT = "https://open-api.affiliate.shopee.vn/graphql";

const PAGE_LIMIT = 500;
const DEFAULT_LOOKBACK_DAYS = 30;
const MAX_PAGES = 20;
const REQUEST_TIMEOUT_MS = 10_000;

const GENERATE_SHORT_LINK_MUTATION = `
mutation GenerateShortLink($input: GenerateShortLinkInput!) {
  generateShortLink(input: $input) {
    shortLink
  }
}
`;

const CONVERSION_REPORT_QUERY = `
query ConversionReport(
  $purchaseTimeStart: Int!
  $purchaseTimeEnd: Int!
  $limit: Int!
  $scrollId: String
) {
  conversionReport(
    purchaseTimeStart: $purchaseTimeStart
    purchaseTimeEnd: $purchaseTimeEnd
    limit: $limit
    scrollId: $scrollId
  ) {
    nodes {
      conversionId
      purchaseTime
      clickTime
      utmContent
      totalCommission
      orders {
        orderId
        orderStatus
        items {
          actualAmount
          itemTotalCommission
        }
      }
    }
    pageInfo {
      hasNextPage
      scrollId
    }
  }
}
`;

type ShopeeGraphQLError = {
  message?: string;
  extensions?: { code?: number | string };
};

type GraphQLResponse<T> = {
  data?: T;
  errors?: ShopeeGraphQLError[];
};

type ShortLinkData = {
  generateShortLink?: { shortLink?: string | null } | null;
};

type ConversionReportItem = {
  actualAmount?: string | number | null;
  itemTotalCommission?: string | number | null;
};

type ConversionReportOrder = {
  orderId?: string | null;
  orderStatus?: string | null;
  items?: ConversionReportItem[] | null;
};

type ConversionReportNode = {
  conversionId?: string | number | null;
  purchaseTime?: number | null;
  clickTime?: number | null;
  utmContent?: string | null;
  totalCommission?: string | number | null;
  orders?: ConversionReportOrder[] | null;
};

type ConversionReportConnection = {
  nodes?: ConversionReportNode[] | null;
  pageInfo?: {
    hasNextPage?: boolean | null;
    scrollId?: string | null;
  } | null;
};

type ConversionReportData = {
  conversionReport?: ConversionReportConnection | null;
};

export type ShopeeProviderOptions = {
  appId: string;
  secret: string;
  endpoint?: string;
  fetchImpl?: typeof fetch;
  now?: () => Date;
  maxPages?: number;
};

// Trạng thái đơn của Shopee -> trạng thái trong hệ thống.
// COMPLETED nghĩa là sàn đã xác nhận hoa hồng, nên đơn sang APPROVED để cộng tiền hoàn.
const SHOPEE_ORDER_STATUS: Record<string, OrderStatus> = {
  UNPAID: "PENDING",
  PENDING: "PENDING",
  COMPLETED: "APPROVED",
  CANCELLED: "REJECTED",
};

export function mapShopeeOrderStatus(
  status: string | null | undefined,
): OrderStatus {
  if (!status) return "PENDING";
  return SHOPEE_ORDER_STATUS[status.trim().toUpperCase()] ?? "PENDING";
}

// Shopee trả tiền dạng chuỗi, ví dụ "500000.00". Không hợp lệ thì coi là 0.
function parseMoney(value: string | number | null | undefined): number {
  if (typeof value === "number") {
    return Number.isFinite(value) && value > 0 ? Math.round(value) : 0;
  }
  if (typeof value !== "string") return 0;
  const normalized = value.replace(/,/g, "").trim();
  if (!normalized) return 0;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 0;
}

function orderTimeSeconds(node: ConversionReportNode): number | null {
  for (const candidate of [node.purchaseTime, node.clickTime]) {
    if (typeof candidate === "number" && Number.isFinite(candidate) && candidate > 0) {
      return candidate;
    }
  }
  return null;
}

function mapConversion(node: ConversionReportNode): AffiliateOrder[] {
  const timeSeconds = orderTimeSeconds(node);
  if (timeSeconds === null) return [];

  const reportOrders = Array.isArray(node.orders) ? node.orders : [];
  if (reportOrders.length === 0) return [];

  const subId = typeof node.utmContent === "string" ? node.utmContent.trim() : "";
  const orderedAt = new Date(timeSeconds * 1000);
  const conversionId =
    node.conversionId !== undefined && node.conversionId !== null
      ? String(node.conversionId)
      : "";

  const mapped: AffiliateOrder[] = [];
  reportOrders.forEach((order, index) => {
    if (!order) return;

    const rawOrderId = typeof order.orderId === "string" ? order.orderId.trim() : "";
    const fallbackOrderId =
      reportOrders.length === 1
        ? conversionId
        : conversionId
          ? `${conversionId}-${index + 1}`
          : "";
    const providerOrderId = rawOrderId || fallbackOrderId;
    if (!providerOrderId) return;

    const items = Array.isArray(order.items) ? order.items : [];
    let orderAmount = 0;
    let commissionAmount = 0;
    for (const item of items) {
      if (!item) continue;
      orderAmount += parseMoney(item.actualAmount);
      commissionAmount += parseMoney(item.itemTotalCommission);
    }

    // Conversion chỉ có một đơn và không tách được hoa hồng theo item thì dùng tổng hoa hồng.
    if (commissionAmount === 0 && reportOrders.length === 1) {
      commissionAmount = parseMoney(node.totalCommission);
    }

    mapped.push({
      providerOrderId,
      subId,
      platform: "SHOPEE",
      status: mapShopeeOrderStatus(order.orderStatus),
      orderAmount,
      commissionAmount,
      cashbackAmount: cashbackFromCommission(commissionAmount),
      orderedAt,
    });
  });

  return mapped;
}

export class ShopeeProvider implements AffiliateProvider {
  readonly name = "shopee";

  private readonly appId: string;
  private readonly secret: string;
  private readonly endpoint: string;
  private readonly fetchImpl: typeof fetch;
  private readonly now: () => Date;
  private readonly maxPages: number;

  constructor(options: ShopeeProviderOptions) {
    this.appId = options.appId;
    this.secret = options.secret;
    this.endpoint = options.endpoint ?? SHOPEE_ENDPOINT;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.now = options.now ?? (() => new Date());
    this.maxPages = options.maxPages ?? MAX_PAGES;
  }

  async createLink(input: CreateLinkInput): Promise<AffiliateLink> {
    if (input.platform !== "SHOPEE") {
      throw new Error("ShopeeProvider chỉ tạo link cho sàn Shopee.");
    }

    const data = await this.request<ShortLinkData>(
      GENERATE_SHORT_LINK_MUTATION,
      { input: { originUrl: input.originalUrl, subIds: [input.subId] } },
    );
    const shortLink = data.generateShortLink?.shortLink;
    if (typeof shortLink !== "string" || !shortLink.trim()) {
      throw new Error("Shopee Affiliate API không trả về link rút gọn.");
    }
    return { affiliateUrl: shortLink };
  }

  async getOrders(input: GetOrdersInput = {}): Promise<AffiliateOrder[]> {
    const until = input.until ?? this.now();
    const since =
      input.since ??
      new Date(until.getTime() - DEFAULT_LOOKBACK_DAYS * 24 * 60 * 60 * 1000);

    const baseVariables = {
      purchaseTimeStart: Math.floor(since.getTime() / 1000),
      purchaseTimeEnd: Math.floor(until.getTime() / 1000),
      limit: PAGE_LIMIT,
    };

    // Gộp theo providerOrderId; nếu cùng một đơn xuất hiện ở nhiều trang thì lấy bản mới nhất.
    const byProviderOrderId = new Map<string, AffiliateOrder>();
    let scrollId: string | undefined;

    for (let page = 0; page < this.maxPages; page += 1) {
      const variables: Record<string, unknown> = { ...baseVariables };
      if (scrollId) variables.scrollId = scrollId;

      const data = await this.request<ConversionReportData>(
        CONVERSION_REPORT_QUERY,
        variables,
      );
      const report = data.conversionReport;
      if (!report) break;

      for (const node of report.nodes ?? []) {
        if (!node) continue;
        for (const order of mapConversion(node)) {
          byProviderOrderId.set(order.providerOrderId, order);
        }
      }

      const nextScrollId = report.pageInfo?.scrollId ?? undefined;
      if (
        !report.pageInfo?.hasNextPage ||
        !nextScrollId ||
        nextScrollId === scrollId
      ) {
        break;
      }
      scrollId = nextScrollId;
    }

    return Array.from(byProviderOrderId.values());
  }

  private async request<T>(
    query: string,
    variables?: Record<string, unknown>,
  ): Promise<T> {
    const body = JSON.stringify(variables ? { query, variables } : { query });
    const timestamp = Math.floor(this.now().getTime() / 1000);
    const signature = createHash("sha256")
      .update(this.appId + timestamp + body + this.secret)
      .digest("hex");

    const response = await this.fetchImpl(this.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `SHA256 Credential=${this.appId}, Timestamp=${timestamp}, Signature=${signature}`,
      },
      body,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`Shopee Affiliate API trả về HTTP ${response.status}.`);
    }

    const payload = (await response.json()) as GraphQLResponse<T>;
    if (payload.errors && payload.errors.length > 0) {
      const first = payload.errors[0];
      const code =
        first?.extensions?.code !== undefined
          ? ` (mã ${first.extensions.code})`
          : "";
      throw new Error(
        `Shopee Affiliate API báo lỗi${code}: ${first?.message ?? "không rõ nguyên nhân"}.`,
      );
    }
    if (!payload.data) {
      throw new Error("Shopee Affiliate API không trả về dữ liệu.");
    }
    return payload.data;
  }
}
