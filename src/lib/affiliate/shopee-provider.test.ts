import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  SHOPEE_ENDPOINT,
  ShopeeProvider,
  mapShopeeOrderStatus,
} from "./shopee-provider";

const NOW = new Date("2026-12-24T00:00:00Z");
const APP_ID = "app-1";
const SECRET = "secret-1";

type Captured = { url: string; init: RequestInit };

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function sequenceFetch(
  bodies: unknown[],
  captured: Captured[],
  statuses: number[] = [],
): typeof fetch {
  let call = 0;
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    captured.push({ url: String(input), init: init ?? {} });
    const index = Math.min(call, bodies.length - 1);
    const status = statuses[Math.min(call, statuses.length - 1)] ?? 200;
    call += 1;
    return jsonResponse(bodies[index], status);
  }) as typeof fetch;
}

function makeProvider(
  fetchImpl: typeof fetch,
  extra: Partial<ConstructorParameters<typeof ShopeeProvider>[0]> = {},
): ShopeeProvider {
  return new ShopeeProvider({
    appId: APP_ID,
    secret: SECRET,
    fetchImpl,
    now: () => NOW,
    ...extra,
  });
}

const emptyReport = {
  data: {
    conversionReport: {
      nodes: [],
      pageInfo: { hasNextPage: false },
    },
  },
};

describe("ShopeeProvider.createLink", () => {
  it("gọi generateShortLink với đúng chữ ký và trả về link rút gọn", async () => {
    const captured: Captured[] = [];
    const provider = makeProvider(
      sequenceFetch(
        [{ data: { generateShortLink: { shortLink: "https://shope.ee/abc" } } }],
        captured,
      ),
    );

    const result = await provider.createLink({
      originalUrl: "https://shopee.vn/product/1/2",
      platform: "SHOPEE",
      subId: "link-1",
    });

    expect(result).toEqual({ affiliateUrl: "https://shope.ee/abc" });
    expect(captured).toHaveLength(1);

    const { url, init } = captured[0];
    expect(url).toBe(SHOPEE_ENDPOINT);
    expect(init.method).toBe("POST");

    const body = init.body as string;
    const parsed = JSON.parse(body) as {
      query: string;
      variables: { input: { originUrl: string; subIds: string[] } };
    };
    expect(parsed.query).toContain("generateShortLink");
    expect(parsed.variables).toEqual({
      input: {
        originUrl: "https://shopee.vn/product/1/2",
        subIds: ["link-1"],
      },
    });

    const timestamp = Math.floor(NOW.getTime() / 1000);
    const signature = createHash("sha256")
      .update(APP_ID + timestamp + body + SECRET)
      .digest("hex");
    const headers = init.headers as Record<string, string>;
    expect(headers["Content-Type"]).toBe("application/json");
    expect(headers.Authorization).toBe(
      `SHA256 Credential=${APP_ID}, Timestamp=${timestamp}, Signature=${signature}`,
    );
  });

  it("báo lỗi khi API trả về GraphQL errors, không lộ secret", async () => {
    const captured: Captured[] = [];
    const provider = makeProvider(
      sequenceFetch(
        [
          {
            errors: [
              { message: "Invalid Signature", extensions: { code: 10020 } },
            ],
          },
        ],
        captured,
      ),
    );

    await expect(
      provider.createLink({
        originalUrl: "https://shopee.vn/product/1/2",
        platform: "SHOPEE",
        subId: "link-1",
      }),
    ).rejects.toThrow(/10020/);

    await expect(
      makeProvider(
        sequenceFetch(
          [
            {
              errors: [
                { message: "Invalid Signature", extensions: { code: 10020 } },
              ],
            },
          ],
          [],
        ),
      ).createLink({
        originalUrl: "https://shopee.vn/product/1/2",
        platform: "SHOPEE",
        subId: "link-1",
      }),
    ).rejects.not.toThrow(SECRET);
  });

  it("báo lỗi khi HTTP không thành công", async () => {
    const provider = makeProvider(
      sequenceFetch([{ error: "boom" }], [], [500]),
    );

    await expect(
      provider.createLink({
        originalUrl: "https://shopee.vn/product/1/2",
        platform: "SHOPEE",
        subId: "link-1",
      }),
    ).rejects.toThrow(/HTTP 500/);
  });

  it("báo lỗi khi thiếu shortLink hoặc thiếu data", async () => {
    await expect(
      makeProvider(
        sequenceFetch([{ data: { generateShortLink: {} } }], []),
      ).createLink({
        originalUrl: "https://shopee.vn/product/1/2",
        platform: "SHOPEE",
        subId: "link-1",
      }),
    ).rejects.toThrow();

    await expect(
      makeProvider(sequenceFetch([{}], [])).createLink({
        originalUrl: "https://shopee.vn/product/1/2",
        platform: "SHOPEE",
        subId: "link-1",
      }),
    ).rejects.toThrow(/dữ liệu/);
  });

  it("không gọi API với link của sàn khác", async () => {
    const captured: Captured[] = [];
    const provider = makeProvider(sequenceFetch([emptyReport], captured));

    await expect(
      provider.createLink({
        originalUrl: "https://www.lazada.vn/products/x.html",
        platform: "LAZADA",
        subId: "link-1",
      }),
    ).rejects.toThrow(/Shopee/);
    expect(captured).toHaveLength(0);
  });
});

