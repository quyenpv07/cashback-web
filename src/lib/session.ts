import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getDb } from "./prisma";

const COOKIE_NAME = "session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 ngày
// Chỉ cập nhật lastUsedAt tối đa 10 phút một lần để tránh ghi database quá nhiều.
const LAST_USED_THROTTLE_MS = 10 * 60 * 1000;
const MAX_USER_AGENT_LENGTH = 500;

// Trong database chỉ lưu hash của token. Nếu database bị lộ, kẻ tấn công
// không dùng được các hash này để đăng nhập thay người dùng.
function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export type SessionRequestMeta = {
  ipAddress: string | null;
  userAgent: string | null;
};

// Lấy IP và trình duyệt từ request hiện tại (dùng khi tạo phiên và hiển thị danh sách phiên).
export async function getSessionRequestMeta(): Promise<SessionRequestMeta> {
  try {
    const headerStore = await headers();
    const forwarded = headerStore.get("x-forwarded-for");
    const realIp = headerStore.get("x-real-ip");
    const ip =
      forwarded?.split(",")[0]?.trim() || realIp?.trim() || null;
    const ua = headerStore.get("user-agent")?.trim() || null;
    return {
      ipAddress: ip ? ip.slice(0, 100) : null,
      userAgent: ua ? ua.slice(0, MAX_USER_AGENT_LENGTH) : null,
    };
  } catch {
    // Ngoài phạm vi request (ví dụ script) thì không có thông tin request.
    return { ipAddress: null, userAgent: null };
  }
}

export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  const meta = await getSessionRequestMeta();

  await getDb().session.create({
    data: {
      tokenHash: hashToken(token),
      userId,
      expiresAt,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true, // JavaScript trong trình duyệt không đọc được cookie
    sameSite: "lax", // giảm nguy cơ bị lợi dụng từ trang khác (CSRF)
    secure: process.env.NODE_ENV === "production", // chỉ gửi qua HTTPS khi chạy thật
    path: "/",
    expires: expiresAt,
  });
}

// Lấy id phiên hiện tại (nếu có) để đánh dấu phiên hiện tại và giữ lại khi đăng xuất thiết bị khác.
export async function getCurrentSessionId(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  const session = await getDb().session.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { id: true },
  });
  return session?.id ?? null;
}

// cache() của React: trong cùng một request, gọi nhiều lần chỉ truy vấn database một lần.
export const getCurrentUser = cache(async () => {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;

  const db = getDb();
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          status: true,
          emailVerifiedAt: true,
          passwordChangedAt: true,
          withdrawalLockedUntil: true,
          lastViewedOrdersAt: true,
        },
      },
    },
  });
  if (!session) return null;

  const now = new Date();
  if (session.expiresAt <= now) {
    await db.session.deleteMany({ where: { id: session.id } });
    return null;
  }

  // Tài khoản bị khóa / tạm ngưng thì không được sử dụng phiên đăng nhập.
  if (session.user.status !== "ACTIVE") {
    await db.session.deleteMany({ where: { id: session.id } });
    return null;
  }

  // Cập nhật thời điểm sử dụng gần nhất, tối đa 10 phút một lần.
  if (now.getTime() - session.lastUsedAt.getTime() > LAST_USED_THROTTLE_MS) {
    const meta = await getSessionRequestMeta();
    await db.session.updateMany({
      where: { id: session.id },
      data: {
        lastUsedAt: now,
        ...(meta.ipAddress ? { ipAddress: meta.ipAddress } : {}),
        ...(meta.userAgent ? { userAgent: meta.userAgent } : {}),
      },
    });
  }

  return { ...session.user, sessionId: session.id };
});

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;

  if (token) {
    await getDb().session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
  cookieStore.delete(COOKIE_NAME);
}

// Dùng ở các trang cần đăng nhập. Chưa đăng nhập thì chuyển sang trang đăng nhập.
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/dang-nhap");
  }
  return user;
}

// Dùng ở trang và action của admin. Chưa đăng nhập thì chuyển sang đăng nhập,
// đã đăng nhập nhưng không phải admin thì trả 404 để không lộ trang admin tồn tại.
export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "ADMIN") {
    notFound();
  }
  return user;
}
