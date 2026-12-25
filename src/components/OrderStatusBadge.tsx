import type { OrderStatus } from "@/generated/prisma/enums";

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: "Chờ xác nhận",
  APPROVED: "Đã duyệt",
  REJECTED: "Bị từ chối",
  PAID: "Đã chi trả",
};

const ORDER_STATUS_STYLES: Record<OrderStatus, string> = {
  PENDING: "bg-[#FEF3C7] text-[#92400E]",
  APPROVED: "bg-[#DBEAFE] text-[#1E40AF]",
  REJECTED: "bg-[#FEE2E2] text-[#B91C1C]",
  PAID: "bg-[#DCFCE7] text-[#166534]",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ${ORDER_STATUS_STYLES[status]}`}
    >
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}
