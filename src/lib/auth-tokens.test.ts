import { describe, expect, it } from "vitest";
import {
  AUTH_TOKEN_TTL_MS,
  RESET_PASSWORD_TTL_MS,
  VERIFY_EMAIL_TTL_MS,
  consumeAuthToken,
  createAuthToken,
  generateAuthToken,
  hashAuthToken,
} from "./auth-tokens";
import { createFakeTx } from "@/test/fake-tx";

const now = new Date("2026-12-25T10:00:00Z");

describe("auth-tokens", () => {
  it("sinh token 32 byte dạng hex và chỉ lưu hash SHA-256", async () => {
    const raw = generateAuthToken();
    expect(raw).toMatch(/^[0-9a-f]{64}$/);
    expect(hashAuthToken(raw)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashAuthToken(raw)).not.toBe(raw);

    const f = createFakeTx();
    const { token } = await createAuthToken(f.tx, {
      userId: "u1",
      type: "VERIFY_EMAIL",
      now,
    });
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(f.authTokens.size).toBe(1);
    const stored = [...f.authTokens.values()][0];
    expect(stored.tokenHash).toBe(hashAuthToken(token));
    expect(stored.tokenHash).not.toBe(token);
  });

  it("TTL: xác thực email 24 giờ, đặt lại mật khẩu 30 phút", async () => {
    expect(VERIFY_EMAIL_TTL_MS).toBe(24 * 60 * 60 * 1000);
    expect(RESET_PASSWORD_TTL_MS).toBe(30 * 60 * 1000);
    expect(AUTH_TOKEN_TTL_MS.VERIFY_EMAIL).toBe(VERIFY_EMAIL_TTL_MS);
    expect(AUTH_TOKEN_TTL_MS.RESET_PASSWORD).toBe(RESET_PASSWORD_TTL_MS);

    const f = createFakeTx();
    const verify = await createAuthToken(f.tx, {
      userId: "u1",
      type: "VERIFY_EMAIL",
      now,
    });
    expect(verify.expiresAt.getTime()).toBe(now.getTime() + VERIFY_EMAIL_TTL_MS);

    const reset = await createAuthToken(f.tx, {
      userId: "u1",
      type: "RESET_PASSWORD",
      now,
    });
    expect(reset.expiresAt.getTime()).toBe(now.getTime() + RESET_PASSWORD_TTL_MS);
  });

  it("tạo token mới sẽ vô hiệu hóa token cũ cùng loại chưa dùng, không đụng loại khác", async () => {
    const f = createFakeTx();
    const first = await createAuthToken(f.tx, {
      userId: "u1",
      type: "VERIFY_EMAIL",
      now,
    });
    const otherType = await createAuthToken(f.tx, {
      userId: "u1",
      type: "RESET_PASSWORD",
      now,
    });
    const second = await createAuthToken(f.tx, {
      userId: "u1",
      type: "VERIFY_EMAIL",
      now,
    });

    const all = [...f.authTokens.values()];
    const firstRow = all.find((row) => row.tokenHash === hashAuthToken(first.token));
    const otherRow = all.find(
      (row) => row.tokenHash === hashAuthToken(otherType.token),
    );
    const secondRow = all.find(
      (row) => row.tokenHash === hashAuthToken(second.token),
    );

    expect(firstRow?.usedAt).not.toBeNull();
    expect(otherRow?.usedAt).toBeNull();
    expect(secondRow?.usedAt).toBeNull();

    // Token cũ không dùng được nữa.
    const consumedOld = await consumeAuthToken(
      f.tx,
      "VERIFY_EMAIL",
      first.token,
      now,
    );
    expect(consumedOld.ok).toBe(false);
  });

  it("token chỉ dùng được một lần", async () => {
    const f = createFakeTx({
      users: [{ id: "u1", email: "an@example.com", name: "An" }],
    });
    const { token } = await createAuthToken(f.tx, {
      userId: "u1",
      type: "RESET_PASSWORD",
      now,
    });

    const first = await consumeAuthToken(f.tx, "RESET_PASSWORD", token, now);
    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.data.userId).toBe("u1");
    }

    const second = await consumeAuthToken(f.tx, "RESET_PASSWORD", token, now);
    expect(second.ok).toBe(false);
  });

  it("từ chối token hết hạn", async () => {
    const f = createFakeTx();
    const { token } = await createAuthToken(f.tx, {
      userId: "u1",
      type: "RESET_PASSWORD",
      now,
    });
    const later = new Date(now.getTime() + RESET_PASSWORD_TTL_MS + 1);
    const result = await consumeAuthToken(f.tx, "RESET_PASSWORD", token, later);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("hết hạn");
  });

  it("từ chối token sai loại, token rỗng hoặc không tồn tại", async () => {
    const f = createFakeTx();
    const { token } = await createAuthToken(f.tx, {
      userId: "u1",
      type: "VERIFY_EMAIL",
      now,
    });
    expect((await consumeAuthToken(f.tx, "RESET_PASSWORD", token, now)).ok).toBe(false);
    expect((await consumeAuthToken(f.tx, "VERIFY_EMAIL", "", now)).ok).toBe(false);
    expect((await consumeAuthToken(f.tx, "VERIFY_EMAIL", "abc", now)).ok).toBe(false);
  });
});
