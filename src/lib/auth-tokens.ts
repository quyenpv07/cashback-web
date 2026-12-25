import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import type { AuthTokenType } from "@/generated/prisma/enums";
import { getDb } from "./prisma";

// Token xác thực email / đặt lại mật khẩu. Chỉ lưu hash SHA-256 trong database.
// Mỗi lần tạo token mới sẽ vô hiệu hóa các token cũ chưa dùng cùng loại của người dùng.

type Db = Prisma.TransactionClient | ReturnType<typeof getDb>;

export const VERIFY_EMAIL_TTL_MS = 24 * 60 * 60 * 1000;
export const RESET_PASSWORD_TTL_MS = 30 * 60 * 1000;

export const AUTH_TOKEN_TTL_MS: Record<AuthTokenType, number> = {
  VERIFY_EMAIL: VERIFY_EMAIL_TTL_MS,
  RESET_PASSWORD: RESET_PASSWORD_TTL_MS,
};

export function generateAuthToken(): string {
  return randomBytes(32).toString("hex");
}

export function hashAuthToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export type CreateAuthTokenInput = {
  userId: string;
  type: AuthTokenType;
  now?: Date;
};

// Tạo token mới và trả về token gốc (chỉ hiện một lần để gửi trong email).
export async function createAuthToken(
  db: Db,
  input: CreateAuthTokenInput,
): Promise<{ token: string; expiresAt: Date }> {
  const now = input.now ?? new Date();
  const token = generateAuthToken();
  const expiresAt = new Date(now.getTime() + AUTH_TOKEN_TTL_MS[input.type]);

  // Vô hiệu hóa mọi token cùng loại chưa dùng của người dùng này.
  await db.authToken.updateMany({
    where: { userId: input.userId, type: input.type, usedAt: null },
    data: { usedAt: now },
  });

  await db.authToken.create({
    data: {
      userId: input.userId,
      type: input.type,
      tokenHash: hashAuthToken(token),
      expiresAt,
    },
  });

  return { token, expiresAt };
}

export type ConsumedAuthToken = {
  tokenId: string;
  userId: string;
  email: string;
  name: string;
};

export type ConsumeAuthTokenResult =
  | { ok: true; data: ConsumedAuthToken }
  | { ok: false; error: string };

// Kiểm tra và đánh dấu token đã dùng trong transaction. Token chỉ dùng được một lần
// và phải còn hạn. Gọi bên trong transaction cùng với thao tác nghiệp vụ.
export async function consumeAuthToken(
  tx: Prisma.TransactionClient,
  type: AuthTokenType,
  token: string,
  now: Date = new Date(),
): Promise<ConsumeAuthTokenResult> {
  const trimmed = token.trim();
  if (!trimmed) {
    return { ok: false, error: "Liên kết không hợp lệ hoặc đã được sử dụng." };
  }

  const record = await tx.authToken.findUnique({
    where: { tokenHash: hashAuthToken(trimmed) },
    include: {
      user: { select: { id: true, email: true, name: true } },
    },
  });

  if (!record || record.type !== type || record.usedAt) {
    return { ok: false, error: "Liên kết không hợp lệ hoặc đã được sử dụng." };
  }

  if (record.expiresAt <= now) {
    return {
      ok: false,
      error: "Liên kết đã hết hạn. Vui lòng yêu cầu gửi lại.",
    };
  }

  // Đánh dấu đã dùng có điều kiện để hai request đồng thời không cùng dùng một token.
  const updated = await tx.authToken.updateMany({
    where: { id: record.id, usedAt: null },
    data: { usedAt: now },
  });
  if (updated.count === 0) {
    return { ok: false, error: "Liên kết không hợp lệ hoặc đã được sử dụng." };
  }

  return {
    ok: true,
    data: {
      tokenId: record.id,
      userId: record.userId,
      email: record.user.email,
      name: record.user.name,
    },
  };
}
