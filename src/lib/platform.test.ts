import { describe, expect, it } from "vitest";
import { parseProductUrl } from "./platform";

describe("parseProductUrl", () => {
  it.each([
    ["https://shopee.vn/product/1/2", "SHOPEE"],
    ["https://www.lazada.vn/products/x.html", "LAZADA"],
    ["https://vt.tiktok.com/abc", "TIKTOK_SHOP"],
  ])("nhận diện %s", (url, platform) => {
    expect(parseProductUrl(url)).toMatchObject({ ok: true, platform });
  });

  it.each([
    ["", "rỗng"],
    ["không phải link", "không phải URL"],
    ["ftp://shopee.vn/x", "giao thức lạ"],
    ["https://evil-shopee.vn/x", "tên miền giả mạo"],
    ["https://shopee.vn.evil.com/x", "tên miền giả mạo kiểu hậu tố"],
    ["https://example.com", "sàn không hỗ trợ"],
  ])("từ chối %s (%s)", (url) => {
    expect(parseProductUrl(url).ok).toBe(false);
  });
});
