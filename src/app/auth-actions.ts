"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { checkBetaInvite, getBetaInviteCode } from "@/lib/beta";
import { CURRENT_TERMS_VERSION } from "@/lib/legal";
import { getDb } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/password";
import {
  createSession,
  destroySession,
  getCurrentSessionId,
  getCurrentUser,
  getSessionRequestMeta,
} from "@/lib/session";
import { createRateLimiter } from "@/lib/rate-limit";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  type ActionState,
} from "@/lib/validation";
import { consumeAuthToken, createAuthToken } from "@/lib/auth-tokens";
import {
  buildAppLink,
  passwordChangedAlertContent,
  passwordResetEmailContent,
  sendMail,
  verificationEmailContent,
} from "@/lib/mailer";
import { errorMessage, logger } from "@/lib/logger";
import { recordAudit } from "@/lib/audit";
import { formatDateTime } from "@/lib/format";
import {
  extendWithdrawalLock,
  PASSWORD_CHANGE_COOLDOWN_HOURS,
} from "@/lib/fraud-rules";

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

  // Xác thực email là bắt buộc mềm: vẫn cho đăng nhập và tạo link ngay.
  try {
    const { token } = await createAuthToken(db, {
      userId,
      type: "VERIFY_EMAIL",
    });
    const link = buildAppLink(`/xac-thuc-email?token=${token}`);
    const content = verificationEmailContent({ name, link });
    await sendMail({ to: email, ...content });
  } catch (error) {
    logger.error("verification_email_failed", { error: errorMessage(error) });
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

  if (user.status !== "ACTIVE") {
    return {
      error:
        user.status === "SUSPENDED"
          ? "Tài khoản của bạn đang bị tạm ngưng. Vui lòng liên hệ hỗ trợ."
          : "Tài khoản của bạn đang bị khóa. Vui lòng liên hệ hỗ trợ.",
    };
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

// ---- Gửi lại email xác thực ----

const resendLimiter = createRateLimiter({
  limit: 3,
  windowMs: 60 * 60 * 1000,
});

export type SimpleActionState = {
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  needsLogin?: boolean;
};

export async function resendVerificationEmailAction(
  _prevState: SimpleActionState,
  formData: FormData,
): Promise<SimpleActionState> {
  // Dùng chung cho trang /rut-tien, /bao-mat (đã đăng nhập) và /xac-thuc-email (có thể chưa đăng nhập).
  const currentUser = await getCurrentUser();

  let userId: string | null = currentUser?.id ?? null;
  let email = currentUser?.email ?? "";
  const meta = await getSessionRequestMeta();

  if (!userId) {
    const parsed = forgotPasswordSchema.safeParse({
      email: formData.get("email"),
    });
    if (!parsed.success) {
      return { fieldErrors: parsed.error.flatten().fieldErrors };
    }
    email = parsed.data.email;
    const user = await getDb().user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (!user) {
      // Không tiết lộ email có tồn tại hay không.
      return {
        message:
          "Nếu email này đã đăng ký, hệ thống đã gửi liên kết xác thực. Vui lòng kiểm tra hộp thư.",
      };
    }
    userId = user.id;
  }

  const ipKey = `resend-ip:${meta.ipAddress ?? "unknown"}`;
  const userKey = `resend-user:${userId}`;
  if (
    !resendLimiter.check(ipKey).allowed ||
    !resendLimiter.check(userKey).allowed
  ) {
    return {
      error:
        "Bạn đã yêu cầu gửi lại email xác thực quá nhiều lần. Vui lòng thử lại sau ít phút.",
    };
  }

  try {
    const db = getDb();
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true, emailVerifiedAt: true },
    });
    if (!user) {
      return {
        message:
          "Nếu email này đã đăng ký, hệ thống đã gửi liên kết xác thực. Vui lòng kiểm tra hộp thư.",
      };
    }
    if (user.emailVerifiedAt) {
      return { message: "Email của bạn đã được xác thực." };
    }
    const { token } = await createAuthToken(db, {
      userId,
      type: "VERIFY_EMAIL",
    });
    const link = buildAppLink(`/xac-thuc-email?token=${token}`);
    const content = verificationEmailContent({ name: user.name, link });
    await sendMail({ to: user.email, ...content });
  } catch (error) {
    logger.error("verification_email_failed", { error: errorMessage(error) });
    return { error: "Không gửi được email xác thực. Vui lòng thử lại sau." };
  }

  return {
    message: "Đã gửi email xác thực. Vui lòng kiểm tra hộp thư (kể cả thư rác).",
  };
}

