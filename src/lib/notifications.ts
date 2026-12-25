import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { formatVnd } from "./format";
import { getDb } from "./prisma";

// Thông báo trong ứng dụng. Luôn tạo trong cùng transaction với thao tác nghiệp vụ
// (đổi trạng thái đơn, lệnh rút, nhập đơn mới) để không bao giờ lệch nhau.

type Db = Prisma.TransactionClient | ReturnType<typeof getDb>;

export const NOTIFICATION_TYPES = {
  ORDER_IMPORTED: "ORDER_IMPORTED",
  ORDER_APPROVED: "ORDER_APPROVED",
  ORDER_REJECTED: "ORDER_REJECTED",
  WITHDRAWAL_PAID: "WITHDRAWAL_PAID",
  WITHDRAWAL_REJECTED: "WITHDRAWAL_REJECTED",
} as const;

export type NotificationType =
  (typeof NOTIFICATION_TYPES)[keyof typeof NOTIFICATION_TYPES];

export const NOTIFICATION_TYPE_LABELS: Record<string, string> = {
  ORDER_IMPORTED: "Đơn hàng mới",
  ORDER_APPROVED: "Đơn được duyệt",
  ORDER_REJECTED: "Đơn bị từ chối",
  WITHDRAWAL_PAID: "Đã chuyển khoản",
  WITHDRAWAL_REJECTED: "Lệnh rút bị từ chối",
};

export type NotificationInput = {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  href?: string | null;
};

export async function createNotification(
  db: Db,
  input: NotificationInput,
): Promise<void> {
  await db.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body,
      href: input.href ?? null,
    },
  });
}

export function orderImportedNotification(input: {
  userId: string;
  providerOrderId: string;
  productName?: string | null;
  cashbackAmount: number;
}): NotificationInput {
  const label =
    input.productName?.trim() || `Mã đơn ${input.providerOrderId}`;
  return {
    userId: input.userId,
    type: NOTIFICATION_TYPES.ORDER_IMPORTED,
    title: "Có đơn hàng mới",
    body: `Đơn ${label} đã được ghi nhận, tiền hoàn dự kiến ${formatVnd(input.cashbackAmount)}.`,
    href: "/don-hang",
  };
}

export function orderApprovedNotification(input: {
  userId: string;
  cashbackAmount: number;
}): NotificationInput {
  return {
    userId: input.userId,
    type: NOTIFICATION_TYPES.ORDER_APPROVED,
    title: "Đơn hàng đã được duyệt",
    body: `Đơn hàng của bạn đã được duyệt, ${formatVnd(input.cashbackAmount)} tiền hoàn đã được cộng vào ví.`,
    href: "/don-hang",
  };
}

export function orderRejectedNotification(input: {
  userId: string;
  cashbackAmount: number;
}): NotificationInput {
  return {
    userId: input.userId,
    type: NOTIFICATION_TYPES.ORDER_REJECTED,
    title: "Đơn hàng bị từ chối",
    body: `Đơn hàng của bạn đã bị từ chối. Nếu tiền hoàn ${formatVnd(input.cashbackAmount)} đã được cộng, hệ thống sẽ trừ lại khỏi ví.`,
    href: "/don-hang",
  };
}

export function withdrawalPaidNotification(input: {
  userId: string;
  amount: number;
}): NotificationInput {
  return {
    userId: input.userId,
    type: NOTIFICATION_TYPES.WITHDRAWAL_PAID,
    title: "Lệnh rút tiền đã được chuyển khoản",
    body: `Yêu cầu rút ${formatVnd(input.amount)} đã được chuyển khoản tới tài khoản ngân hàng của bạn.`,
    href: "/rut-tien",
  };
}

export function withdrawalRejectedNotification(input: {
  userId: string;
  amount: number;
}): NotificationInput {
  return {
    userId: input.userId,
    type: NOTIFICATION_TYPES.WITHDRAWAL_REJECTED,
    title: "Lệnh rút tiền bị từ chối",
    body: `Yêu cầu rút ${formatVnd(input.amount)} bị từ chối, số tiền đã được hoàn lại vào số dư ví.`,
    href: "/rut-tien",
  };
}
