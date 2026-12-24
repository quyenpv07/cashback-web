import { describe, expect, it } from "vitest";
import {
  buildBackupFileName,
  isBackupExpired,
  redactDatabaseUrl,
} from "../../scripts/backup-lib.mjs";

describe("backup helpers", () => {
  it("đặt tên file theo thời gian UTC", () => {
    expect(buildBackupFileName(new Date("2026-12-24T17:30:05Z"))).toBe(
      "cashback-20261224-173005Z.dump",
    );
  });

  it("không coi file xa lạ là bản sao lưu hết hạn", () => {
    const now = new Date("2026-12-24T00:00:00Z");
    expect(isBackupExpired("README.md", now, 14)).toBe(false);
    expect(isBackupExpired("cashback-20261224-000000Z.txt", now, 14)).toBe(false);
  });

  it("xóa bản sao lưu cũ hơn số ngày giữ lại", () => {
    const now = new Date("2026-12-24T00:00:00Z");
    // Đúng 14 ngày: chưa hết hạn vì dùng so sánh lớn hơn.
    expect(isBackupExpired("cashback-20261210-000000Z.dump", now, 14)).toBe(false);
    expect(isBackupExpired("cashback-20261209-235959Z.dump", now, 14)).toBe(true);
  });

  it("giữ lại tất cả khi số ngày giữ lại bằng 0", () => {
    const now = new Date("2026-12-24T00:00:00Z");
    expect(isBackupExpired("cashback-20200101-000000Z.dump", now, 0)).toBe(false);
  });

  it("ẩn mật khẩu trong chuỗi kết nối trước khi ghi log", () => {
    expect(
      redactDatabaseUrl("postgresql://user:secret@db.example.com:5432/cashback"),
    ).toBe("postgresql://user:***@db.example.com:5432/cashback");
  });

  it("giữ nguyên chuỗi kết nối không có mật khẩu", () => {
    expect(redactDatabaseUrl("postgresql://user@localhost:5432/cashback")).toBe(
      "postgresql://user@localhost:5432/cashback",
    );
  });

  it("trả chuỗi an toàn khi chuỗi kết nối không hợp lệ", () => {
    expect(redactDatabaseUrl("not-a-url")).toBe("(không hợp lệ)");
  });
});
