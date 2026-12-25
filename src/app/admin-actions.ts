"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { recordAudit } from "@/lib/audit";
import { syncSystemOrders } from "@/lib/order-sync";
import { transitionOrder } from "@/lib/order-state";
import { getDb } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { transitionWithdrawal } from "@/lib/withdrawal-state";
import { createAuthToken } from "@/lib/auth-tokens";
import {
  buildAppLink,
  emailRecoveredAlertContent,
  passwordResetEmailContent,
  sendMail,
} from "@/lib/mailer";
import { errorMessage, logger } from "@/lib/logger";
import { formatDateTime } from "@/lib/format";

// Mọi action admin kiểm tra quyền ở server, không tin vào việc nút bị ẩn trên giao diện.
async function assertAdmin(): Promise<{ id: string }> {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    throw new Error("Không có quyền thực hiện thao tác này.");
  }
  return { id: user.id };
}

function isSerializationFailure(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2034"
  );
}

const MAX_ATTEMPTS = 3;

// Transaction Serializable: hai admin bấm cùng lúc thì một bên thấy trạng thái đã đổi
// (thử lại sẽ đọc trạng thái mới và không làm gì), không ghi sổ cái hai lần.
async function serializable<T>(
  fn: (tx: Parameters<Parameters<ReturnType<typeof getDb>["$transaction"]>[0]>[0]) => Promise<T>,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await getDb().$transaction(fn, { isolationLevel: "Serializable" });
    } catch (error) {
      if (isSerializationFailure(error) && attempt < MAX_ATTEMPTS) continue;
      throw error;
    }
  }
}

const orderSchema = z.object({
  id: z.string().min(1),
  to: z.enum(["APPROVED", "REJECTED", "PAID"]),
});

const ORDER_AUDIT_ACTIONS = {
  APPROVED: "ORDER_APPROVED",
  PAID: "ORDER_PAID",
  REJECTED: "ORDER_REJECTED",
} as const;

export async function reviewOrderAction(formData: FormData): Promise<void> {
  const admin = await assertAdmin();
  const parsed = orderSchema.safeParse({
    id: formData.get("id"),
    to: formData.get("to"),
  });
  if (!parsed.success) return;

  await serializable(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: parsed.data.id },
      select: { id: true, userId: true, status: true, cashbackAmount: true },
    });
    if (!order) return;
    // Bước không hợp lệ (ví dụ đơn đã xử lý bởi admin khác) sẽ bị máy trạng thái bỏ qua.
    const changed = await transitionOrder(tx, order, parsed.data.to);
    if (changed) {
      await recordAudit(
        {
          actorId: admin.id,
          action: ORDER_AUDIT_ACTIONS[parsed.data.to],
          targetType: "Order",
          targetId: order.id,
          metadata: { userId: order.userId, to: parsed.data.to },
        },
        tx,
      );
    }
  });

  revalidatePath("/admin");
  revalidatePath("/don-hang");
  revalidatePath("/thu-chi");
  revalidatePath("/thong-bao");
  revalidatePath("/");
}

const withdrawalSchema = z.object({
  id: z.string().min(1),
  to: z.enum(["PAID", "REJECTED"]),
});

const WITHDRAWAL_AUDIT_ACTIONS = {
  PAID: "WITHDRAWAL_PAID",
  REJECTED: "WITHDRAWAL_REJECTED",
} as const;

export async function reviewWithdrawalAction(formData: FormData): Promise<void> {
  const admin = await assertAdmin();
  const parsed = withdrawalSchema.safeParse({
    id: formData.get("id"),
    to: formData.get("to"),
  });
  if (!parsed.success) return;

  await serializable(async (tx) => {
    const withdrawal = await tx.withdrawal.findUnique({
      where: { id: parsed.data.id },
      select: { id: true, userId: true, amount: true, status: true },
    });
    if (!withdrawal) return;
    const changed = await transitionWithdrawal(tx, withdrawal, parsed.data.to);
    if (changed) {
      await recordAudit(
        {
          actorId: admin.id,
          action: WITHDRAWAL_AUDIT_ACTIONS[parsed.data.to],
          targetType: "Withdrawal",
          targetId: withdrawal.id,
          metadata: {
            userId: withdrawal.userId,
            amount: withdrawal.amount,
            to: parsed.data.to,
          },
        },
        tx,
      );
    }
  });

  revalidatePath("/admin");
  revalidatePath("/rut-tien");
  revalidatePath("/thu-chi");
  revalidatePath("/thong-bao");
  revalidatePath("/");
}

