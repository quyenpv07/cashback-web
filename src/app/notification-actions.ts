"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";

// Đánh dấu một thông báo đã đọc. Chỉ tác động lên thông báo của chính người dùng.
export async function markNotificationReadAction(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;

  const id = formData.get("id");
  if (typeof id !== "string" || !id) return;

  await getDb().notification.updateMany({
    where: { id, userId: user.id, readAt: null },
    data: { readAt: new Date() },
  });

  revalidatePath("/thong-bao");
  revalidatePath("/", "layout");
}

// Đánh dấu tất cả thông báo chưa đọc của người dùng là đã đọc.
export async function markAllNotificationsReadAction(): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;

  await getDb().notification.updateMany({
    where: { userId: user.id, readAt: null },
    data: { readAt: new Date() },
  });

  revalidatePath("/thong-bao");
  revalidatePath("/", "layout");
}
