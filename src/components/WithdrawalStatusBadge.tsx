import type { WithdrawalStatus } from "@/generated/prisma/enums";

export const WITHDRAWAL_STATUS_LABELS: Record<WithdrawalStatus, string> = {
  PENDING: "Chờ duyệt",
  PAID: "Đã chuyển khoản",
  REJECTED: "Bị từ chối",
};

const WITHDRAWAL_STATUS_STYLES: Record<WithdrawalStatus, string> = {
  PENDING: "bg-[#FEF3C7] text-[#92400E]",
  PAID: "bg-[#DCFCE7] text-[#166534]",
  REJECTED: "bg-[#FEE2E2] text-[#B91C1C]",
};

export function WithdrawalStatusBadge({
  status,
}: {
  status: WithdrawalStatus;
}) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ${WITHDRAWAL_STATUS_STYLES[status]}`}
    >
      {WITHDRAWAL_STATUS_LABELS[status]}
    </span>
  );
}
