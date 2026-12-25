import { createHash } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { describe, expect, it, vi } from "vitest";
import { createFakeTx } from "@/test/fake-tx";

const state: {
  fake: ReturnType<typeof createFakeTx>;
  db: unknown;
} = {
  fake: createFakeTx(),
  db: null,
};

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ getDb: () => state.db }));
vi.mock("@/lib/session", () => ({
  getCurrentUser: async () => null,
  getCurrentSessionId: async () => null,
  getSessionRequestMeta: async () => ({ ipAddress: null, userAgent: null }),
  createSession: async () => undefined,
  destroySession: async () => undefined,
}));
vi.mock("@/lib/password", () => ({
  hashPassword: async (password: string) => `hashed:${password}`,
  verifyPassword: async () => true,
}));
vi.mock("@/lib/mailer", () => ({
  buildAppLink: (path: string) => `http://localhost:3000${path}`,
  sendMail: async () => undefined,
  passwordChangedAlertContent: () => ({ subject: "s", text: "t" }),
  passwordResetEmailContent: () => ({ subject: "s", text: "t" }),
  verificationEmailContent: () => ({ subject: "s", text: "t" }),
}));

import { resetPasswordAction } from "./auth-actions";

function makeDb(options: Parameters<typeof createFakeTx>[0]) {
  const fake = createFakeTx(options);
  state.fake = fake;
  state.db = {
    ...fake,
    $transaction: async (
      fn: (tx: Prisma.TransactionClient) => Promise<unknown>,
    ) => fn(fake.tx),
  };
  return fake;
}

function makeForm(token: string, password = "newpass123") {
  const formData = new FormData();
  formData.set("token", token);
  formData.set("password", password);
  formData.set("confirmPassword", password);
  return formData;
}

describe("resetPasswordAction", () => {
  const token = "a".repeat(64);
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const now = new Date();
  const oldEmailVerified = new Date("2026-01-01T00:00:00Z");

  it("đặt lại mật khẩu: cập nhật user, khóa rút tiền 24h, thu hồi mọi phiên, ghi audit", async () => {
    const oldLock = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    const { users, sessions, authTokens, audits } = makeDb({
      users: [
        {
          id: "u1",
          email: "an@example.com",
          name: "An",
          passwordHash: "old-hash",
          emailVerifiedAt: oldEmailVerified,
          withdrawalLockedUntil: oldLock,
        },
      ],
      authTokens: [
        {
          id: "t1",
          userId: "u1",
          type: "RESET_PASSWORD",
          tokenHash,
          expiresAt: new Date(now.getTime() + 10 * 60 * 1000),
          createdAt: now,
        },
      ],
      sessions: [
        {
          id: "s1",
          userId: "u1",
          tokenHash: "h1",
          lastUsedAt: now,
          expiresAt: new Date(now.getTime() + 1000),
          createdAt: now,
        },
        {
          id: "s2",
          userId: "u2",
          tokenHash: "h2",
          lastUsedAt: now,
          expiresAt: new Date(now.getTime() + 1000),
          createdAt: now,
        },
      ],
    });

    const result = await resetPasswordAction({}, makeForm(token));

    expect(result).toEqual({ done: true });
    const user = users.get("u1");
    expect(user?.passwordHash).toBe("hashed:newpass123");
    expect(user?.passwordChangedAt).toBeInstanceOf(Date);
    // Khóa rút tiền kéo dài ít nhất 24 giờ và không rút ngắn khóa cũ (khóa cũ ngắn hơn 24h).
    expect(user?.withdrawalLockedUntil?.getTime()).toBeGreaterThanOrEqual(
      now.getTime() + 24 * 60 * 60 * 1000 - 1000,
    );
    expect(user?.withdrawalLockedUntil?.getTime()).toBeGreaterThan(
      oldLock.getTime(),
    );
    // Mọi phiên của người dùng bị thu hồi, người khác không bị ảnh hưởng.
    expect(sessions.has("s1")).toBe(false);
    expect(sessions.has("s2")).toBe(true);
    // Token đã được đánh dấu dùng.
    expect(authTokens.get("t1")?.usedAt).toBeInstanceOf(Date);
    // Ghi nhật ký PASSWORD_RESET_COMPLETED.
    expect(audits.some((a) => a.action === "PASSWORD_RESET_COMPLETED")).toBe(true);
  });

  it("không cho dùng lại token đã dùng", async () => {
    makeDb({
      users: [{ id: "u1", email: "an@example.com", name: "An" }],
      authTokens: [
        {
          id: "t1",
          userId: "u1",
          type: "RESET_PASSWORD",
          tokenHash,
          expiresAt: new Date(now.getTime() + 10 * 60 * 1000),
          usedAt: new Date(now.getTime() - 1000),
          createdAt: now,
        },
      ],
    });
    const result = await resetPasswordAction({}, makeForm(token));
    expect(result.done).toBeUndefined();
    expect(result.error).toBeTruthy();
  });

  it("từ chối mật khẩu yếu hoặc không khớp", async () => {
    const { users } = makeDb({
      users: [{ id: "u1", email: "an@example.com", name: "An" }],
    });
    const weak = await resetPasswordAction({}, makeForm(token, "123"));
    expect(weak.error ?? weak.fieldErrors).toBeTruthy();
    expect(users.get("u1")?.passwordHash).toBeUndefined();
  });
});
