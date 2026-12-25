import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "./prisma";

// Nhật ký thao tác chỉ-thêm. Ghi trong cùng transaction với thao tác được ghi
// để không bao giờ có chuyện đổi trạng thái mà thiếu nhật ký (và ngược lại).

type Db = Prisma.TransactionClient | ReturnType<typeof getDb>;

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  ORDER_APPROVED: "Duyệt đơn hàng",
  ORDER_PAID: "Đánh dấu đơn đã chi trả",
  ORDER_REJECTED: "Từ chối đơn hàng",
  WITHDRAWAL_PAID: "Xác nhận đã chuyển khoản",
  WITHDRAWAL_REJECTED: "Từ chối yêu cầu rút tiền",
  FRAUD_ALERT_RESOLVED: "Đã xử lý cảnh báo gian lận",
  ORDERS_SYNCED: "Đồng bộ đơn hàng",
  ORDERS_SYNC_FAILED: "Đồng bộ đơn hàng thất bại",
  EMAIL_VERIFIED: "Xác thực email",
  PASSWORD_CHANGED: "Đổi mật khẩu",
  PASSWORD_RESET_COMPLETED: "Đặt lại mật khẩu",
  SESSIONS_REVOKED: "Đăng xuất thiết bị khác",
  ADMIN_USER_LOCKED: "Khóa tài khoản người dùng",
  ADMIN_USER_UNLOCKED: "Mở khóa tài khoản người dùng",
  ADMIN_EMAIL_RECOVERED: "Khôi phục email thủ công",
};

export function auditActionLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action] ?? action;
}

export type AuditInput = {
  actorId?: string | null;
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
};

export async function recordAudit(
  input: AuditInput,
  db: Db = getDb(),
): Promise<void> {
  await db.auditLog.create({
    data: {
      actorId: input.actorId ?? null,
      action: input.action,
      targetType: input.targetType ?? null,
      targetId: input.targetId ?? null,
      metadata: (input.metadata ?? undefined) as
        | Prisma.InputJsonValue
        | undefined,
    },
  });
}
