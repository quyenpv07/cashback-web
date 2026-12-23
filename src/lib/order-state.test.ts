import { describe, expect, it } from "vitest";
import { createFakeTx } from "@/test/fake-tx";
import {
  advanceOrderStatus,
  canTransitionOrder,
  orderStatusPath,
  transitionOrder,
} from "./order-state";

const order = (status: "PENDING" | "APPROVED" | "REJECTED" | "PAID") => ({
  id: "o1",
  userId: "u1",
  status,
  cashbackAmount: 10_000,
});

describe("máy trạng thái đơn hàng", () => {
  it("chỉ cho phép các bước hợp lệ", () => {
    expect(canTransitionOrder("PENDING", "APPROVED")).toBe(true);
    expect(canTransitionOrder("APPROVED", "PAID")).toBe(true);
    expect(canTransitionOrder("PENDING", "PAID")).toBe(false);
    expect(canTransitionOrder("PAID", "REJECTED")).toBe(false);
    expect(canTransitionOrder("REJECTED", "APPROVED")).toBe(false);
  });

  it("tìm đường đi qua APPROVED để tới PAID", () => {
    expect(orderStatusPath("PENDING", "PAID")).toEqual(["APPROVED", "PAID"]);
    expect(orderStatusPath("PAID", "PAID")).toEqual([]);
    expect(orderStatusPath("REJECTED", "APPROVED")).toBeNull();
  });

  it("duyệt đơn thì cộng tiền hoàn đúng một lần", async () => {
    const f = createFakeTx();
    expect(await transitionOrder(f.tx, order("PENDING"), "APPROVED")).toBe(true);
    // Gọi lại (ví dụ hai admin bấm cùng lúc) không cộng trùng.
    await transitionOrder(f.tx, order("PENDING"), "APPROVED");
    expect(f.balance("u1")).toBe(10_000);
    expect(f.ledger).toHaveLength(1);
  });

  it("từ chối đơn đã duyệt thì đảo tiền về 0", async () => {
    const f = createFakeTx();
    await transitionOrder(f.tx, order("PENDING"), "APPROVED");
    await transitionOrder(f.tx, order("APPROVED"), "REJECTED");
    expect(f.balance("u1")).toBe(0);
    expect(f.ledger.map((r) => r.type)).toEqual(["CASHBACK", "CASHBACK_REVERSAL"]);
  });

  it("từ chối đơn chưa từng cộng tiền thì không ghi sổ cái", async () => {
    const f = createFakeTx();
    await transitionOrder(f.tx, order("PENDING"), "REJECTED");
    expect(f.ledger).toHaveLength(0);
  });

  it("bước không hợp lệ không đổi gì", async () => {
    const f = createFakeTx();
    expect(await transitionOrder(f.tx, order("PAID"), "REJECTED")).toBe(false);
    expect(f.orders.size).toBe(0);
    expect(f.ledger).toHaveLength(0);
  });

  it("advanceOrderStatus đi PENDING -> PAID vẫn cộng tiền hoàn", async () => {
    const f = createFakeTx();
    expect(await advanceOrderStatus(f.tx, order("PENDING"), "PAID")).toBe(true);
    expect(f.balance("u1")).toBe(10_000);
    expect(f.orders.get("o1")?.status).toBe("PAID");
  });

  it("đơn có tiền hoàn bằng 0 không ghi sổ cái", async () => {
    const f = createFakeTx();
    await transitionOrder(f.tx, { ...order("PENDING"), cashbackAmount: 0 }, "APPROVED");
    expect(f.ledger).toHaveLength(0);
  });
});
