import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getDb } from "./prisma";

const COOKIE_NAME = "session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 ngày

// Trong database chỉ lưu hash của token. Nếu database bị lộ, kẻ tấn công
// không dùng được các hash này để đăng nhập thay người dùng.
function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await getDb().session.create({
    data: { tokenHash: hashToken(token), userId, expiresAt },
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
          lastViewedOrdersAt: true,
        },
      },
    },
  });
  if (!session) return null;

  if (session.expiresAt <= new Date()) {
    await db.session.deleteMany({ where: { id: session.id } });
    return null;
  }

  return session.user;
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
