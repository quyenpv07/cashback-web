import { describe, expect, it } from "vitest";
import {
  buildOrdersHref,
  buildOrdersWhere,
  clampPage,
  ORDERS_PAGE_SIZE,
  parseOrdersQuery,
  totalPages,
} from "./order-filters";

describe("parseOrdersQuery", () => {
  it("mặc định không lọc, trang 1", () => {
    expect(parseOrdersQuery({})).toEqual({
      q: "",
      platform: "ALL",
      status: "ALL",
      page: 1,
    });
  });

  it("đọc q, platform, status, page hợp lệ", () => {
    expect(
      parseOrdersQuery({
        q: "  áo thun ",
        platform: "shopee",
        status: "approved",
        page: "3",
      }),
    ).toEqual({
      q: "áo thun",
      platform: "SHOPEE",
      status: "APPROVED",
      page: 3,
    });
  });

  it("giá trị lạ quay về mặc định; page âm / không số về 1", () => {
    expect(
      parseOrdersQuery({ platform: "AMAZON", status: "DONE", page: "-2" }),
    ).toEqual({ q: "", platform: "ALL", status: "ALL", page: 1 });
    expect(parseOrdersQuery({ page: "abc" }).page).toBe(1);
  });

  it("lấy giá trị đầu tiên khi tham số lặp", () => {
    expect(parseOrdersQuery({ platform: ["LAZADA", "SHOPEE"] }).platform).toBe(
      "LAZADA",
    );
  });
});

describe("buildOrdersWhere", () => {
  it("chỉ lọc theo userId khi không có bộ lọc", () => {
    expect(
      buildOrdersWhere("u1", { q: "", platform: "ALL", status: "ALL" }),
    ).toEqual({ userId: "u1" });
  });

  it("thêm platform, status và tìm kiếm không phân biệt hoa thường", () => {
    expect(
      buildOrdersWhere("u1", {
        q: "Shop A",
        platform: "TIKTOK_SHOP",
        status: "PAID",
      }),
    ).toEqual({
      userId: "u1",
      platform: "TIKTOK_SHOP",
      status: "PAID",
      OR: [
        { productName: { contains: "Shop A", mode: "insensitive" } },
        { shopName: { contains: "Shop A", mode: "insensitive" } },
        { providerOrderId: { contains: "Shop A", mode: "insensitive" } },
      ],
    });
  });
});

describe("phân trang", () => {
  it("tính tổng số trang, tối thiểu 1", () => {
    expect(totalPages(0)).toBe(1);
    expect(totalPages(20)).toBe(1);
    expect(totalPages(21)).toBe(2);
    expect(totalPages(ORDERS_PAGE_SIZE * 3 + 1)).toBe(4);
  });

  it("kẹp số trang vào [1, tổng số trang]", () => {
    expect(clampPage(0, 50)).toBe(1);
    expect(clampPage(2, 50)).toBe(2);
    expect(clampPage(9, 50)).toBe(3);
  });

  it("giữ nguyên bộ lọc khi đổi trang", () => {
    const query = {
      q: "áo",
      platform: "SHOPEE" as const,
      status: "PENDING" as const,
      page: 1,
    };
    expect(buildOrdersHref(query, 2)).toBe(
      "/don-hang?q=%C3%A1o&platform=SHOPEE&status=PENDING&page=2",
    );
    expect(buildOrdersHref(query, 1)).toBe(
      "/don-hang?q=%C3%A1o&platform=SHOPEE&status=PENDING",
    );
    expect(
      buildOrdersHref(
        { q: "", platform: "ALL", status: "ALL", page: 1 },
        1,
      ),
    ).toBe("/don-hang");
  });
});