// ---- Quên mật khẩu / Đặt lại mật khẩu ----

const forgotIpLimiter = createRateLimiter({
  limit: 5,
  windowMs: 60 * 60 * 1000,
});
const forgotEmailLimiter = createRateLimiter({
  limit: 3,
  windowMs: 60 * 60 * 1000,
});

const GENERIC_FORGOT_MESSAGE =
  "Nếu email này đã đăng ký, hệ thống đã gửi liên kết đặt lại mật khẩu. Vui lòng kiểm tra hộp thư.";

export async function forgotPasswordAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
  });
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const email = parsed.data.email;

  // Giới hạn theo IP + email nhưng vẫn trả thông báo chung để tránh dò email.
  const meta = await getSessionRequestMeta();
  const ipAllowed = forgotIpLimiter.check(`forgot-ip:${meta.ipAddress ?? "unknown"}`).allowed;
  const emailAllowed = forgotEmailLimiter.check(`forgot-email:${email}`).allowed;

  if (ipAllowed && emailAllowed) {
    try {
      const db = getDb();
      const user = await db.user.findUnique({
        where: { email },
        select: { id: true, name: true, email: true, status: true },
      });
      if (user && user.status === "ACTIVE") {
        const { token } = await createAuthToken(db, {
          userId: user.id,
          type: "RESET_PASSWORD",
        });
        const link = buildAppLink(`/dat-lai-mat-khau?token=${token}`);
        const content = passwordResetEmailContent({ name: user.name, link });
        await sendMail({ to: user.email, ...content });
      }
    } catch (error) {
      logger.error("password_reset_email_failed", {
        error: errorMessage(error),
      });
    }
  }

  return { message: GENERIC_FORGOT_MESSAGE };
}

export type ResetPasswordState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  done?: boolean;
};

export async function resetPasswordAction(
  _prevState: ResetPasswordState,
  formData: FormData,
): Promise<ResetPasswordState> {
  const parsed = resetPasswordSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const { token, password } = parsed.data;
  const passwordHash = await hashPassword(password);
  const now = new Date();
  const lockUntil = new Date(
    now.getTime() + PASSWORD_CHANGE_COOLDOWN_HOURS * 60 * 60 * 1000,
  );

  const result = await getDb().$transaction(async (tx) => {
    const consumed = await consumeAuthToken(tx, "RESET_PASSWORD", token, now);
    if (!consumed.ok) return { ok: false as const, error: consumed.error };

    const user = await tx.user.findUnique({
      where: { id: consumed.data.userId },
      select: { withdrawalLockedUntil: true, name: true, email: true },
    });
    if (!user) {
      return { ok: false as const, error: "Không tìm thấy tài khoản." };
    }

    await tx.user.update({
      where: { id: consumed.data.userId },
      data: {
        passwordHash,
        passwordChangedAt: now,
        withdrawalLockedUntil: extendWithdrawalLock(
          user.withdrawalLockedUntil,
          lockUntil,
        ),
      },
    });

    await tx.session.deleteMany({ where: { userId: consumed.data.userId } });

    await recordAudit(
      {
        actorId: consumed.data.userId,
        action: "PASSWORD_RESET_COMPLETED",
        targetType: "User",
        targetId: consumed.data.userId,
        metadata: { withdrawalLockedUntil: lockUntil.toISOString() },
      },
      tx,
    );

    return { ok: true as const, email: user.email, name: user.name };
  });

  if (!result.ok) {
    return { error: result.error };
  }

  try {
    const content = passwordChangedAlertContent({
      name: result.name,
      timeText: formatDateTime(now),
    });
    await sendMail({ to: result.email, ...content });
  } catch (error) {
    logger.error("password_changed_alert_failed", {
      error: errorMessage(error),
    });
  }

  return { done: true };
}

// ---- Đổi mật khẩu khi đã đăng nhập (/bao-mat) ----

export type ChangePasswordState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  message?: string;
  needsLogin?: boolean;
};

