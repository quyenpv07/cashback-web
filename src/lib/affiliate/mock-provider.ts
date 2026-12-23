import "server-only";
import { createHash } from "node:crypto";
import type {
  AffiliateLink,
  AffiliateOrder,
  AffiliateProvider,
  CreateLinkInput,
} from "./types";

// Nhà cung cấp giả để phát triển khi chưa có API thật.
// createLink trả về một link giả và tạo sẵn một đơn hàng giả cho link đó,
// để getOrders có dữ liệu cho luồng đồng bộ đơn hàng.
//
// Dữ liệu nằm trong bộ nhớ tiến trình và được giữ trên globalThis để không mất
// khi Next.js nạp lại module lúc phát triển. Khởi động lại server là mất.

const MOCK_DOMAIN = "mock-affiliate.example";
const COMMISSION_RATE = 0.08; // sàn trả 8% giá trị đơn
const CASHBACK_RATE = 0.7; // người dùng nhận 70% hoa hồng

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

function toThousand(amount: number): number {
  return Math.floor(amount / 1000) * 1000;
}

// Băm subId để đơn giả có số tiền ổn định giữa các lần gọi.
function orderAmountFor(subId: string): number {
  const digest = createHash("sha256").update(subId).digest();
  const value = digest.readUInt32BE(0); // 0 .. 4.294.967.295
  // 150.000 đ đến 999.000 đ, làm tròn nghìn.
  return 150_000 + Math.floor((value % 850) * 1000);
}

export class MockProvider implements AffiliateProvider {
  readonly name = "mock";

  async createLink(input: CreateLinkInput): Promise<AffiliateLink> {
    const state = getState();
    state.links.set(input.subId, input);

    const orderAmount = orderAmountFor(input.subId);
    const commissionAmount = toThousand(orderAmount * COMMISSION_RATE);
    const cashbackAmount = toThousand(commissionAmount * CASHBACK_RATE);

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
}
