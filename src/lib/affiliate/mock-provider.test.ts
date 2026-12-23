import { beforeEach, describe, expect, it } from "vitest";
import { MockProvider } from "./mock-provider";

describe("MockProvider", () => {
  beforeEach(() => {
    (globalThis as { mockAffiliateState?: unknown }).mockAffiliateState = undefined;
  });

  it("tạo link gắn subId và sinh đơn giả ổn định", async () => {
    const provider = new MockProvider();
    const { affiliateUrl } = await provider.createLink({
      originalUrl: "https://shopee.vn/p/1",
      platform: "SHOPEE",
      subId: "link1",
    });
    expect(new URL(affiliateUrl).searchParams.get("sub_id")).toBe("link1");

    // Gọi lại cùng subId không tạo đơn trùng.
    await provider.createLink({
      originalUrl: "https://shopee.vn/p/1",
      platform: "SHOPEE",
      subId: "link1",
    });
    const orders = await provider.getOrders();
    expect(orders).toHaveLength(1);
    const [order] = orders;
    expect(order.providerOrderId).toBe("MOCK-link1");
    expect(order.status).toBe("PENDING");
    expect(order.cashbackAmount).toBeLessThan(order.commissionAmount);
    expect(order.commissionAmount).toBeLessThan(order.orderAmount);
  });
});
