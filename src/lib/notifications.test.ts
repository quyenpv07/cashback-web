import { describe, expect, it } from "vitest";
import { createFakeTx } from "@/test/fake-tx";
import {
  createNotification,
  NOTIFICATION_TYPES,
  orderApprovedNotification,
  orderImportedNotification,
  orderRejectedNotification,
  withdrawalPaidNotification,
  withdrawalRejectedNotification,
} from "./notifications";
import { transitionOrder } from "./order-state";
import { transitionWithdrawal } from "./withdrawal-state";

describe("createNotification", () => {
  it("ghi thông báo với đủ trường, href mặc định null", async () => {
    const f = createFakeTx();
    await createNotification(f.tx, {
      userId: "u1",
      type: NOTIFICATION_TYPES.ORDER_IMPORTED,
      title: "Có đơn hàng mới",
      body: "Nội dung",
    });
    expect(f.notifications).toEqual([
      {
        userId: "u1",
        type: "ORDER_IMPORTED",
        title: "Có đơn hàng mới",
        body: "Nội dung",
        href: null,
      },
    ]);
  });
});

describe("nội dung thông báo", () => {
  it("đơn mới: dùng tên sản phẩm, fallback mã đơn", () => {
    const withName = orderImportedNotification({
      userId: "u1",
      providerOrderId: "ORD-1",
      productName: "Áo thun",
      cashbackAmount: 14_000,
    });
    expect(withName.title).toBe("Có đơn hàng mới");
    expect(withName.body).toContain("Áo thun");
    expect(withName.href).toBe("/don-hang");

    const withoutName = orderImportedNotification({
      userId: "u1",
      providerOrderId: "ORD-1",
      productName: null,
      cashbackAmount: 14_000,
    });
    expect(withoutName.body).toContain("ORD-1");
  });

  it("đơn duyệt / từ chối và lệnh rút PAID / REJECTED có tiêu đề rõ ràng", () => {
    expect(
      orderApprovedNotification({ userId: "u1", cashbackAmount: 10_000 }).type,
    ).toBe("ORDER_APPROVED");
    expect(
      orderRejectedNotification({ userId: "u1", cashbackAmount: 10_000 }).type,
    ).toBe("ORDER_REJECTED");
    expect(
      withdrawalPaidNotification({ userId: "u1", amount: 50_000 }).href,
    ).toBe("/rut-tien");
    expect(
      withdrawalRejectedNotification({ userId: "u1", amount: 50_000 }).type,
    ).toBe("WITHDRAWAL_REJECTED");
  });
});

describe("máy trạng thái tạo thông báo", () => {
  const order = (status: "PENDING" | "APPROVED" | "REJECTED" | "PAID") => ({
    id: "o1",
    userId: "u1",
    status,
    cashbackAmount: 10_000,
  });

  it("duyệt đơn tạo thông báo ORDER_APPROVED", async () => {
    const f = createFakeTx();
    await transitionOrder(f.tx, order("PENDING"), "APPROVED");
    expect(f.notifications).toHaveLength(1);
    expect(f.notifications[0]).toMatchObject({
      userId: "u1",
      type: "ORDER_APPROVED",
    });
  });

  it("từ chối đơn tạo thông báo ORDER_REJECTED", async () => {
    const f = createFakeTx();
    await transitionOrder(f.tx, order("PENDING"), "REJECTED");
    expect(f.notifications).toHaveLength(1);
    expect(f.notifications[0]).toMatchObject({
      userId: "u1",
      type: "ORDER_REJECTED",
    });
  });

  it("bước không hợp lệ không tạo thông báo", async () => {
    const f = createFakeTx();
    expect(await transitionOrder(f.tx, order("PAID"), "REJECTED")).toBe(false);
    expect(f.notifications).toHaveLength(0);
  });

  const withdrawal = (status: "PENDING" | "PAID" | "REJECTED") => ({
    id: "w1",
    userId: "u1",
    amount: 100_000,
    status,
  });

  it("lệnh rút PAID tạo thông báo WITHDRAWAL_PAID", async () => {
    const f = createFakeTx();
    await transitionWithdrawal(f.tx, withdrawal("PENDING"), "PAID");
    expect(f.notifications).toHaveLength(1);
    expect(f.notifications[0]).toMatchObject({
      userId: "u1",
      type: "WITHDRAWAL_PAID",
      href: "/rut-tien",
    });
  });

  it("lệnh rút REJECTED tạo thông báo WITHDRAWAL_REJECTED", async () => {
    const f = createFakeTx();
    await transitionWithdrawal(f.tx, withdrawal("PENDING"), "REJECTED");
    expect(f.notifications).toHaveLength(1);
    expect(f.notifications[0]).toMatchObject({
      userId: "u1",
      type: "WITHDRAWAL_REJECTED",
    });
  });

  it("lệnh rút đã xử lý không tạo thêm thông báo", async () => {
    const f = createFakeTx();
    expect(await transitionWithdrawal(f.tx, withdrawal("PAID"), "REJECTED")).toBe(
      false,
    );
    expect(f.notifications).toHaveLength(0);
  });
});
