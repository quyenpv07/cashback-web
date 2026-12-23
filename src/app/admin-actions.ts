"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { transitionOrder } from "@/lib/order-state";
import { getDb } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { transitionWithdrawal } from "@/lib/withdrawal-state";

// Mọi action admin kiểm tra quyền ở server, không tin vào việc nút bị ẩn trên giao diện.
async function assertAdmin(): Promise<void> {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    throw new Error("Không có quyền thực hiện thao tác này.");
  }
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

export async function reviewOrderAction(formData: FormData): Promise<void> {
  await assertAdmin();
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
    await transitionOrder(tx, order, parsed.data.to);
  });

  revalidatePath("/admin");
  revalidatePath("/don-hang");
  revalidatePath("/thu-chi");
  revalidatePath("/");
}

const withdrawalSchema = z.object({
  id: z.string().min(1),
  to: z.enum(["PAID", "REJECTED"]),
});

export async function reviewWithdrawalAction(formData: FormData): Promise<void> {
  await assertAdmin();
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
    await transitionWithdrawal(tx, withdrawal, parsed.data.to);
  });

  revalidatePath("/admin");
  revalidatePath("/rut-tien");
  revalidatePath("/thu-chi");
  revalidatePath("/");
}
