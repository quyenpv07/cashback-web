import "server-only";
import { createHash } from "node:crypto";
import type { OrderStatus } from "@/generated/prisma/enums";
import { CASHBACK_RATE, cashbackFromCommission } from "./cashback";
import type {
  AffiliateLink,
  AffiliateOrder,
  AffiliateProvider,
  CreateLinkInput,
  GetOrdersInput,
  PreviewProductInput,
  ProductPreview,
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
const DEFAULT_COMMISSION_RATE = 0.08;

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
          itemId
          itemName
          shopName
          imageUrl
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

const PRODUCT_OFFER_QUERY = `
query ProductOfferV2($keyword: String, $limit: Int) {
  productOfferV2(keyword: $keyword, limit: $limit) {
    nodes {
      productName
      imageUrl
      shopName
      price
      commissionRate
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
  itemId?: string | number | null;
  itemName?: string | null;
  shopName?: string | null;
  imageUrl?: string | null;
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

type ProductOfferNode = {
  productName?: string | null;
  imageUrl?: string | null;
  shopName?: string | null;
  price?: string | number | null;
  commissionRate?: string | number | null;
};

type ProductOfferData = {
  productOfferV2?: {
    nodes?: ProductOfferNode[] | null;
  } | null;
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

// Tỷ lệ hoa hồng có thể là "0.08", "8" hoặc "8%". Chuẩn hoá về phân số (0..1).
function parseRate(value: string | number | null | undefined): number | null {
  let parsed: number;
  if (typeof value === "number") {
    parsed = value;
  } else if (typeof value === "string") {
    const cleaned = value.replace(/[%\s,]/g, "");
    if (!cleaned) return null;
    parsed = Number(cleaned);
  } else {
    return null;
  }
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  if (parsed > 1) return parsed / 100;
  return parsed;
}

function cleanText(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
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
    let productName: string | null = null;
    let productImage: string | null = null;
    let shopName: string | null = null;
    for (const item of items) {
      if (!item) continue;
      orderAmount += parseMoney(item.actualAmount);
      commissionAmount += parseMoney(item.itemTotalCommission);
      if (!productName) productName = cleanText(item.itemName);
      if (!productImage) productImage = cleanText(item.imageUrl);
      if (!shopName) shopName = cleanText(item.shopName);
    }

    // Conversion chỉ có một đơn và không tách được hoa hồng theo item thì dùng tổng hoa hồng.
    if (commissionAmount === 0 && reportOrders.length === 1) {
      commissionAmount = parseMoney(node.totalCommission);
    }

    const mappedOrder: AffiliateOrder = {
      providerOrderId,
      subId,
      platform: "SHOPEE",
      status: mapShopeeOrderStatus(order.orderStatus),
      orderAmount,
      commissionAmount,
      cashbackAmount: cashbackFromCommission(commissionAmount),
      orderedAt,
    };
    // Chỉ gắn thông tin sản phẩm khi API thật sự trả về, giữ nguyên dạng cũ nếu thiếu.
    if (productName !== null) mappedOrder.productName = productName;
    if (productImage !== null) mappedOrder.productImage = productImage;
    if (shopName !== null) mappedOrder.shopName = shopName;

    mapped.push(mappedOrder);
  });

  return mapped;
}

function fallbackPreview(input: PreviewProductInput): ProductPreview {
  let hostname = "shopee.vn";
  try {
    hostname = new URL(input.originalUrl).hostname.replace(/^www\./, "");
  } catch {
    // Giữ hostname mặc định nếu URL không phân tích được.
  }
  return {
    productName: "Sản phẩm Shopee",
    productImage: null,
    shopName: hostname,
    category: "Shopee",
    price: 0,
    estimatedCommissionRate: DEFAULT_COMMISSION_RATE,
    estimatedCashbackRate:
      Math.round(DEFAULT_COMMISSION_RATE * CASHBACK_RATE * 10000) / 10000,
    estimatedCashbackAmount: 0,
    platform: input.platform,
    originalUrl: input.originalUrl,
  };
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

  async previewProduct(input: PreviewProductInput): Promise<ProductPreview> {
    if (input.platform !== "SHOPEE") {
      return fallbackPreview(input);
    }

    try {
      const keyword = productKeywordFromUrl(input.originalUrl);
      const data = await this.request<ProductOfferData>(PRODUCT_OFFER_QUERY, {
        keyword,
        limit: 1,
      });
      const node = data.productOfferV2?.nodes?.[0];
      if (!node) return fallbackPreview(input);

      const productName = cleanText(node.productName);
      const shopName = cleanText(node.shopName);
      const imageUrl = cleanText(node.imageUrl);
      const price = parseMoney(node.price);
      const commissionRate = parseRate(node.commissionRate) ?? DEFAULT_COMMISSION_RATE;
      const commissionAmount = Math.floor(price * commissionRate);

      return {
        productName: productName ?? "Sản phẩm Shopee",
        productImage: imageUrl,
        shopName: shopName ?? "Shopee",
        category: "Shopee",
        price,
        estimatedCommissionRate: commissionRate,
        estimatedCashbackRate: Math.round(commissionRate * CASHBACK_RATE * 10000) / 10000,
        estimatedCashbackAmount: cashbackFromCommission(commissionAmount),
        platform: input.platform,
        originalUrl: input.originalUrl,
      };
    } catch {
      return fallbackPreview(input);
    }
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

function productKeywordFromUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const segments = parsed.pathname.split("/").filter(Boolean);
    // URL dạng /<ten-san-pham>-i.<shop>.<item> hoặc /product/<shop>/<item>
    const candidate = segments.find((segment) => segment.includes("-i."));
    if (candidate) {
      return candidate.split("-i.")[0].replace(/-/g, " ").trim();
    }
    return segments[0] ?? "san pham";
  } catch {
    return "san pham";
  }
}
