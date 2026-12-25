"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { recordAudit } from "@/lib/audit";
import { syncSystemOrders } from "@/lib/order-sync";
import { transitionOrder } from "@/lib/order-state";
import { getDb } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { transitionWithdrawal } from "@/lib/withdrawal-state";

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
