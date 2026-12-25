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

  it("previewProduct trả về thông tin ổn định theo hash của URL", async () => {
    const provider = new MockProvider();
    const input = {
      originalUrl: "https://shopee.vn/product/1/2",
      platform: "SHOPEE" as const,
    };

    const first = await provider.previewProduct(input);
    const second = await provider.previewProduct(input);

    expect(second).toEqual(first);
    expect(first.productName.length).toBeGreaterThan(0);
    expect(first.shopName.length).toBeGreaterThan(0);
    expect(first.category.length).toBeGreaterThan(0);
    expect(first.productImage).toContain("mock-affiliate.example");
    expect(first.platform).toBe("SHOPEE");
    expect(first.originalUrl).toBe(input.originalUrl);
    expect(first.price).toBeGreaterThan(0);
    expect(first.price % 1000).toBe(0);
    expect(first.estimatedCashbackRate).toBeGreaterThan(0);
    expect(first.estimatedCashbackRate).toBeLessThanOrEqual(
      first.estimatedCommissionRate,
    );
    expect(first.estimatedCashbackAmount).toBeGreaterThan(0);
    expect(first.estimatedCashbackAmount).toBeLessThan(first.price);
  });

  it("previewProduct cho URL khác nhau ra dữ liệu khác nhau nhưng vẫn hợp lệ", async () => {
    const provider = new MockProvider();
    const a = await provider.previewProduct({
      originalUrl: "https://shopee.vn/product/1/2",
      platform: "SHOPEE",
    });
    const b = await provider.previewProduct({
      originalUrl: "https://www.lazada.vn/products/x.html",
      platform: "LAZADA",
    });

    expect(a).not.toEqual(b);
    expect(b.platform).toBe("LAZADA");
    expect(b.estimatedCashbackAmount).toBeGreaterThanOrEqual(0);
  });
});
