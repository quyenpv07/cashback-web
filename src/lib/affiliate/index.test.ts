import { describe, expect, it } from "vitest";
import {
  createAffiliateProvider,
  isMockAffiliateProvider,
  resolveAffiliateProviderName,
} from "./index";
import { MockProvider } from "./mock-provider";
import { ShopeeProvider } from "./shopee-provider";

describe("createAffiliateProvider", () => {
  it("mặc định dùng MockProvider khi chưa cấu hình", () => {
    const provider = createAffiliateProvider({});
    expect(provider).toBeInstanceOf(MockProvider);
    expect(provider.name).toBe("mock");
  });

  it("dùng ShopeeProvider khi AFFILIATE_PROVIDER=shopee và có đủ cấu hình", () => {
    const provider = createAffiliateProvider({
      AFFILIATE_PROVIDER: " Shopee ",
      SHOPEE_AFFILIATE_APP_ID: "app-1",
      SHOPEE_AFFILIATE_SECRET: "secret-1",
    });
    expect(provider).toBeInstanceOf(ShopeeProvider);
    expect(provider.name).toBe("shopee");
  });

  it.each([
    ["thiếu app id", { AFFILIATE_PROVIDER: "shopee", SHOPEE_AFFILIATE_SECRET: "secret-1" }],
    ["thiếu secret", { AFFILIATE_PROVIDER: "shopee", SHOPEE_AFFILIATE_APP_ID: "app-1" }],
    ["app id rỗng", { AFFILIATE_PROVIDER: "shopee", SHOPEE_AFFILIATE_APP_ID: " ", SHOPEE_AFFILIATE_SECRET: "secret-1" }],
  ])("báo lỗi khi chọn shopee nhưng %s", (_label, env) => {
    expect(() => createAffiliateProvider(env)).toThrow(/SHOPEE_AFFILIATE_/);
  });

  it("báo lỗi khi tên nhà cung cấp không hợp lệ", () => {
    expect(() => createAffiliateProvider({ AFFILIATE_PROVIDER: "lazada" })).toThrow(
      /AFFILIATE_PROVIDER/,
    );
  });

  it("resolveAffiliateProviderName mặc định là mock", () => {
    expect(resolveAffiliateProviderName({})).toBe("mock");
    expect(resolveAffiliateProviderName({ AFFILIATE_PROVIDER: "  " })).toBe("mock");
    expect(resolveAffiliateProviderName({ AFFILIATE_PROVIDER: " SHOPEE " })).toBe(
      "shopee",
    );
  });

  it("isMockAffiliateProvider chỉ đúng với mock", () => {
    expect(isMockAffiliateProvider({})).toBe(true);
    expect(isMockAffiliateProvider({ AFFILIATE_PROVIDER: "mock" })).toBe(true);
    expect(isMockAffiliateProvider({ AFFILIATE_PROVIDER: "shopee" })).toBe(false);
  });
});
