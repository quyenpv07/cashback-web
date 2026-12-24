import { describe, expect, it } from "vitest";
import {
  findLedgerAnomalies,
  type LedgerSnapshot,
  type LedgerTransactionRow,
} from "./ledger-check";

const userId = "user-1";

function tx(
  overrides: Partial<LedgerTransactionRow> & Pick<LedgerTransactionRow, "id" | "type" | "amount">,
): LedgerTransactionRow {
  return {
    userId,
    orderId: null,
    withdrawalId: null,
    ...overrides,
  };
}

function cleanSnapshot(): LedgerSnapshot {
  return {
    orders: [
      { id: "o-approved", status: "APPROVED", cashbackAmount: 30_000 },
      { id: "o-pending", status: "PENDING", cashbackAmount: 5_000 },
    ],
    withdrawals: [
      { id: "w-pending", status: "PENDING", amount: 20_000 },
    ],
    transactions: [
      tx({ id: "t1", type: "CASHBACK", amount: 30_000, orderId: "o-approved" }),
      tx({ id: "t2", type: "WITHDRAWAL", amount: -20_000, withdrawalId: "w-pending" }),
    ],
  };
}

function codes(snapshot: LedgerSnapshot): string[] {
  return findLedgerAnomalies(snapshot).map((item) => item.code);
}

describe("findLedgerAnomalies", () => {
  it("không báo gì với sổ cái nhất quán", () => {
    expect(findLedgerAnomalies(cleanSnapshot())).toEqual([]);
  });

  it("báo đảo hoàn tiền không có dòng hoàn tiền gốc", () => {
    const snapshot = cleanSnapshot();
    snapshot.transactions.push(
      tx({ id: "t3", type: "CASHBACK_REVERSAL", amount: -10_000, orderId: "o-missing" }),
    );
    expect(codes(snapshot)).toContain("REVERSAL_WITHOUT_CASHBACK");
  });

  it("báo hoàn tiền rút không có dòng giữ tiền gốc", () => {
    const snapshot = cleanSnapshot();
    snapshot.transactions.push(
      tx({ id: "t3", type: "WITHDRAWAL_REFUND", amount: 20_000, withdrawalId: "w-missing" }),
    );
    expect(codes(snapshot)).toContain("REFUND_WITHOUT_WITHDRAWAL");
  });

  it("báo đơn đã duyệt nhưng thiếu dòng cộng tiền", () => {
    const snapshot = cleanSnapshot();
    snapshot.orders.push({ id: "o-approved-no-credit", status: "APPROVED", cashbackAmount: 8_000 });
    expect(codes(snapshot)).toContain("ORDER_CREDIT_MISSING");
  });

  it("báo đơn đã chi trả nhưng thiếu dòng cộng tiền", () => {
    const snapshot = cleanSnapshot();
    snapshot.orders.push({ id: "o-paid-no-credit", status: "PAID", cashbackAmount: 8_000 });
    expect(codes(snapshot)).toContain("ORDER_CREDIT_MISSING");
  });

  it("không báo đơn hoàn tiền 0 đồng thiếu dòng cộng", () => {
    const snapshot = cleanSnapshot();
    snapshot.orders.push({ id: "o-zero", status: "APPROVED", cashbackAmount: 0 });
    expect(findLedgerAnomalies(snapshot)).toEqual([]);
  });

  it("báo số tiền hoàn tiền lệch với đơn", () => {
    const snapshot = cleanSnapshot();
    snapshot.transactions[0] = tx({
      id: "t1",
      type: "CASHBACK",
      amount: 9_000,
      orderId: "o-approved",
    });
    expect(codes(snapshot)).toContain("ORDER_CREDIT_MISMATCH");
  });

  it("báo đơn bị từ chối nhưng thiếu dòng đảo hoàn tiền", () => {
    const snapshot = cleanSnapshot();
    snapshot.orders.push({ id: "o-rejected", status: "REJECTED", cashbackAmount: 7_000 });
    snapshot.transactions.push(
      tx({ id: "t3", type: "CASHBACK", amount: 7_000, orderId: "o-rejected" }),
    );
    expect(codes(snapshot)).toContain("ORDER_REVERSAL_MISSING");
  });

  it("không báo đơn bị từ chối chưa từng cộng tiền", () => {
    const snapshot = cleanSnapshot();
    snapshot.orders.push({ id: "o-rejected", status: "REJECTED", cashbackAmount: 7_000 });
    expect(findLedgerAnomalies(snapshot)).toEqual([]);
  });

  it("báo lệnh rút đã xử lý nhưng thiếu dòng giữ tiền", () => {
    const snapshot = cleanSnapshot();
    snapshot.withdrawals.push({ id: "w-paid", status: "PAID", amount: 30_000 });
    expect(codes(snapshot)).toContain("WITHDRAWAL_HOLD_MISSING");
  });

  it("báo lệnh rút bị từ chối nhưng thiếu dòng hoàn tiền", () => {
    const snapshot = cleanSnapshot();
    snapshot.withdrawals.push({ id: "w-rejected", status: "REJECTED", amount: 30_000 });
    snapshot.transactions.push(
      tx({ id: "t3", type: "WITHDRAWAL", amount: -30_000, withdrawalId: "w-rejected" }),
    );
    expect(codes(snapshot)).toContain("WITHDRAWAL_REFUND_MISSING");
  });

  it("báo số tiền giữ tiền lệch với lệnh rút", () => {
    const snapshot = cleanSnapshot();
    snapshot.transactions[1] = tx({
      id: "t2",
      type: "WITHDRAWAL",
      amount: -15_000,
      withdrawalId: "w-pending",
    });
    expect(codes(snapshot)).toContain("WITHDRAWAL_AMOUNT_MISMATCH");
  });

  it("báo người dùng có số dư âm", () => {
    const snapshot = cleanSnapshot();
    snapshot.transactions.push(
      tx({ id: "t3", type: "WITHDRAWAL", amount: -50_000, withdrawalId: "w-new" }),
    );
    const anomalies = findLedgerAnomalies(snapshot);
    expect(anomalies.some((item) => item.code === "NEGATIVE_BALANCE")).toBe(true);
  });

  it("kết quả ổn định theo thứ tự mã lỗi", () => {
    const snapshot = cleanSnapshot();
    snapshot.orders.push({ id: "o-x", status: "PAID", cashbackAmount: 1_000 });
    snapshot.transactions.push(
      tx({ id: "t3", type: "WITHDRAWAL_REFUND", amount: 5_000, withdrawalId: "w-x" }),
    );
    const result = codes(snapshot);
    expect(result).toEqual([...result].sort());
  });
});