describe("mapShopeeOrderStatus", () => {
  it.each([
    ["UNPAID", "PENDING"],
    ["PENDING", "PENDING"],
    ["COMPLETED", "APPROVED"],
    ["CANCELLED", "REJECTED"],
    ["completed", "APPROVED"],
    ["KHONG_RO", "PENDING"],
  ])("%s -> %s", (input, expected) => {
    expect(mapShopeeOrderStatus(input)).toBe(expected);
  });

  it("thiếu trạng thái thì coi là PENDING", () => {
    expect(mapShopeeOrderStatus(undefined)).toBe("PENDING");
  });
});

describe("ShopeeProvider.getOrders", () => {
  it("đồng bộ nhiều trang bằng scrollId và ánh xạ đơn đúng", async () => {
    const captured: Captured[] = [];
    const bodies = [
      {
        data: {
          conversionReport: {
            nodes: [
              {
                conversionId: 9001,
                purchaseTime: 1_766_500_000,
                clickTime: 1_766_499_000,
                utmContent: "link-1",
                totalCommission: "80000.00",
                orders: [
                  {
                    orderId: "SP-1",
                    orderStatus: "COMPLETED",
                    items: [
                      { actualAmount: "500000.00", itemTotalCommission: "40000.00" },
                      { actualAmount: "100000", itemTotalCommission: "10000" },
                    ],
                  },
                ],
              },
            ],
            pageInfo: { hasNextPage: true, scrollId: "cursor-1" },
          },
        },
      },
      {
        data: {
          conversionReport: {
            nodes: [
              {
                conversionId: 9002,
                purchaseTime: 1_766_600_000,
                utmContent: "link-2",
                totalCommission: "30000",
                orders: [
                  {
                    orderId: "SP-2",
                    orderStatus: "CANCELLED",
                    items: [
                      { actualAmount: "200000", itemTotalCommission: "30000" },
                    ],
                  },
                ],
              },
            ],
            pageInfo: { hasNextPage: false, scrollId: "cursor-2" },
          },
        },
      },
    ];
    const provider = makeProvider(sequenceFetch(bodies, captured));

    const orders = await provider.getOrders();

    expect(orders).toHaveLength(2);
    expect(orders[0]).toEqual({
      providerOrderId: "SP-1",
      subId: "link-1",
      platform: "SHOPEE",
      status: "APPROVED",
      orderAmount: 600_000,
      commissionAmount: 50_000,
      cashbackAmount: 35_000,
      orderedAt: new Date(1_766_500_000 * 1000),
    });
    expect(orders[1]).toEqual({
      providerOrderId: "SP-2",
      subId: "link-2",
      platform: "SHOPEE",
      status: "REJECTED",
      orderAmount: 200_000,
      commissionAmount: 30_000,
      cashbackAmount: 21_000,
      orderedAt: new Date(1_766_600_000 * 1000),
    });

    expect(captured).toHaveLength(2);
    const firstVars = JSON.parse(captured[0].init.body as string).variables as Record<string, unknown>;
    expect(firstVars).toMatchObject({
      purchaseTimeStart: Math.floor((NOW.getTime() - 30 * 24 * 60 * 60 * 1000) / 1000),
      purchaseTimeEnd: Math.floor(NOW.getTime() / 1000),
      limit: 500,
    });
    expect(firstVars.scrollId).toBeUndefined();

    const secondVars = JSON.parse(captured[1].init.body as string).variables as Record<string, unknown>;
    expect(secondVars.scrollId).toBe("cursor-1");
  });

  it("dùng khoảng thời gian truyền vào nếu có", async () => {
    const captured: Captured[] = [];
    const provider = makeProvider(sequenceFetch([emptyReport], captured));

    await provider.getOrders({
      since: new Date(1_000_000 * 1000),
      until: new Date(2_000_000 * 1000),
    });

    const vars = JSON.parse(captured[0].init.body as string).variables as Record<string, unknown>;
    expect(vars).toMatchObject({
      purchaseTimeStart: 1_000_000,
      purchaseTimeEnd: 2_000_000,
    });
  });

  it("một conversion nhiều đơn thì tính tiền riêng từng đơn", async () => {
    const provider = makeProvider(
      sequenceFetch(
        [
          {
            data: {
              conversionReport: {
                nodes: [
                  {
                    conversionId: 1,
                    purchaseTime: 1_766_500_000,
                    utmContent: "link-1",
                    totalCommission: "999999",
                    orders: [
                      {
                        orderId: "SP-A",
                        orderStatus: "PENDING",
                        items: [
                          { actualAmount: "100000", itemTotalCommission: "10000" },
                        ],
                      },
                      {
                        orderId: "SP-B",
                        orderStatus: "COMPLETED",
                        items: [
                          { actualAmount: "300000", itemTotalCommission: "20000" },
                        ],
                      },
                    ],
                  },
                ],
                pageInfo: { hasNextPage: false },
              },
            },
          },
        ],
        [],
      ),
    );

    const orders = await provider.getOrders();
    expect(orders.map((o) => [o.providerOrderId, o.orderAmount, o.commissionAmount, o.cashbackAmount, o.status])).toEqual([
      ["SP-A", 100_000, 10_000, 7_000, "PENDING"],
      ["SP-B", 300_000, 20_000, 14_000, "APPROVED"],
    ]);
  });

  it("đơn một mình không có items thì lấy hoa hồng của conversion", async () => {
    const provider = makeProvider(
      sequenceFetch(
        [
          {
            data: {
              conversionReport: {
                nodes: [
                  {
                    conversionId: 2,
                    purchaseTime: 1_766_500_000,
                    utmContent: "link-1",
                    totalCommission: "50000",
                    orders: [{ orderId: "SP-3", orderStatus: "COMPLETED", items: [] }],
                  },
                ],
                pageInfo: { hasNextPage: false },
              },
            },
          },
        ],
        [],
      ),
    );

    const [order] = await provider.getOrders();
    expect(order.orderAmount).toBe(0);
    expect(order.commissionAmount).toBe(50_000);
    expect(order.cashbackAmount).toBe(35_000);
  });

  it("bỏ qua conversion thiếu thời gian mua", async () => {
    const provider = makeProvider(
      sequenceFetch(
        [
          {
            data: {
              conversionReport: {
                nodes: [
                  {
                    conversionId: 3,
                    utmContent: "link-1",
                    totalCommission: "50000",
                    orders: [{ orderId: "SP-4", orderStatus: "COMPLETED", items: [] }],
                  },
                ],
                pageInfo: { hasNextPage: false },
              },
            },
          },
        ],
        [],
      ),
    );

    expect(await provider.getOrders()).toEqual([]);
  });

  it("đơn trùng providerOrderId chỉ giữ bản mới nhất", async () => {
    const makePage = (status: string, scrollId: string | undefined, hasNextPage: boolean) => ({
      data: {
        conversionReport: {
          nodes: [
            {
              conversionId: 4,
              purchaseTime: 1_766_500_000,
              utmContent: "link-1",
              totalCommission: "10000",
              orders: [{ orderId: "SP-5", orderStatus: status, items: [] }],
            },
          ],
          pageInfo: { hasNextPage, scrollId },
        },
      },
    });
    const provider = makeProvider(
      sequenceFetch(
        [makePage("PENDING", "c1", true), makePage("COMPLETED", undefined, false)],
        [],
      ),
    );

    const orders = await provider.getOrders();
    expect(orders).toHaveLength(1);
    expect(orders[0].status).toBe("APPROVED");
  });

  it("dừng khi hết trang hoặc cursor không tiến", async () => {
    const captured: Captured[] = [];
    const provider = makeProvider(
      sequenceFetch(
        [
          {
            data: {
              conversionReport: {
                nodes: [],
                pageInfo: { hasNextPage: true, scrollId: "same" },
              },
            },
          },
          {
            data: {
              conversionReport: {
                nodes: [],
                pageInfo: { hasNextPage: true, scrollId: "same" },
              },
            },
          },
        ],
        captured,
      ),
    );

    await provider.getOrders();
    expect(captured).toHaveLength(2);
  });

  it("giới hạn số trang để tránh lặp vô hạn", async () => {
    const captured: Captured[] = [];
    const page = (n: number) => ({
      data: {
        conversionReport: {
          nodes: [],
          pageInfo: { hasNextPage: true, scrollId: `cursor-${n}` },
        },
      },
    });
    const provider = makeProvider(
      sequenceFetch([page(1), page(2), page(3)], captured),
      { maxPages: 2 },
    );

    await provider.getOrders();
    expect(captured).toHaveLength(2);
  });

  it("báo lỗi khi API trả về lỗi trong lúc lấy đơn", async () => {
    const provider = makeProvider(
      sequenceFetch(
        [{ errors: [{ message: "Rate limit exceeded", extensions: { code: 10030 } }] }],
        [],
      ),
    );

    await expect(provider.getOrders()).rejects.toThrow(/10030/);
  });

  it("lấy thêm tên sản phẩm, shop, ảnh từ items khi có", async () => {
    const provider = makeProvider(
      sequenceFetch(
        [
          {
            data: {
              conversionReport: {
                nodes: [
                  {
                    conversionId: 7,
                    purchaseTime: 1_766_500_000,
                    utmContent: "link-1",
                    totalCommission: "8000",
                    orders: [
                      {
                        orderId: "SP-7",
                        orderStatus: "COMPLETED",
                        items: [
                          {
                            itemName: "Áo thun nam",
                            shopName: "Shop ABC",
                            imageUrl: "https://img.example/a.jpg",
                            actualAmount: "100000",
                            itemTotalCommission: "8000",
                          },
                        ],
                      },
                    ],
                  },
                ],
                pageInfo: { hasNextPage: false },
              },
            },
          },
        ],
        [],
      ),
    );

    const [order] = await provider.getOrders();
    expect(order.productName).toBe("Áo thun nam");
    expect(order.shopName).toBe("Shop ABC");
    expect(order.productImage).toBe("https://img.example/a.jpg");
  });

  it("items thiếu thông tin sản phẩm thì để trống/null an toàn", async () => {
    const provider = makeProvider(
      sequenceFetch(
        [
          {
            data: {
              conversionReport: {
                nodes: [
                  {
                    conversionId: 8,
                    purchaseTime: 1_766_500_000,
                    utmContent: "link-1",
                    totalCommission: "5000",
                    orders: [
                      {
                        orderId: "SP-8",
                        orderStatus: "PENDING",
                        items: [
                          { actualAmount: "100000", itemTotalCommission: "5000" },
                        ],
                      },
                    ],
                  },
                ],
                pageInfo: { hasNextPage: false },
              },
            },
          },
        ],
        [],
      ),
    );

    const [order] = await provider.getOrders();
    expect(order.productName).toBeUndefined();
    expect(order.shopName).toBeUndefined();
    expect(order.productImage).toBeUndefined();
  });
});

