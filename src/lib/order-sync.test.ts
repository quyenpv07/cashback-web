import type { PrismaClient } from "@/generated/prisma/client";
import type { OrderStatus, Platform } from "@/generated/prisma/enums";
import { describe, expect, it } from "vitest";
import type {
  AffiliateOrder,
  AffiliateProvider,
  ProductPreview,
} from "./affiliate/types";
import { syncSystemOrders } from "./order-sync";

const NOW = new Date("2026-12-25T10:00:00Z");

type FakeLink = {
  id: string;
  userId: string;
  platform: Platform;
  productName: string | null;
  productImage: string | null;
  shopName: string | null;
  category: string | null;
  estimatedCashbackRate: number | null;
  estimatedCashbackAmount: number | null;
};

type FakeOrder = {
  id: string;
  providerOrderId: string;
  userId: string;
  linkId: string | null;
  platform: Platform;
  status: OrderStatus;
  orderAmount: number;
  commissionAmount: number;
  cashbackAmount: number;
  productName: string | null;
  productImage: string | null;
  shopName: string | null;
  category: string | null;
  estimatedCashbackRate: number | null;
  estimatedCashbackAmount: number | null;
  createdAt: Date;
  updatedAt: Date;
};

type FakeFraudAlert = {
  id: string;
  userId: string;
  kind: string;
  message: string;
  metadata: unknown;
  status: "OPEN" | "RESOLVED";
};

type FakeWalletTx = {
  id: string;
  userId: string;
  type: string;
  amount: number;
  orderId: string | null;
  withdrawalId: string | null;
};

type FakeSyncRun = {
  id: string;
  provider: string;
  triggeredBy: string;
  status: "SUCCESS" | "FAILED";
  imported: number;
  updated: number;
  skipped: number;
  flagged: number;
  error: string | null;
  startedAt: Date;
  finishedAt: Date;
};

type FakeAuditLog = {
  id: string;
  actorId: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  metadata: unknown;
};

type FakeNotification = {
  userId: string;
  type: string;
  title: string;
  body: string;
  href: string | null;
};

function makeLink(overrides: Partial<FakeLink> & Pick<FakeLink, "id" | "userId">): FakeLink {
  return {
    platform: "SHOPEE",
    productName: null,
    productImage: null,
    shopName: null,
    category: null,
    estimatedCashbackRate: null,
    estimatedCashbackAmount: null,
    ...overrides,
  };
}

