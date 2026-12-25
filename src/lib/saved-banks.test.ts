import { describe, expect, it } from "vitest";
import {
  MAX_SAVED_BANK_ACCOUNTS,
  pickDefaultAccount,
  savedBankAccountKey,
  sortSavedAccounts,
} from "./saved-banks";

const account = (
  id: string,
  isDefault: boolean,
  bankCode = "970436",
  bankAccount = "123456789",
) => ({ id, isDefault, bankCode, bankAccount, accountName: "NGUYEN VAN A" });

describe("saved-banks", () => {
  it("chọn tài khoản mặc định, nếu không có thì lấy tài khoản đầu tiên", () => {
    const first = account("a", false);
    const second = account("b", true);
    expect(pickDefaultAccount([first, second])?.id).toBe("b");
    expect(pickDefaultAccount([first, account("c", false)])?.id).toBe("a");
    expect(pickDefaultAccount([])).toBeNull();
  });

  it("sắp xếp đưa tài khoản mặc định lên đầu", () => {
    const sorted = sortSavedAccounts([
      account("a", false),
      account("b", true),
      account("c", false),
    ]);
    expect(sorted.map((item) => item.id)).toEqual(["b", "a", "c"]);
  });

  it("khóa nhận diện gồm mã ngân hàng và số tài khoản", () => {
    expect(savedBankAccountKey({ bankCode: "970436", bankAccount: "123456789" })).toBe(
      "970436:123456789",
    );
  });

  it("giới hạn số tài khoản lưu được", () => {
    expect(MAX_SAVED_BANK_ACCOUNTS).toBeGreaterThan(0);
  });
});
