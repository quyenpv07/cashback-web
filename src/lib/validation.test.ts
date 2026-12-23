import { describe, expect, it } from "vitest";
import { registerSchema, withdrawSchema } from "./validation";

const validWithdrawal = {
  amount: "100000",
  bankCode: "970436",
  bankAccount: "123456789",
  accountName: "Nguyễn Văn A",
};

describe("withdrawSchema", () => {
  it("chấp nhận dữ liệu hợp lệ và chuẩn hóa tên", () => {
    const result = withdrawSchema.safeParse(validWithdrawal);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.amount).toBe(100_000);
      expect(result.data.accountName).toBe("NGUYEN VAN A");
    }
  });

  it.each([
    ["dưới mức tối thiểu", { amount: "49999" }],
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

describe("registerSchema", () => {
  it("chuẩn hóa email về chữ thường", () => {
    const result = registerSchema.safeParse({
      name: "An",
      email: "  An@Example.COM ",
      password: "12345678",
    });
    expect(result.success && result.data.email).toBe("an@example.com");
  });

  it("từ chối mật khẩu ngắn và email sai", () => {
    expect(
      registerSchema.safeParse({ name: "An", email: "an@example.com", password: "123" }).success,
    ).toBe(false);
    expect(
      registerSchema.safeParse({ name: "An", email: "khong-phai-email", password: "12345678" })
        .success,
    ).toBe(false);
  });
});
