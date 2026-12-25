import type { PrismaClient } from "@/generated/prisma/client";
import { describe, expect, it } from "vitest";
import {
  countNewOrders,
  markOrdersViewed,
  newOrdersWhere,
} from "./order-activity";

describe("order-activity", () => {
  it("chưa từng xem thì đếm mọi đơn của người dùng", () => {
    expect(newOrdersWhere("user-1", null)).toEqual({ userId: "user-1" });
  });

  it("đã từng xem thì chỉ đếm đơn tạo sau thời điểm xem", () => {
    const viewedAt = new Date("2026-12-25T09:00:00Z");
    expect(newOrdersWhere("user-1", viewedAt)).toEqual({
      userId: "user-1",
      createdAt: { gt: viewedAt },
    });
  });

  it("countNewOrders truyền điều kiện đúng tới database", async () => {
    const captured: unknown[] = [];
    const db = {
      order: {
        count: async (args: unknown) => {
          captured.push(args);
          return 3;
        },
      },
    } as unknown as PrismaClient;
    const viewedAt = new Date("2026-12-25T09:00:00Z");

    expect(await countNewOrders(db, "user-1", viewedAt)).toBe(3);
    expect(captured[0]).toEqual({
      where: { userId: "user-1", createdAt: { gt: viewedAt } },
    });
  });

  it("markOrdersViewed cập nhật lastViewedOrdersAt", async () => {
    const captured: unknown[] = [];
    const db = {
      user: {
        update: async (args: unknown) => {
          captured.push(args);
          return {};
        },
      },
    } as unknown as PrismaClient;
    const now = new Date("2026-12-25T10:00:00Z");

    await markOrdersViewed(db, "user-1", now);
    expect(captured[0]).toEqual({
      where: { id: "user-1" },
      data: { lastViewedOrdersAt: now },
    });
  });
});
