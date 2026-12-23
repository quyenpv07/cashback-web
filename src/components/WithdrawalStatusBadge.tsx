import type { WithdrawalStatus } from "@/generated/prisma/enums";

export const WITHDRAWAL_STATUS_LABELS: Record<WithdrawalStatus, string> = {
  PENDING: "Chờ duyệt",
  PAID: "Đã chuyển khoản",
  REJECTED: "Bị từ chối",
};

const WITHDRAWAL_STATUS_STYLES: Record<WithdrawalStatus, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  PAID: "bg-green-100 text-green-800",
  REJECTED: "bg-red-100 text-red-700",
};

export function WithdrawalStatusBadge({
  status,
}: {
  status: WithdrawalStatus;
}) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${WITHDRAWAL_STATUS_STYLES[status]}`}
    >
      {WITHDRAWAL_STATUS_LABELS[status]}
    </span>
  );
}
