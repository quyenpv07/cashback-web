import { describe, expect, it } from "vitest";
import { createFakeTx } from "@/test/fake-tx";
import { canTransitionWithdrawal, transitionWithdrawal } from "./withdrawal-state";

const withdrawal = (status: "PENDING" | "PAID" | "REJECTED") => ({
  id: "w1",
  userId: "u1",
  amount: 100_000,
  status,
});

describe("máy trạng thái rút tiền", () => {
  it("chỉ PENDING mới chuyển được", () => {
    expect(canTransitionWithdrawal("PENDING", "PAID")).toBe(true);
    expect(canTransitionWithdrawal("PENDING", "REJECTED")).toBe(true);
    expect(canTransitionWithdrawal("PAID", "REJECTED")).toBe(false);
    expect(canTransitionWithdrawal("REJECTED", "PAID")).toBe(false);
  });

  it("đánh dấu đã chuyển khoản không ghi thêm sổ cái", async () => {
    const f = createFakeTx();
    expect(await transitionWithdrawal(f.tx, withdrawal("PENDING"), "PAID")).toBe(true);
    expect(f.ledger).toHaveLength(0);
    expect(f.withdrawals.get("w1")?.status).toBe("PAID");
  });

  it("từ chối thì hoàn đúng số tiền đã giữ, chỉ một lần", async () => {
    const f = createFakeTx();
    // Tiền đã bị giữ khi tạo yêu cầu.
    f.ledger.push({ userId: "u1", type: "WITHDRAWAL", amount: -100_000, withdrawalId: "w1" });
    await transitionWithdrawal(f.tx, withdrawal("PENDING"), "REJECTED");
    await transitionWithdrawal(f.tx, withdrawal("PENDING"), "REJECTED");
    expect(f.balance("u1")).toBe(0);
    expect(f.ledger.filter((r) => r.type === "WITHDRAWAL_REFUND")).toHaveLength(1);
  });

  it("lệnh đã xử lý không thể xử lý lại", async () => {
    const f = createFakeTx();
    expect(await transitionWithdrawal(f.tx, withdrawal("PAID"), "REJECTED")).toBe(false);
    expect(f.ledger).toHaveLength(0);
  });
});
