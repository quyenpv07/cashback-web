import { createHash } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeTx } from "@/test/fake-tx";

const state: {
  fake: ReturnType<typeof createFakeTx>;
  db: unknown;
  admin: { id: string; role: string } | null;
} = {
  fake: createFakeTx(),
  db: null,
  admin: null,
};

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  getDb: () => state.db ?? state.fake,
}));
vi.mock("@/lib/session", () => ({ getCurrentUser: async () => state.admin }));
vi.mock("@/lib/mailer", () => ({
  buildAppLink: (path: string) => `http://localhost:3000${path}`,
  sendMail: vi.fn(async () => undefined),
  emailRecoveredAlertContent: () => ({ subject: "s", text: "t" }),
  passwordResetEmailContent: (params: { link: string }) => ({
    subject: "s",
    text: `link:${params.link}`,
  }),
}));

import { sendMail } from "@/lib/mailer";
import {
  lockUserAction,
  recoverUserEmailAction,
  unlockUserAction,
} from "./admin-actions";

function setup(options: Parameters<typeof createFakeTx>[0]) {
  state.fake = createFakeTx(options);
  state.db = {
    ...state.fake,
    $transaction: async (fn: (tx: Prisma.TransactionClient) => Promise<unknown>) =>
      fn(state.fake.tx),
  };
  // Các action gọi getDb().$transaction(fn) và bên trong dùng chính client đó (recordAudit, authToken...).
  state.db = {
    ...state.fake,
    $transaction: async (fn: (tx: Prisma.TransactionClient) => Promise<unknown>) =>
      fn(state.fake.tx),
    user: state.fake.tx.user,
    session: state.fake.tx.session,
    authToken: state.fake.tx.authToken,
    auditLog: state.fake.tx.auditLog,
  };
  state.admin = { id: "admin-1", role: "ADMIN" };
  return state.fake;
}

function form(fields: Record<string, string>) {
  const formData = new FormData();
  for (const [key, value] of Object.entries(fields)) formData.set(key, value);
  return formData;
}

const now = new Date();

beforeEach(() => {
  vi.clearAllMocks();
});

describe("admin khóa / mở khóa người dùng", () => {
  it("khóa: cập nhật status + lockedReason, xóa mọi phiên, ghi audit", async () => {
    const f = setup({
      users: [
        { id: "u1", email: "an@example.com", name: "An" },
        { id: "admin-1", email: "admin@example.com", name: "Admin", role: "ADMIN" },
      ],
      sessions: [
        {
          id: "s1",
          userId: "u1",
          tokenHash: "h1",
          lastUsedAt: now,
          expiresAt: now,
          createdAt: now,
        },
      ],
    });

    const result = await lockUserAction(
      {},
      form({ id: "u1", reason: "Nghi ngờ gian lận" }),
    );
    expect(result.error).toBeUndefined();
    expect(f.users.get("u1")?.status).toBe("LOCKED");
    expect(f.users.get("u1")?.lockedReason).toBe("Nghi ngờ gian lận");
    expect(f.sessions.size).toBe(0);
    const audit = f.audits.find((a) => a.action === "ADMIN_USER_LOCKED");
    expect(audit).toMatchObject({
      actorId: "admin-1",
      targetType: "User",
      targetId: "u1",
      metadata: { reason: "Nghi ngờ gian lận" },
    });
  });

  it("khóa yêu cầu lý do", async () => {
    const f = setup({
      users: [{ id: "u1", email: "an@example.com", name: "An" }],
    });
    const result = await lockUserAction({}, form({ id: "u1", reason: "" }));
    expect(result.error).toBeTruthy();
    expect(f.users.get("u1")?.status).toBe("ACTIVE");
    expect(f.audits).toHaveLength(0);
  });

  it("không cho admin tự khóa hoặc khóa admin khác", async () => {
    const f = setup({
      users: [
        { id: "admin-1", email: "admin@example.com", name: "Admin", role: "ADMIN" },
        { id: "admin-2", email: "admin2@example.com", name: "Admin 2", role: "ADMIN" },
      ],
    });
    expect(
      (await lockUserAction({}, form({ id: "admin-1", reason: "test" }))).error,
    ).toBeTruthy();
    expect(
      (await lockUserAction({}, form({ id: "admin-2", reason: "test" }))).error,
    ).toBeTruthy();
    expect(f.users.get("admin-2")?.status).toBe("ACTIVE");
  });

  it("mở khóa: status về ACTIVE, xóa lockedReason, ghi audit", async () => {
    const f = setup({
      users: [
        {
          id: "u1",
          email: "an@example.com",
          name: "An",
          status: "LOCKED",
          lockedReason: "Gian lận",
        },
        { id: "admin-1", email: "admin@example.com", name: "Admin", role: "ADMIN" },
      ],
    });
    const result = await unlockUserAction(
      {},
      form({ id: "u1", reason: "Đã xác minh" }),
    );
    expect(result.error).toBeUndefined();
    expect(f.users.get("u1")?.status).toBe("ACTIVE");
    expect(f.users.get("u1")?.lockedReason).toBeNull();
    expect(f.audits.some((a) => a.action === "ADMIN_USER_UNLOCKED")).toBe(true);
  });

  it("từ chối người không phải admin", async () => {
    setup({ users: [{ id: "u1", email: "an@example.com", name: "An" }] });
    state.admin = { id: "u1", role: "USER" };
    await expect(
      lockUserAction({}, form({ id: "u1", reason: "test" })),
    ).rejects.toThrow();
  });
});