const fraudAlertSchema = z.object({
  id: z.string().min(1),
});

export async function resolveFraudAlertAction(formData: FormData): Promise<void> {
  const admin = await assertAdmin();
  const parsed = fraudAlertSchema.safeParse({ id: formData.get("id") });
  if (!parsed.success) return;

  await serializable(async (tx) => {
    const alert = await tx.fraudAlert.findUnique({
      where: { id: parsed.data.id },
      select: { id: true, status: true },
    });
    if (!alert || alert.status !== "OPEN") return;

    await tx.fraudAlert.update({
      where: { id: alert.id },
      data: {
        status: "RESOLVED",
        resolvedAt: new Date(),
        resolvedBy: admin.id,
      },
    });
    await recordAudit(
      {
        actorId: admin.id,
        action: "FRAUD_ALERT_RESOLVED",
        targetType: "FraudAlert",
        targetId: alert.id,
      },
      tx,
    );
  });

  revalidatePath("/admin");
}

export type AdminSyncOrdersState = {
  error?: string;
  imported?: number;
  updated?: number;
  skipped?: number;
  flagged?: number;
  total?: number;
  provider?: string;
};

// Đồng bộ đơn toàn hệ thống từ trang Admin. Kiểm tra quyền admin ở server.
export async function adminSyncOrdersAction(): Promise<AdminSyncOrdersState> {
  const admin = await assertAdmin();

  const result = await syncSystemOrders({
    triggeredBy: "ADMIN",
    actorId: admin.id,
  });
  if (!result.ok) {
    return { error: result.error };
  }

  revalidatePath("/admin");
  revalidatePath("/don-hang");
  revalidatePath("/thu-chi");
  revalidatePath("/thong-bao");
  revalidatePath("/");

  return {
    provider: result.provider,
    imported: result.imported,
    updated: result.updated,
    skipped: result.skipped,
    flagged: result.flagged,
    total: result.total,
  };
}

// ---- Quản lý người dùng: khóa / mở khóa tài khoản ----

const userActionSchema = z.object({
  id: z.string().min(1),
  reason: z
    .string()
    .trim()
    .min(3, "Vui lòng nhập lý do (ít nhất 3 ký tự).")
    .max(500, "Lý do tối đa 500 ký tự."),
});

export type AdminUserActionState = {
  error?: string;
  message?: string;
};

export async function lockUserAction(
  _prevState: AdminUserActionState,
  formData: FormData,
): Promise<AdminUserActionState> {
  const admin = await assertAdmin();
  const parsed = userActionSchema.safeParse({
    id: formData.get("id"),
    reason: formData.get("reason"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ." };
  }

  const db = getDb();
  const target = await db.user.findUnique({
    where: { id: parsed.data.id },
    select: { id: true, role: true, status: true, email: true },
  });
  if (!target) return { error: "Không tìm thấy người dùng." };
  if (target.id === admin.id) {
    return { error: "Bạn không thể tự khóa tài khoản của mình." };
  }
  if (target.role === "ADMIN") {
    return { error: "Không thể khóa tài khoản quản trị viên khác." };
  }
  if (target.status === "LOCKED") {
    return { message: "Tài khoản này đã bị khóa." };
  }

  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: target.id },
      data: { status: "LOCKED", lockedReason: parsed.data.reason },
    });
    await tx.session.deleteMany({ where: { userId: target.id } });
    await recordAudit(
      {
        actorId: admin.id,
        action: "ADMIN_USER_LOCKED",
        targetType: "User",
        targetId: target.id,
        metadata: { email: target.email, reason: parsed.data.reason },
      },
      tx,
    );
  });

  revalidatePath("/admin");
  return { message: "Đã khóa tài khoản và đăng xuất mọi phiên đăng nhập." };
}