describe("ShopeeProvider.previewProduct", () => {
  it("gọi productOfferV2 và trả preview từ dữ liệu API", async () => {
    const captured: Captured[] = [];
    const provider = makeProvider(
      sequenceFetch(
        [
          {
            data: {
              productOfferV2: {
                nodes: [
                  {
                    productName: "Áo thun nam cotton",
                    imageUrl: "https://img.example/p.jpg",
                    shopName: "Shop Official",
                    price: "150000",
                    commissionRate: "0.08",
                  },
                ],
              },
            },
          },
        ],
        captured,
      ),
    );

    const preview = await provider.previewProduct({
      originalUrl: "https://shopee.vn/ao-thun-nam-i.123.456",
      platform: "SHOPEE",
    });

    expect(preview).toMatchObject({
      productName: "Áo thun nam cotton",
      productImage: "https://img.example/p.jpg",
      shopName: "Shop Official",
      category: "Shopee",
      price: 150_000,
      estimatedCommissionRate: 0.08,
      estimatedCashbackRate: 0.056,
      estimatedCashbackAmount: 8_000,
      platform: "SHOPEE",
      originalUrl: "https://shopee.vn/ao-thun-nam-i.123.456",
    });
    expect(captured).toHaveLength(1);
    const body = JSON.parse(captured[0].init.body as string) as {
      query: string;
      variables: Record<string, unknown>;
    };
    expect(body.query).toContain("productOfferV2");
    expect(body.variables.keyword).toBe("ao thun nam");
  });

  it("API lỗi thì trả preview cơ bản an toàn thay vì ném lỗi", async () => {
    const provider = makeProvider(
      sequenceFetch(
        [{ errors: [{ message: "rate limit", extensions: { code: 10030 } }] }],
        [],
      ),
    );

    const preview = await provider.previewProduct({
      originalUrl: "https://shopee.vn/product/1/2",
      platform: "SHOPEE",
    });

    expect(preview.productName).toBe("Sản phẩm Shopee");
    expect(preview.shopName).toBe("shopee.vn");
    expect(preview.price).toBe(0);
    expect(preview.estimatedCashbackAmount).toBe(0);
    expect(preview.platform).toBe("SHOPEE");
    expect(preview.originalUrl).toBe("https://shopee.vn/product/1/2");
  });

  it("API không trả node thì dùng preview cơ bản", async () => {
    const provider = makeProvider(
      sequenceFetch([{ data: { productOfferV2: { nodes: [] } } }], []),
    );
    const preview = await provider.previewProduct({
      originalUrl: "https://shopee.vn/product/1/2",
      platform: "SHOPEE",
    });
    expect(preview.productName).toBe("Sản phẩm Shopee");
  });

  it("không gọi API với link sàn khác", async () => {
    const captured: Captured[] = [];
    const provider = makeProvider(sequenceFetch([emptyReport], captured));
    const preview = await provider.previewProduct({
      originalUrl: "https://www.lazada.vn/products/x.html",
      platform: "LAZADA",
    });
    expect(captured).toHaveLength(0);
    expect(preview.platform).toBe("LAZADA");
    expect(preview.shopName).toBe("lazada.vn");
  });
});
