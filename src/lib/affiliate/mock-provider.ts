import "server-only";
import { createHash } from "node:crypto";
import {
  CASHBACK_RATE,
  cashbackFromCommission,
  roundDownToThousand,
} from "./cashback";
import type {
  AffiliateLink,
  AffiliateOrder,
  AffiliateProvider,
  CreateLinkInput,
  PreviewProductInput,
  ProductPreview,
} from "./types";

// Nhà cung cấp giả để phát triển khi chưa có API thật.
// createLink trả về một link giả và tạo sẵn một đơn hàng giả cho link đó,
// để getOrders có dữ liệu cho luồng đồng bộ đơn hàng.
//
// Dữ liệu nằm trong bộ nhớ tiến trình và được giữ trên globalThis để không mất
// khi Next.js nạp lại module lúc phát triển. Khởi động lại server là mất.

const MOCK_DOMAIN = "mock-affiliate.example";
const COMMISSION_RATE = 0.08; // sàn trả 8% giá trị đơn

const MOCK_PRODUCT_NAMES = [
  "Áo thun nam cotton basic",
  "Tai nghe Bluetooth chống ồn",
  "Giày sneaker nữ",
  "Bình giữ nhiệt inox 500ml",
  "Đồng hồ thông minh",
  "Balo laptop chống nước",
  "Son môi lì lâu trôi",
  "Sạc dự phòng 10000mAh",
];

const MOCK_SHOPS = [
  "Shop Official Mall",
  "Shopee Mall Store",
  "Cửa hàng Uy Tín",
  "Nhà phân phối Chính Hãng",
];

const MOCK_CATEGORIES = [
  "Thời trang nam",
  "Điện tử",
  "Thời trang nữ",
  "Gia dụng",
  "Phụ kiện",
  "Làm đẹp",
];

type MockState = {
  links: Map<string, CreateLinkInput>;
  orders: Map<string, AffiliateOrder>;
};

const globalForMock = globalThis as unknown as {
  mockAffiliateState?: MockState;
};

function getState(): MockState {
  if (!globalForMock.mockAffiliateState) {
    globalForMock.mockAffiliateState = {
      links: new Map(),
      orders: new Map(),
    };
  }
  return globalForMock.mockAffiliateState;
}

// Băm subId để đơn giả có số tiền ổn định giữa các lần gọi.
function orderAmountFor(subId: string): number {
  const digest = createHash("sha256").update(subId).digest();
  const value = digest.readUInt32BE(0); // 0 .. 4.294.967.295
  // 150.000 đ đến 999.000 đ, làm tròn nghìn.
  return 150_000 + Math.floor((value % 850) * 1000);
}

function previewFor(input: PreviewProductInput): ProductPreview {
  const digest = createHash("sha256").update(input.originalUrl).digest();
  const nameIndex = digest[0] % MOCK_PRODUCT_NAMES.length;
  const shopIndex = digest[1] % MOCK_SHOPS.length;
  const categoryIndex = digest[2] % MOCK_CATEGORIES.length;
  const value = digest.readUInt32BE(4);
  const price = 50_000 + Math.floor((value % 950) * 1000);

  const commissionAmount = roundDownToThousand(price * COMMISSION_RATE);
  const estimatedCashbackRate =
    Math.round(COMMISSION_RATE * CASHBACK_RATE * 10000) / 10000;

  return {
    productName: MOCK_PRODUCT_NAMES[nameIndex],
    productImage: `https://${MOCK_DOMAIN}/images/${digest.toString("hex").slice(0, 12)}.jpg`,
    shopName: MOCK_SHOPS[shopIndex],
    category: MOCK_CATEGORIES[categoryIndex],
    price,
    estimatedCommissionRate: COMMISSION_RATE,
    estimatedCashbackRate,
    estimatedCashbackAmount: cashbackFromCommission(commissionAmount),
    platform: input.platform,
    originalUrl: input.originalUrl,
  };
}

export class MockProvider implements AffiliateProvider {
  readonly name = "mock";

  async createLink(input: CreateLinkInput): Promise<AffiliateLink> {
    const state = getState();
    state.links.set(input.subId, input);

    const orderAmount = orderAmountFor(input.subId);
    const commissionAmount = roundDownToThousand(orderAmount * COMMISSION_RATE);
    const cashbackAmount = cashbackFromCommission(commissionAmount);

    const providerOrderId = `MOCK-${input.subId}`;
    if (!state.orders.has(providerOrderId)) {
      state.orders.set(providerOrderId, {
        providerOrderId,
        subId: input.subId,
        platform: input.platform,
        status: "PENDING",
        orderAmount,
        commissionAmount,
        cashbackAmount,
        orderedAt: new Date(),
      });
    }

    const params = new URLSearchParams({
      sub_id: input.subId,
      url: input.originalUrl,
    });
    const affiliateUrl = `https://${MOCK_DOMAIN}/track/${input.platform.toLowerCase()}?${params.toString()}`;

    return { affiliateUrl };
  }

  async getOrders(): Promise<AffiliateOrder[]> {
    return Array.from(getState().orders.values());
  }

  async previewProduct(input: PreviewProductInput): Promise<ProductPreview> {
    return previewFor(input);
  }
}
