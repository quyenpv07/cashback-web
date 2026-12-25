import { describe, expect, it } from "vitest";
import { extractUrls, parseProductUrl } from "./platform";

describe("extractUrls", () => {
  it("lấy URL nằm trong đoạn text copy từ app", () => {
    expect(
      extractUrls("Áo thun nam https://vn.shp.ee/abc123"),
    ).toEqual(["https://vn.shp.ee/abc123"]);
  });

  it("bỏ dấu câu dính cuối URL", () => {
    expect(extractUrls("Mua tại https://shopee.vn/product/1/2.")).toEqual([
      "https://shopee.vn/product/1/2",
    ]);
  });

  it("trả mảng rỗng khi không có URL", () => {
    expect(extractUrls("không có link nào")).toEqual([]);
  });
});

describe("parseProductUrl", () => {
  it.each([
    ["https://shopee.vn/product/1/2", "SHOPEE"],
    ["https://www.lazada.vn/products/x.html", "LAZADA"],
    ["https://vt.tiktok.com/abc", "TIKTOK_SHOP"],
    ["https://shp.ee/abc123", "SHOPEE"],
    ["https://vn.shp.ee/abc123", "SHOPEE"],
    ["https://shope.ee/xyz", "SHOPEE"],
    ["https://s.shopee.vn/abc", "SHOPEE"],
    ["https://s.lazada.vn/s.xyz", "LAZADA"],
  ])("nhận diện %s", (url, platform) => {
    expect(parseProductUrl(url)).toMatchObject({ ok: true, platform });
  });

  it("trích URL từ đoạn text có kèm tên sản phẩm", () => {
    expect(
      parseProductUrl("Áo thun nam https://vn.shp.ee/abc123"),
    ).toEqual({
      ok: true,
      url: "https://vn.shp.ee/abc123",
      platform: "SHOPEE",
    });
  });

  it("trả về đúng URL được trích, không trả cả đoạn text", () => {
    const result = parseProductUrl(
      "Giày sneaker https://s.lazada.vn/s.abc?spm=1.2 . Mua ngay!",
    );
    expect(result).toEqual({
      ok: true,
      url: "https://s.lazada.vn/s.abc?spm=1.2",
      platform: "LAZADA",
    });
  });

  it("bỏ qua URL không hỗ trợ và chọn URL hợp lệ nằm sau", () => {
    expect(
      parseProductUrl("Xem https://example.com và https://shp.ee/ok"),
    ).toEqual({ ok: true, url: "https://shp.ee/ok", platform: "SHOPEE" });
  });

  it.each([
    ["", "rỗng"],
    ["không phải link", "không phải URL"],
    ["ftp://shopee.vn/x", "giao thức lạ"],
    ["https://evil-shopee.vn/x", "tên miền giả mạo"],
    ["https://shopee.vn.evil.com/x", "tên miền giả mạo kiểu hậu tố"],
    ["https://shp.ee.evil.com/x", "tên miền rút gọn giả mạo"],
    ["https://evil-shope.ee/x", "tên miền rút gọn giả mạo"],
    ["https://notshp.ee/x", "tên miền rút gọn giả mạo"],
    ["https://example.com", "sàn không hỗ trợ"],
    ["Áo thun https://evil-shopee.vn/x", "text có link giả mạo"],
  ])("từ chối %s (%s)", (url) => {
    expect(parseProductUrl(url).ok).toBe(false);
  });

  it("báo lỗi phù hợp khi chỉ có link sàn không hỗ trợ trong text", () => {
    const result = parseProductUrl("Xem https://example.com/abc");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).toContain("Shopee");
    }
  });
});