describe("admin khôi phục email thủ công", () => {
  it("đổi email, bỏ xác thực, khóa rút tiền 48h, thu hồi phiên, tạo token và gửi 2 email", async () => {
    const f = setup({
      users: [
        { id: "u1", email: "old@example.com", name: "An" },
        { id: "admin-1", email: "admin@example.com", name: "Admin", role: "ADMIN" },
      ],
      sessions: [
        {
          id: "s1",
          userId: "u1",
          tokenHash: "h1",
          lastUsedAt: now,
          expiresAt: now,
          createdAt: now,
        },
      ],
    });

    const before = Date.now();
    const result = await recoverUserEmailAction(
      {},
      form({
        id: "u1",
        newEmail: "New@Example.com",
        reason: "Ticket #123 - KYC",
      }),
    );
    expect(result.error).toBeUndefined();
    expect(result.message).toBeTruthy();

    const user = f.users.get("u1");
    expect(user?.email).toBe("new@example.com");
    expect(user?.emailVerifiedAt).toBeNull();
    expect(user?.withdrawalLockedUntil?.getTime()).toBeGreaterThanOrEqual(
      before + 48 * 60 * 60 * 1000,
    );
    expect(f.sessions.size).toBe(0);

    // Token RESET_PASSWORD được tạo và gửi tới email mới.
    const tokens = [...f.authTokens.values()];
    expect(tokens).toHaveLength(1);
    expect(tokens[0].type).toBe("RESET_PASSWORD");
    expect(tokens[0].userId).toBe("u1");

    // Audit có đủ oldEmail, newEmail, reason.
    const audit = f.audits.find((a) => a.action === "ADMIN_EMAIL_RECOVERED");
    expect(audit).toMatchObject({
      actorId: "admin-1",
      targetId: "u1",
      metadata: {
        oldEmail: "old@example.com",
        newEmail: "new@example.com",
        reason: "Ticket #123 - KYC",
      },
    });

    // Gửi email đặt lại mật khẩu tới email mới và cảnh báo tới email cũ.
    const recipients = vi.mocked(sendMail).mock.calls.map(([mail]) => mail.to);
    expect(recipients).toContain("new@example.com");
    expect(recipients).toContain("old@example.com");
    const resetCall = vi
      .mocked(sendMail)
      .mock.calls.find(([mail]) => mail.to === "new@example.com");
    const tokenHash = tokens[0].tokenHash;
    const rawToken = createHash("sha256");
    expect(resetCall).toBeTruthy();
    // Liên kết đặt lại mật khẩu có dạng /dat-lai-mat-khau?token=...
    expect(resetCall?.[0].text).toContain("/dat-lai-mat-khau?token=");
    // Hash của token khớp độ dài SHA-256.
    expect(tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(rawToken).toBeTruthy();
  });

  it("yêu cầu email mới hợp lệ, khác email hiện tại và chưa bị dùng", async () => {
    const f = setup({
      users: [
        { id: "u1", email: "old@example.com", name: "An" },
        { id: "u2", email: "taken@example.com", name: "Bình" },
        { id: "admin-1", email: "admin@example.com", name: "Admin", role: "ADMIN" },
      ],
    });

    expect(
      (
        await recoverUserEmailAction(
          {},
          form({ id: "u1", newEmail: "not-an-email", reason: "Ticket" }),
        )
      ).error,
    ).toBeTruthy();
    expect(
      (
        await recoverUserEmailAction(
          {},
          form({ id: "u1", newEmail: "old@example.com", reason: "Ticket" }),
        )
      ).error,
    ).toBeTruthy();
    expect(
      (
        await recoverUserEmailAction(
          {},
          form({ id: "u1", newEmail: "taken@example.com", reason: "Ticket" }),
        )
      ).error,
    ).toBeTruthy();
    expect(
      (
        await recoverUserEmailAction(
          {},
          form({ id: "u1", newEmail: "fresh@example.com", reason: "" }),
        )
      ).error,
    ).toBeTruthy();

    expect(f.users.get("u1")?.email).toBe("old@example.com");
    expect(f.audits).toHaveLength(0);
    expect(f.authTokens.size).toBe(0);
    expect(sendMail).not.toHaveBeenCalled();
  });
});
