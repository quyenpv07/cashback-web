import { describe, expect, it } from "vitest";
import {
  buildVietQrUrl,
  normalizeAccountName,
  withdrawalTransferContent,
} from "./withdrawal";

describe("withdrawal helpers", () => {
  it("bỏ dấu và viết hoa tên chủ tài khoản", () => {
    expect(normalizeAccountName("  Nguyễn  Đình  Quyền ")).toBe("NGUYEN DINH QUYEN");
  });

  it("nội dung chuyển khoản lấy 10 ký tự cuối của id", () => {
    expect(withdrawalTransferContent("clxxxxxxabcdefghij")).toBe("RUTTIEN ABCDEFGHIJ");
  });

  it("tạo URL VietQR đúng số tiền và nội dung", () => {
    const url = new URL(
      buildVietQrUrl({
        bankCode: "970436",
        bankAccount: "123456789",
        accountName: "NGUYEN VAN A",
        amount: 50_000,
        content: "RUTTIEN ABC",
      }),
    );
    expect(url.pathname).toBe("/image/970436-123456789-compact2.png");
    expect(url.searchParams.get("amount")).toBe("50000");
    expect(url.searchParams.get("addInfo")).toBe("RUTTIEN ABC");
    expect(url.searchParams.get("accountName")).toBe("NGUYEN VAN A");
  });
});
