import { createHash, timingSafeEqual } from "node:crypto";

// Chế độ beta kín: nếu biến môi trường BETA_INVITE_CODE có giá trị (sau khi trim)
// thì người đăng ký mới phải nhập đúng mã mời.

export function getBetaInviteCode(
  env: Record<string, string | undefined> = process.env,
): string | null {
  const raw = env.BETA_INVITE_CODE;
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function isBetaInviteRequired(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return getBetaInviteCode(env) !== null;
}

// So sánh an toàn theo thời gian (timingSafeEqual). Băm cả hai về 32 byte trước
// để không lộ độ dài mã qua thời gian thực thi.
export function verifyBetaInviteCode(input: string, expected: string): boolean {
  const a = createHash("sha256").update(input.trim(), "utf8").digest();
  const b = createHash("sha256").update(expected.trim(), "utf8").digest();
  return timingSafeEqual(a, b);
}

export type BetaInviteCheck = { ok: true } | { ok: false; error: string };

export function checkBetaInvite(
  input: string | null | undefined,
  expected: string | null,
): BetaInviteCheck {
  if (expected === null || expected.trim().length === 0) {
    return { ok: true };
  }
  const value = (input ?? "").trim();
  if (!value) {
    return { ok: false, error: "Vui lòng nhập mã mời Beta." };
  }
  if (!verifyBetaInviteCode(value, expected)) {
    return { ok: false, error: "Mã mời Beta không đúng." };
  }
  return { ok: true };
}
