import type { Platform } from "@/generated/prisma/enums";

export const SUPPORTED_DOMAINS: Readonly<Record<string, Platform>> = {
  "shopee.vn": "SHOPEE",
  "shp.ee": "SHOPEE",
  "vn.shp.ee": "SHOPEE",
  "shope.ee": "SHOPEE",
  "s.shopee.vn": "SHOPEE",
  "lazada.vn": "LAZADA",
  "s.lazada.vn": "LAZADA",
  "tiktok.com": "TIKTOK_SHOP",
  "vt.tiktok.com": "TIKTOK_SHOP",
};

export const PLATFORM_LABELS: Record<Platform, string> = {
  SHOPEE: "Shopee",
  LAZADA: "Lazada",
  TIKTOK_SHOP: "TikTok Shop",
};

export type ParsedProductUrl =
  | { ok: true; url: string; platform: Platform }
  | { ok: false; message: string };

const URL_CANDIDATE_PATTERN = /https?:\/\/[^\s<>"']+/gi;
const TRAILING_PUNCTUATION = /[.,;:!?)\]}'"»…]+$/u;

// Trích các URL http(s) nằm trong đoạn text người dùng dán (ví dụ khi copy từ app
// có kèm tên sản phẩm). Bỏ dấu câu dính ở cuối URL.
export function extractUrls(input: string): string[] {
  const matches = input.match(URL_CANDIDATE_PATTERN) ?? [];
  return matches
    .map((match) => match.replace(TRAILING_PUNCTUATION, ""))
    .filter((candidate) => candidate.length > 0);
}

// Dùng chung cho trình duyệt (báo lỗi ngay) và server (kiểm tra lại, không tin client).
export function parseProductUrl(input: string): ParsedProductUrl {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, message: "Vui lòng dán link sản phẩm." };
  }

  const candidates = extractUrls(trimmed);
  if (candidates.length === 0) {
    // Giữ thông báo riêng khi người dùng nhập URL có giao thức khác http/https.
    try {
      const direct = new URL(trimmed);
      if (direct.protocol !== "https:" && direct.protocol !== "http:") {
        return { ok: false, message: "Link phải bắt đầu bằng http hoặc https." };
      }
    } catch {
      // Không phải URL đơn lẻ; rơi xuống thông báo chung bên dưới.
    }
    return { ok: false, message: "Link không hợp lệ." };
  }

  let sawUnsupportedHost = false;
  for (const candidate of candidates) {
    let parsed: URL;
    try {
      parsed = new URL(candidate);
    } catch {
      continue;
    }

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      continue;
    }

    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    for (const [domain, platform] of Object.entries(SUPPORTED_DOMAINS)) {
      if (host === domain || host.endsWith(`.${domain}`)) {
        return { ok: true, url: candidate, platform };
      }
    }
    sawUnsupportedHost = true;
  }

  if (sawUnsupportedHost) {
    return {
      ok: false,
      message: "Hiện chỉ hỗ trợ link Shopee, Lazada và TikTok Shop.",
    };
  }
  return { ok: false, message: "Link không hợp lệ." };
}
