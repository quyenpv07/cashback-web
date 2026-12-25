import { describe, expect, it } from "vitest";
import {
  registerSchema,
  savedBankAccountSchema,
  withdrawSchema,
} from "./validation";
import { MIN_WITHDRAWAL_AMOUNT } from "./withdrawal";

const validWithdrawal = {
  amount: "100000",
  bankCode: "970436",
  bankAccount: "123456789",
  accountName: "Nguyễn Văn A",
};

const validRegister = {
  name: "An",
  email: "an@example.com",
  password: "12345678",
  termsAccepted: "on",
};

describe("MIN_WITHDRAWAL_AMOUNT", () => {
  it("mức rút tối thiểu là 10.000 đ", () => {
    expect(MIN_WITHDRAWAL_AMOUNT).toBe(10_000);
  });
});

describe("withdrawSchema", () => {
  it("chấp nhận dữ liệu hợp lệ và chuẩn hóa tên", () => {
    const result = withdrawSchema.safeParse(validWithdrawal);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.amount).toBe(100_000);
      expect(result.data.accountName).toBe("NGUYEN VAN A");
    }
  });

  it("chấp nhận đúng mức tối thiểu 10.000 đ", () => {
    const result = withdrawSchema.safeParse({ ...validWithdrawal, amount: "10000" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.amount).toBe(10_000);
  });

  it.each([
    ["dưới mức tối thiểu", { amount: "9999" }],
    ["không phải số nguyên", { amount: "1e6" }],
    ["số âm", { amount: "-100000" }],
    ["ngân hàng không hỗ trợ", { bankCode: "000000" }],
    ["số tài khoản có chữ", { bankAccount: "12ab56" }],
    ["số tài khoản quá ngắn", { bankAccount: "12345" }],
    ["tên có số", { accountName: "Nguyen 123" }],
  ])("từ chối: %s", (_label, override) => {
    expect(withdrawSchema.safeParse({ ...validWithdrawal, ...override }).success).toBe(false);
  });
});

describe("savedBankAccountSchema", () => {
  it("dùng cùng chuẩn ngân hàng và chuẩn hóa tên", () => {
    const result = savedBankAccountSchema.safeParse({
      bankCode: "970436",
      bankAccount: " 123456789 ",
      accountName: "Nguyễn Văn A",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        bankCode: "970436",
        bankAccount: "123456789",
        accountName: "NGUYEN VAN A",
      });
    }
  });

  it("từ chối ngân hàng lạ, STK sai, tên có số", () => {
    const base = {
      bankCode: "970436",
      bankAccount: "123456789",
      accountName: "Nguyen Van A",
    };
    expect(savedBankAccountSchema.safeParse({ ...base, bankCode: "000000" }).success).toBe(false);
    expect(savedBankAccountSchema.safeParse({ ...base, bankAccount: "12ab" }).success).toBe(false);
    expect(savedBankAccountSchema.safeParse({ ...base, accountName: "Nguyen 123" }).success).toBe(false);
  });
});

describe("registerSchema", () => {
  it("chuẩn hóa email về chữ thường và mặc định mã mời rỗng", () => {
    const result = registerSchema.safeParse({
      ...validRegister,
      email: "  An@Example.COM ",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe("an@example.com");
      expect(result.data.termsAccepted).toBe(true);
      expect(result.data.inviteCode).toBe("");
    }
  });

  it("chấp nhận termsAccepted là true hoặc '1'", () => {
    expect(
      registerSchema.safeParse({ ...validRegister, termsAccepted: true }).success,
    ).toBe(true);
    expect(
      registerSchema.safeParse({ ...validRegister, termsAccepted: "1" }).success,
    ).toBe(true);
  });

  it("bắt buộc đồng ý điều khoản", () => {
    const missing = registerSchema.safeParse({
      name: "An",
      email: "an@example.com",
      password: "12345678",
    });
    expect(missing.success).toBe(false);
    if (!missing.success) {
      expect(missing.error.flatten().fieldErrors.termsAccepted?.[0]).toContain(
        "Điều khoản",
      );
    }

    const unchecked = registerSchema.safeParse({
      ...validRegister,
      termsAccepted: "",
    });
    expect(unchecked.success).toBe(false);
  });

  it("từ chối mật khẩu ngắn và email sai", () => {
    expect(
      registerSchema.safeParse({ ...validRegister, password: "123" }).success,
    ).toBe(false);
    expect(
      registerSchema.safeParse({ ...validRegister, email: "khong-phai-email" })
        .success,
    ).toBe(false);
  });

  it("mã mời được trim và giới hạn độ dài", () => {
    const result = registerSchema.safeParse({
      ...validRegister,
      inviteCode: "  BETA-2026  ",
    });
    expect(result.success && result.data.inviteCode).toBe("BETA-2026");
    expect(
      registerSchema.safeParse({ ...validRegister, inviteCode: "x".repeat(101) })
        .success,
    ).toBe(false);
  });
});