export async function changePasswordAction(
  _prevState: ChangePasswordState,
  formData: FormData,
): Promise<ChangePasswordState> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "Vui lòng đăng nhập lại.", needsLogin: true };
  }

  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const db = getDb();
  const full = await db.user.findUnique({
    where: { id: user.id },
    select: { passwordHash: true, withdrawalLockedUntil: true, name: true, email: true },
  });
  if (!full) {
    return { error: "Không tìm thấy tài khoản." };
  }

  const currentOk = await verifyPassword(
    parsed.data.currentPassword,
    full.passwordHash,
  );
  if (!currentOk) {
    return {
      fieldErrors: { currentPassword: ["Mật khẩu hiện tại không đúng."] },
    };
  }

  const passwordHash = await hashPassword(parsed.data.newPassword);
  const now = new Date();
  const lockUntil = new Date(
    now.getTime() + PASSWORD_CHANGE_COOLDOWN_HOURS * 60 * 60 * 1000,
  );
  const sessionId = await getCurrentSessionId();

  await db.$transaction(async (tx) => {
    const fresh = await tx.user.findUnique({
      where: { id: user.id },
      select: { withdrawalLockedUntil: true },
    });

    await tx.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        passwordChangedAt: now,
        withdrawalLockedUntil: extendWithdrawalLock(
          fresh?.withdrawalLockedUntil ?? full.withdrawalLockedUntil,
          lockUntil,
        ),
      },
    });

    // Giữ phiên hiện tại, đăng xuất mọi phiên khác.
    await tx.session.deleteMany({
      where: {
        userId: user.id,
        ...(sessionId ? { id: { not: sessionId } } : {}),
      },
    });

    await recordAudit(
      {
        actorId: user.id,
        action: "PASSWORD_CHANGED",
        targetType: "User",
        targetId: user.id,
        metadata: { withdrawalLockedUntil: lockUntil.toISOString() },
      },
      tx,
    );
  });

  try {
    const content = passwordChangedAlertContent({
      name: full.name,
      timeText: formatDateTime(now),
    });
    await sendMail({ to: full.email, ...content });
  } catch (error) {
    logger.error("password_changed_alert_failed", {
      error: errorMessage(error),
    });
  }

  return {
    message:
      "Đã đổi mật khẩu. Các thiết bị khác đã bị đăng xuất và chức năng rút tiền tạm khóa 24 giờ.",
  };
}

// ---- Đăng xuất tất cả thiết bị khác (/bao-mat) ----

export type RevokeSessionsState = {
  error?: string;
  message?: string;
  needsLogin?: boolean;
};

export async function revokeOtherSessionsAction(
  prevState?: RevokeSessionsState,
): Promise<RevokeSessionsState> {
  void prevState;
  const user = await getCurrentUser();
  if (!user) {
    return { error: "Vui lòng đăng nhập lại.", needsLogin: true };
  }

  const sessionId = await getCurrentSessionId();
  const db = getDb();

  const result = await db.session.deleteMany({
    where: {
      userId: user.id,
      ...(sessionId ? { id: { not: sessionId } } : {}),
    },
  });

  await recordAudit({
    actorId: user.id,
    action: "SESSIONS_REVOKED",
    targetType: "User",
    targetId: user.id,
    metadata: { revokedCount: result.count },
  });

  return {
    message:
      result.count > 0
        ? `Đã đăng xuất ${result.count} thiết bị khác.`
        : "Không có thiết bị nào khác đang đăng nhập.",
  };
}

// Trang /xac-thuc-email gọi action này để xác thực token (dùng chung logic thuần).
export async function verifyEmailTokenAction(token: string): Promise<{
  ok: boolean;
  error?: string;
  alreadyVerified?: boolean;
}> {
  const trimmed = token.trim();
  if (!trimmed) {
    return { ok: false, error: "Liên kết xác thực không hợp lệ." };
  }

  const now = new Date();
  const db = getDb();

  const result = await db.$transaction(async (tx) => {
    const consumed = await consumeAuthToken(tx, "VERIFY_EMAIL", trimmed, now);
    if (!consumed.ok) return { ok: false as const, error: consumed.error };

    const user = await tx.user.findUnique({
      where: { id: consumed.data.userId },
      select: { emailVerifiedAt: true },
    });
    if (user?.emailVerifiedAt) {
      return { ok: true as const, alreadyVerified: true };
    }

    await tx.user.update({
      where: { id: consumed.data.userId },
      data: { emailVerifiedAt: now },
    });

    await recordAudit(
      {
        actorId: consumed.data.userId,
        action: "EMAIL_VERIFIED",
        targetType: "User",
        targetId: consumed.data.userId,
      },
      tx,
    );

    return { ok: true as const, alreadyVerified: false };
  });

  if (result.ok) {
    revalidatePath("/bao-mat");
    revalidatePath("/rut-tien");
  }

  return result;
}

// Dùng cho redirect sau khi xác thực email (giữ lại để trang có thể gọi trực tiếp).
export async function verifyEmailAndRedirect(token: string): Promise<void> {
  await verifyEmailTokenAction(token);
  redirect("/bao-mat");
}
