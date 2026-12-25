import { describe, expect, it } from "vitest";
import { verifyCronAuthorization } from "./cron-auth";

describe("verifyCronAuthorization", () => {
  it("chấp nhận header Bearer đúng secret", () => {
    expect(verifyCronAuthorization("Bearer s3cret", "s3cret")).toEqual({ ok: true });
  });

  it("báo lỗi cấu hình khi thiếu CRON_SECRET", () => {
    const result = verifyCronAuthorization("Bearer anything", undefined);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(500);
      expect(result.message).toContain("CRON_SECRET");
    }
  });

  it.each([null, "", "Bearer ", "Basic s3cret", "Bearer wrong", "Bearer s3cret-extra", "s3cret"])(
    "từ chối header không hợp lệ %j",
    (header) => {
      const result = verifyCronAuthorization(header, "s3cret");
      expect(result).toMatchObject({ ok: false, status: 401 });
    },
  );

  it("không chấp nhận khi secret chỉ có khoảng trắng", () => {
    const result = verifyCronAuthorization("Bearer x", "   ");
    expect(result).toMatchObject({ ok: false, status: 500 });
  });
});
