import "server-only";
import { MockProvider } from "./mock-provider";
import { SHOPEE_ENDPOINT, ShopeeProvider } from "./shopee-provider";
import type { AffiliateProvider } from "./types";

// Một điểm duy nhất chọn nhà cung cấp affiliate theo biến môi trường AFFILIATE_PROVIDER:
// - "mock" (mặc định): dùng khi phát triển, không gọi mạng.
// - "shopee": gọi Shopee Affiliate Open API, cần SHOPEE_AFFILIATE_APP_ID và SHOPEE_AFFILIATE_SECRET.

type AffiliateEnv = Record<string, string | undefined>;

export function resolveAffiliateProviderName(
  env: AffiliateEnv = process.env,
): string {
  const name = (env.AFFILIATE_PROVIDER ?? "mock").trim().toLowerCase();
  return name === "" ? "mock" : name;
}

export function isMockAffiliateProvider(
  env: AffiliateEnv = process.env,
): boolean {
  return resolveAffiliateProviderName(env) === "mock";
}

export function createAffiliateProvider(
  env: AffiliateEnv = process.env,
): AffiliateProvider {
  const name = resolveAffiliateProviderName(env);

  switch (name) {
    case "mock":
      return new MockProvider();

    case "shopee": {
      const appId = env.SHOPEE_AFFILIATE_APP_ID?.trim();
      const secret = env.SHOPEE_AFFILIATE_SECRET?.trim();
      if (!appId || !secret) {
        throw new Error(
          "Thiếu SHOPEE_AFFILIATE_APP_ID hoặc SHOPEE_AFFILIATE_SECRET để dùng nhà cung cấp shopee.",
        );
      }
      const endpoint = env.SHOPEE_AFFILIATE_ENDPOINT?.trim() || SHOPEE_ENDPOINT;
      return new ShopeeProvider({ appId, secret, endpoint });
    }

    default:
      throw new Error(`AFFILIATE_PROVIDER không hợp lệ: ${name}`);
  }
}

let instance: AffiliateProvider | undefined;

export function getAffiliateProvider(): AffiliateProvider {
  if (!instance) {
    instance = createAffiliateProvider();
  }
  return instance;
}
