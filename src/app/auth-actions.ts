"use server";

import { redirect } from "next/navigation";
import { checkBetaInvite, getBetaInviteCode } from "@/lib/beta";
import { CURRENT_TERMS_VERSION } from "@/lib/legal";
import { getDb } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/password";
import { createSession, destroySession } from "@/lib/session";
import { createRateLimiter } from "@/lib/rate-limit";
import { loginSchema, registerSchema, type ActionState } from "@/lib/validation";

// Giới hạn thử đăng nhập theo email để chặn dò mật khẩu.
const loginRateLimiter = createRateLimiter({
  limit: 10,
  windowMs: 15 * 60 * 1000,
});

export async function registerAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    termsAccepted: formData.get("termsAccepted"),
    inviteCode: formData.get("inviteCode"),
  });

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const { name, email, password, inviteCode } = parsed.data;

  // Chế độ beta kín: kiểm tra mã mời ở server, không tin vào việc ô nhập bị ẩn.
  const betaCheck = checkBetaInvite(inviteCode, getBetaInviteCode());
  if (!betaCheck.ok) {
    return { fieldErrors: { inviteCode: [betaCheck.error] } };
  }

  const db = getDb();

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    return { error: "Email này đã được đăng ký." };
  }

  const passwordHash = await hashPassword(password);

  let userId: string;
  try {
    const user = await db.user.create({
      data: {
        name,
        email,
        passwordHash,
        termsAcceptedAt: new Date(),
        termsVersion: CURRENT_TERMS_VERSION,
      },
      select: { id: true },
    });
    userId = user.id;
  } catch (error) {
    // Hai người đăng ký cùng email gần như đồng thời: database chặn bằng ràng buộc unique.
    if (isUniqueViolation(error)) {
      return { error: "Email này đã được đăng ký." };
    }
    throw error;
  }

  await createSession(userId);
  redirect("/");
}

export async function loginAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const { email, password } = parsed.data;

  if (!loginRateLimiter.check(email).allowed) {
    return {
      error: "Bạn thử đăng nhập quá nhiều lần. Vui lòng thử lại sau ít phút.",
    };
  }

  const user = await getDb().user.findUnique({ where: { email } });

  // Không nói rõ sai email hay sai mật khẩu, để tránh dò email đã đăng ký.
  const ok = user ? await verifyPassword(password, user.passwordHash) : false;
  if (!user || !ok) {
    return { error: "Email hoặc mật khẩu không đúng." };
  }

  loginRateLimiter.reset(email);
  await createSession(user.id);
  redirect("/");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/");
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}