function createFakeDb(options: { links?: FakeLink[]; orders?: FakeOrder[] } = {}) {
  const links = options.links ?? [];
  const orders = new Map<string, FakeOrder>();
  for (const order of options.orders ?? []) orders.set(order.id, order);
  const walletTransactions: FakeWalletTx[] = [];
  const fraudAlerts: FakeFraudAlert[] = [];
  const syncRuns: FakeSyncRun[] = [];
  const auditLogs: FakeAuditLog[] = [];
  const notifications: FakeNotification[] = [];
  let sequence = 0;
  const nextId = (prefix: string) => `${prefix}-${++sequence}`;

  const tx = {
    fraudAlert: {
      findFirst: async ({ where }: { where: { userId: string; kind: string; message: string; status: string } }) =>
        fraudAlerts.find(
          (alert) =>
            alert.userId === where.userId &&
            alert.kind === where.kind &&
            alert.message === where.message &&
            alert.status === where.status,
        ) ?? null,
      create: async ({ data }: { data: Omit<FakeFraudAlert, "id" | "status"> }) => {
        const alert: FakeFraudAlert = { id: nextId("alert"), status: "OPEN", ...data };
        fraudAlerts.push(alert);
        return alert;
      },
    },
    order: {
      findMany: async ({ where }: { where: { providerOrderId: { in: string[] } } }) =>
        Array.from(orders.values()).filter((order) =>
          where.providerOrderId.in.includes(order.providerOrderId),
        ),
      create: async ({ data }: { data: Partial<FakeOrder> & { providerOrderId: string; userId: string; platform: Platform } }) => {
        const order: FakeOrder = {
          id: nextId("order"),
          linkId: null,
          status: "PENDING",
          orderAmount: 0,
          commissionAmount: 0,
          cashbackAmount: 0,
          productName: null,
          productImage: null,
          shopName: null,
          category: null,
          estimatedCashbackRate: null,
          estimatedCashbackAmount: null,
          createdAt: NOW,
          updatedAt: NOW,
          ...data,
        };
        orders.set(order.id, order);
        return { id: order.id, userId: order.userId, status: order.status, cashbackAmount: order.cashbackAmount };
      },
      update: async ({ where, data }: { where: { id: string }; data: Partial<FakeOrder> }) => {
        const current = orders.get(where.id);
        if (!current) throw new Error(`order ${where.id} not found`);
        const updated = { ...current, ...data, updatedAt: NOW };
        orders.set(where.id, updated);
        return updated;
      },
    },
    walletTransaction: {
      findUnique: async ({ where }: { where: { orderId_type: { orderId: string; type: string } } }) =>
        walletTransactions.find(
          (row) =>
            row.orderId === where.orderId_type.orderId &&
            row.type === where.orderId_type.type,
        ) ?? null,
      createMany: async ({ data }: { data: { userId: string; type: string; amount: number; orderId?: string | null; withdrawalId?: string | null }; skipDuplicates?: boolean }) => {
        const exists = walletTransactions.some(
          (row) =>
            row.orderId === (data.orderId ?? null) &&
            row.type === data.type &&
            (data.orderId !== undefined || row.withdrawalId === (data.withdrawalId ?? null)),
        );
        if (exists) return { count: 0 };
        walletTransactions.push({
          id: nextId("tx"),
          userId: data.userId,
          type: data.type,
          amount: data.amount,
          orderId: data.orderId ?? null,
          withdrawalId: data.withdrawalId ?? null,
        });
        return { count: 1 };
      },
    },
    notification: {
      create: async ({ data }: { data: FakeNotification }) => {
        notifications.push(data);
        return data;
      },
    },
  };

  const db = {
    link: {
      findMany: async ({ where }: { where: { id: { in: string[] } } }) =>
        links.filter((link) => where.id.in.includes(link.id)),
    },
    $transaction: async <T>(fn: (transaction: typeof tx) => Promise<T>): Promise<T> => fn(tx),
    syncRun: {
      create: async ({ data }: { data: Omit<FakeSyncRun, "id"> }) => {
        const run: FakeSyncRun = { id: nextId("run"), ...data };
        syncRuns.push(run);
        return { id: run.id };
      },
    },
    auditLog: {
      create: async ({ data }: { data: Omit<FakeAuditLog, "id"> }) => {
        const log: FakeAuditLog = { id: nextId("audit"), ...data };
        auditLogs.push(log);
        return log;
      },
    },
  };

  return {
    db: db as unknown as PrismaClient,
    orders,
    walletTransactions,
    fraudAlerts,
    syncRuns,
    auditLogs,
    notifications,
  };
}

function makeProvider(orders: AffiliateOrder[] | (() => Promise<AffiliateOrder[]>)): AffiliateProvider {
  return {
    name: "mock",
    async createLink() {
      return { affiliateUrl: "https://mock/aff" };
    },
    async getOrders() {
      return typeof orders === "function" ? orders() : orders;
    },
    async previewProduct(): Promise<ProductPreview> {
      throw new Error("not used");
    },
  };
}

function makeOrder(overrides: Partial<AffiliateOrder> = {}): AffiliateOrder {
  return {
    providerOrderId: "ORD-1",
    subId: "link-1",
    platform: "SHOPEE",
    status: "PENDING",
    orderAmount: 200_000,
    commissionAmount: 20_000,
    cashbackAmount: 14_000,
    orderedAt: new Date("2026-12-24T00:00:00Z"),
    ...overrides,
  };
}

function makeExistingOrder(overrides: Partial<FakeOrder> = {}): FakeOrder {
  return {
    id: "order-existing",
    providerOrderId: "ORD-1",
    userId: "user-1",
    linkId: "link-1",
    platform: "SHOPEE",
    status: "PENDING",
    orderAmount: 200_000,
    commissionAmount: 20_000,
    cashbackAmount: 14_000,
    productName: null,
    productImage: null,
    shopName: null,
    category: null,
    estimatedCashbackRate: null,
    estimatedCashbackAmount: null,
    createdAt: new Date("2026-12-24T00:00:00Z"),
    updatedAt: new Date("2026-12-24T00:00:00Z"),
    ...overrides,
  };
}

