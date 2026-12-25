// Kiểm tra header Authorization cho các endpoint cron.
// Cron gửi "Authorization: Bearer <CRON_SECRET>"; thiếu hoặc sai thì từ chối.
// So sánh bằng timingSafeEqual để tránh rò rỉ thông tin qua thời gian phản hồi.

import { timingSafeEqual } from "node:crypto";

export type CronAuthResult =
  | { ok: true }
  | { ok: false; status: 401 | 500; message: string };

export function verifyCronAuthorization(
  authorization: string | null | undefined,
  secret: string | undefined,
): CronAuthResult {
  const expected = secret?.trim();
  if (!expected) {
    return {
      ok: false,
      status: 500,
      message: "Chưa cấu hình CRON_SECRET.",
    };
  }

  const header = authorization?.trim() ?? "";
  const prefix = "Bearer ";
  if (!header.startsWith(prefix)) {
    return { ok: false, status: 401, message: "Unauthorized." };
  }

  const provided = header.slice(prefix.length);
  const expectedBuffer = Buffer.from(expected);
  const providedBuffer = Buffer.from(provided);
  if (
    expectedBuffer.length !== providedBuffer.length ||
    !timingSafeEqual(expectedBuffer, providedBuffer)
  ) {
    return { ok: false, status: 401, message: "Unauthorized." };
  }

  return { ok: true };
}
