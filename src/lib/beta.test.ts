import { describe, expect, it } from "vitest";
import {
  checkBetaInvite,
  getBetaInviteCode,
  isBetaInviteRequired,
  verifyBetaInviteCode,
} from "./beta";

describe("beta invite code", () => {
  it("bỏ trống hoặc không khai báo thì tắt chế độ beta kín", () => {
    expect(getBetaInviteCode({})).toBeNull();
    expect(getBetaInviteCode({ BETA_INVITE_CODE: "" })).toBeNull();
    expect(getBetaInviteCode({ BETA_INVITE_CODE: "   " })).toBeNull();
    expect(isBetaInviteRequired({ BETA_INVITE_CODE: "  " })).toBe(false);
  });

  it("có giá trị sau khi trim thì bật chế độ beta kín", () => {
    expect(getBetaInviteCode({ BETA_INVITE_CODE: "  abc123  " })).toBe("abc123");
    expect(isBetaInviteRequired({ BETA_INVITE_CODE: "abc123" })).toBe(true);
  });

  it("so sánh mã mời an toàn theo thời gian", () => {
    expect(verifyBetaInviteCode("abc123", "abc123")).toBe(true);
    expect(verifyBetaInviteCode("  abc123  ", "abc123")).toBe(true);
    expect(verifyBetaInviteCode("abc124", "abc123")).toBe(false);
    expect(verifyBetaInviteCode("", "abc123")).toBe(false);
    // Độ dài khác nhau vẫn không lỗi (đã băm về cùng 32 byte).
    expect(verifyBetaInviteCode("a", "mot-ma-rat-dai")).toBe(false);
  });

  it("checkBetaInvite: tắt thì luôn cho qua", () => {
    expect(checkBetaInvite("", null)).toEqual({ ok: true });
    expect(checkBetaInvite(undefined, "   ")).toEqual({ ok: true });
  });

  it("checkBetaInvite: bật thì bắt buộc nhập đúng mã", () => {
    expect(checkBetaInvite("", "abc123")).toEqual({
      ok: false,
      error: "Vui lòng nhập mã mời Beta.",
    });
    expect(checkBetaInvite("sai", "abc123")).toEqual({
      ok: false,
      error: "Mã mời Beta không đúng.",
    });
    expect(checkBetaInvite(" abc123 ", "abc123")).toEqual({ ok: true });
  });
});
