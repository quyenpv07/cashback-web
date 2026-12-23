import type { Platform } from "@/generated/prisma/enums";

export const SUPPORTED_DOMAINS: Readonly<Record<string, Platform>> = {
  "shopee.vn": "SHOPEE",
  "lazada.vn": "LAZADA",
  "tiktok.com": "TIKTOK_SHOP",
};

export const PLATFORM_LABELS: Record<Platform, string> = {
  SHOPEE: "Shopee",
  LAZADA: "Lazada",
  TIKTOK_SHOP: "TikTok Shop",
};

export type ParsedProductUrl =
  | { ok: true; url: string; platform: Platform }
  | { ok: false; message: string };

// Dùng chung cho trình duyệt (báo lỗi ngay) và server (kiểm tra lại, không tin client).
export function parseProductUrl(input: string): ParsedProductUrl {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, message: "Vui lòng dán link sản phẩm." };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, message: "Link không hợp lệ." };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, message: "Link phải bắt đầu bằng http hoặc https." };
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  for (const [domain, platform] of Object.entries(SUPPORTED_DOMAINS)) {
    if (host === domain || host.endsWith(`.${domain}`)) {
      return { ok: true, url: trimmed, platform };
    }
  }

  return {
    ok: false,
    message: "Hiện chỉ hỗ trợ link Shopee, Lazada và TikTok Shop.",
  };
}