export async function unlockUserAction(
  _prevState: AdminUserActionState,
  formData: FormData,
): Promise<AdminUserActionState> {
  const admin = await assertAdmin();
  const parsed = userActionSchema.safeParse({
    id: formData.get("id"),
    reason: formData.get("reason"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ." };
  }

  const db = getDb();
  const target = await db.user.findUnique({
    where: { id: parsed.data.id },
    select: { id: true, status: true, email: true },
  });
  if (!target) return { error: "Không tìm thấy người dùng." };
  if (target.status === "ACTIVE") {
    return { message: "Tài khoản này đang hoạt động bình thường." };
  }

  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: target.id },
      data: { status: "ACTIVE", lockedReason: null },
    });
    await recordAudit(
      {
        actorId: admin.id,
        action: "ADMIN_USER_UNLOCKED",
        targetType: "User",
        targetId: target.id,
        metadata: { email: target.email, reason: parsed.data.reason },
      },
      tx,
    );
  });

  revalidatePath("/admin");
  return { message: "Đã mở khóa tài khoản." };
}

// ---- Khôi phục email thủ công (manual KYC recovery) ----

const emailRecoverySchema = z.object({
  id: z.string().min(1),
  newEmail: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Email mới không hợp lệ.")),
  reason: z
    .string()
    .trim()
    .min(3, "Vui lòng nhập lý do / mã ticket (ít nhất 3 ký tự).")
    .max(500, "Lý do tối đa 500 ký tự."),
});

export async function recoverUserEmailAction(
  _prevState: AdminUserActionState,
  formData: FormData,
): Promise<AdminUserActionState> {
  const admin = await assertAdmin();
  const parsed = emailRecoverySchema.safeParse({
    id: formData.get("id"),
    newEmail: formData.get("newEmail"),
    reason: formData.get("reason"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ." };
  }

  const db = getDb();
  const target = await db.user.findUnique({
    where: { id: parsed.data.id },
    select: { id: true, email: true, name: true, status: true },
  });
  if (!target) return { error: "Không tìm thấy người dùng." };
  if (target.email === parsed.data.newEmail) {
    return { error: "Email mới phải khác email hiện tại." };
  }

  const existing = await db.user.findUnique({
    where: { email: parsed.data.newEmail },
    select: { id: true },
  });
  if (existing) {
    return { error: "Email mới đã được sử dụng bởi tài khoản khác." };
  }

  const now = new Date();
  const lockUntil = new Date(now.getTime() + 48 * 60 * 60 * 1000);
  const oldEmail = target.email;

  let resetToken: string;
  try {
    resetToken = await db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: target.id },
        data: {
          email: parsed.data.newEmail,
          emailVerifiedAt: null,
          withdrawalLockedUntil: lockUntil,
        },
      });

      await tx.session.deleteMany({ where: { userId: target.id } });

      const { token } = await createAuthToken(tx, {
        userId: target.id,
        type: "RESET_PASSWORD",
        now,
      });

      await recordAudit(
        {
          actorId: admin.id,
          action: "ADMIN_EMAIL_RECOVERED",
          targetType: "User",
          targetId: target.id,
          metadata: {
            oldEmail,
            newEmail: parsed.data.newEmail,
            reason: parsed.data.reason,
          },
        },
        tx,
      );

      return token;
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { error: "Email mới đã được sử dụng bởi tài khoản khác." };
    }
    throw error;
  }

  const resetLink = buildAppLink(`/dat-lai-mat-khau?token=${resetToken}`);

  // Gửi email đặt lại mật khẩu tới email mới.
  try {
    const content = passwordResetEmailContent({
      name: target.name,
      link: resetLink,
    });
    await sendMail({ to: parsed.data.newEmail, ...content });
  } catch (error) {
    logger.error("email_recovery_reset_mail_failed", {
      error: errorMessage(error),
    });
  }

  // Cảnh báo tới email cũ.
  try {
    const content = emailRecoveredAlertContent({
      name: target.name,
      newEmail: parsed.data.newEmail,
      timeText: formatDateTime(now),
    });
    await sendMail({ to: oldEmail, ...content });
  } catch (error) {
    logger.error("email_recovery_alert_mail_failed", {
      error: errorMessage(error),
    });
  }

  revalidatePath("/admin");
  return {
    message: `Đã đổi email sang ${parsed.data.newEmail}, thu hồi mọi phiên đăng nhập, khóa rút tiền 48 giờ và gửi liên kết đặt lại mật khẩu.`,
  };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}