describe("syncSystemOrders", () => {
  it("nhập đơn cho link của nhiều người dùng trong một lần gọi provider", async () => {
    const fake = createFakeDb({
      links: [
        makeLink({
          id: "link-1",
          userId: "user-1",
          productName: "Áo thun",
          shopName: "Shop A",
          category: "Thời trang",
          estimatedCashbackRate: 0.056,
          estimatedCashbackAmount: 11_000,
        }),
        makeLink({ id: "link-2", userId: "user-2" }),
      ],
    });
    const provider = makeProvider([
      makeOrder({ providerOrderId: "ORD-1", subId: "link-1" }),
      makeOrder({ providerOrderId: "ORD-2", subId: "link-2" }),
    ]);

    const result = await syncSystemOrders({
      triggeredBy: "CRON",
      provider,
      db: fake.db,
      now: () => NOW,
    });

    expect(result).toMatchObject({
      ok: true,
      provider: "mock",
      imported: 2,
      updated: 0,
      skipped: 0,
      flagged: 0,
      total: 2,
    });
    const created = Array.from(fake.orders.values());
    expect(created).toHaveLength(2);
    expect(created.find((o) => o.providerOrderId === "ORD-1")).toMatchObject({
      userId: "user-1",
      productName: "Áo thun",
      shopName: "Shop A",
      category: "Thời trang",
      estimatedCashbackRate: 0.056,
      estimatedCashbackAmount: 11_000,
    });
    expect(created.find((o) => o.providerOrderId === "ORD-2")).toMatchObject({
      userId: "user-2",
    });

    expect(fake.syncRuns).toHaveLength(1);
    expect(fake.syncRuns[0]).toMatchObject({
      provider: "mock",
      triggeredBy: "CRON",
      status: "SUCCESS",
      imported: 2,
      updated: 0,
      skipped: 0,
      flagged: 0,
      error: null,
      startedAt: NOW,
      finishedAt: NOW,
    });
    expect(fake.auditLogs).toHaveLength(1);
    expect(fake.auditLogs[0]).toMatchObject({
      action: "ORDERS_SYNCED",
      targetType: "SyncRun",
      targetId: fake.syncRuns[0].id,
    });
    // Mỗi đơn mới nhập tạo một thông báo cho đúng người dùng.
    expect(fake.notifications).toHaveLength(2);
    expect(fake.notifications[0]).toMatchObject({
      userId: "user-1",
      type: "ORDER_IMPORTED",
      href: "/don-hang",
    });
    expect(fake.notifications[0].body).toContain("Áo thun");
    expect(fake.notifications[1]).toMatchObject({
      userId: "user-2",
      type: "ORDER_IMPORTED",
    });
  });

  it("bỏ qua đơn không có link hoặc sai sàn", async () => {
    const fake = createFakeDb({
      links: [makeLink({ id: "link-1", userId: "user-1", platform: "SHOPEE" })],
    });
    const provider = makeProvider([
      makeOrder({ providerOrderId: "ORD-1", subId: "link-missing" }),
      makeOrder({ providerOrderId: "ORD-2", subId: "link-1", platform: "LAZADA" }),
    ]);

    const result = await syncSystemOrders({
      triggeredBy: "ADMIN",
      actorId: "admin-1",
      provider,
      db: fake.db,
      now: () => NOW,
    });

    expect(result).toMatchObject({ ok: true, imported: 0, total: 0 });
    expect(fake.orders.size).toBe(0);
    expect(fake.syncRuns[0]).toMatchObject({ triggeredBy: "ADMIN" });
    expect(fake.auditLogs[0]).toMatchObject({ actorId: "admin-1" });
  });

  it("cập nhật trạng thái đơn cũ và cộng tiền hoàn khi APPROVED", async () => {
    const fake = createFakeDb({
      links: [makeLink({ id: "link-1", userId: "user-1" })],
      orders: [makeExistingOrder()],
    });
    const provider = makeProvider([makeOrder({ status: "APPROVED" })]);

    const result = await syncSystemOrders({
      triggeredBy: "CRON",
      provider,
      db: fake.db,
      now: () => NOW,
    });

    expect(result).toMatchObject({ ok: true, imported: 0, updated: 1, skipped: 0 });
    expect(fake.orders.get("order-existing")?.status).toBe("APPROVED");
    expect(fake.walletTransactions).toHaveLength(1);
    expect(fake.walletTransactions[0]).toMatchObject({
      userId: "user-1",
      type: "CASHBACK",
      amount: 14_000,
      orderId: "order-existing",
    });
    expect(fake.notifications).toHaveLength(1);
    expect(fake.notifications[0]).toMatchObject({
      userId: "user-1",
      type: "ORDER_APPROVED",
    });
  });

  it("đơn không đổi thì tính là skipped", async () => {
    const fake = createFakeDb({
      links: [makeLink({ id: "link-1", userId: "user-1" })],
      orders: [makeExistingOrder()],
    });
    const provider = makeProvider([makeOrder({ status: "PENDING" })]);

    const result = await syncSystemOrders({
      triggeredBy: "CRON",
      provider,
      db: fake.db,
      now: () => NOW,
    });

    expect(result).toMatchObject({ ok: true, imported: 0, updated: 0, skipped: 1 });
  });

  it("bổ sung thông tin sản phẩm còn thiếu cho đơn cũ", async () => {
    const fake = createFakeDb({
      links: [
        makeLink({
          id: "link-1",
          userId: "user-1",
          productName: "Tai nghe",
          shopName: "Shop B",
        }),
      ],
      orders: [makeExistingOrder()],
    });
    const provider = makeProvider([
      makeOrder({ productName: "Tai nghe Bluetooth", productImage: "https://img/x.jpg" }),
    ]);

    const result = await syncSystemOrders({
      triggeredBy: "CRON",
      provider,
      db: fake.db,
      now: () => NOW,
    });

    expect(result).toMatchObject({ ok: true, updated: 1 });
    expect(fake.orders.get("order-existing")).toMatchObject({
      productName: "Tai nghe Bluetooth",
      productImage: "https://img/x.jpg",
      shopName: "Shop B",
    });
  });

  it("không đụng tới đơn đã thuộc người dùng khác", async () => {
    const fake = createFakeDb({
      links: [makeLink({ id: "link-1", userId: "user-1" })],
      orders: [makeExistingOrder({ userId: "user-2", status: "PENDING" })],
    });
    const provider = makeProvider([makeOrder({ status: "APPROVED" })]);

    const result = await syncSystemOrders({
      triggeredBy: "CRON",
      provider,
      db: fake.db,
      now: () => NOW,
    });

    expect(result).toMatchObject({ ok: true, imported: 0, updated: 0, skipped: 1 });
    expect(fake.orders.get("order-existing")?.status).toBe("PENDING");
    expect(fake.walletTransactions).toHaveLength(0);
  });

  it("bỏ qua đơn bất thường, tạo cảnh báo một lần và không trùng ở lần sau", async () => {
    const fake = createFakeDb({
      links: [makeLink({ id: "link-1", userId: "user-1" })],
    });
    const suspicious = makeOrder({
      providerOrderId: "BAD-1",
      orderAmount: 100_000,
      commissionAmount: 200_000,
      cashbackAmount: 50_000,
    });
    const provider = makeProvider([suspicious]);

    const first = await syncSystemOrders({
      triggeredBy: "CRON",
      provider,
      db: fake.db,
      now: () => NOW,
    });
    expect(first).toMatchObject({ ok: true, imported: 0, flagged: 1 });
    expect(fake.fraudAlerts).toHaveLength(1);
    expect(fake.fraudAlerts[0]).toMatchObject({
      userId: "user-1",
      kind: "SUSPICIOUS_ORDER",
    });
    expect(fake.orders.size).toBe(0);

    const second = await syncSystemOrders({
      triggeredBy: "CRON",
      provider,
      db: fake.db,
      now: () => NOW,
    });
    expect(second).toMatchObject({ ok: true, flagged: 1 });
    expect(fake.fraudAlerts).toHaveLength(1);
  });

  it("ghi SyncRun FAILED và AuditLog khi provider lỗi", async () => {
    const fake = createFakeDb();
    const provider = makeProvider(async () => {
      throw new Error("provider down");
    });

    const result = await syncSystemOrders({
      triggeredBy: "CRON",
      provider,
      db: fake.db,
      now: () => NOW,
    });

    expect(result).toMatchObject({
      ok: false,
      error: "Không lấy được đơn hàng từ nhà cung cấp. Vui lòng thử lại.",
    });
    expect(fake.syncRuns).toHaveLength(1);
    expect(fake.syncRuns[0]).toMatchObject({
      status: "FAILED",
      error: "provider down",
      triggeredBy: "CRON",
    });
    expect(fake.auditLogs).toHaveLength(1);
    expect(fake.auditLogs[0]).toMatchObject({
      action: "ORDERS_SYNC_FAILED",
      targetType: "SyncRun",
    });
  });
});
