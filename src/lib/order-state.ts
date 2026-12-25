import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { OrderStatus } from "@/generated/prisma/enums";
import {
  createNotification,
  orderApprovedNotification,
  orderRejectedNotification,
} from "./notifications";
import { creditOrderCashback, reverseOrderCashback } from "./wallet";

// Máy trạng thái của đơn hàng. Mọi thay đổi trạng thái và việc ghi sổ cái đi kèm
// đều nằm ở đây, để không nơi nào khác tự cộng/trừ tiền hoàn.

export const ORDER_STATUS_TRANSITIONS: Record<
  OrderStatus,
  readonly OrderStatus[]
> = {
  PENDING: ["APPROVED", "REJECTED"],
  APPROVED: ["PAID", "REJECTED"],
  PAID: [],
  REJECTED: [],
};

export function canTransitionOrder(
  from: OrderStatus,
  to: OrderStatus,
): boolean {
  return ORDER_STATUS_TRANSITIONS[from].includes(to);
}

// Tìm đường đi ngắn nhất từ trạng thái hiện tại tới trạng thái đích theo đúng
// các bước hợp lệ. Không có đường đi thì trả về null.
export function orderStatusPath(
  from: OrderStatus,
  to: OrderStatus,
): OrderStatus[] | null {
  if (from === to) return [];

  const queue: { status: OrderStatus; path: OrderStatus[] }[] = [
    { status: from, path: [] },
  ];
  const visited = new Set<OrderStatus>([from]);

  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const next of ORDER_STATUS_TRANSITIONS[current.status]) {
      const path = [...current.path, next];
      if (next === to) return path;
      if (!visited.has(next)) {
        visited.add(next);
        queue.push({ status: next, path });
      }
    }
  }
  return null;
}

type OrderRow = {
  id: string;
  userId: string;
  status: OrderStatus;
  cashbackAmount: number;
};

// Chuyển một bước hợp lệ và ghi sổ cái tương ứng:
// - APPROVED: cộng hoàn tiền vào ví.
// - REJECTED: nếu đã từng cộng thì ghi dòng đảo ngược.
export async function transitionOrder(
  tx: Prisma.TransactionClient,
  order: Pick<OrderRow, "id" | "userId" | "status" | "cashbackAmount">,
  to: OrderStatus,
): Promise<boolean> {
  if (!canTransitionOrder(order.status, to)) return false;

  await tx.order.update({
    where: { id: order.id },
    data: { status: to },
  });

  if (to === "APPROVED") {
    await creditOrderCashback(tx, order);
    await createNotification(tx, orderApprovedNotification(order));
  } else if (to === "REJECTED") {
    await reverseOrderCashback(tx, order);
    await createNotification(tx, orderRejectedNotification(order));
  }

  return true;
}

// Đưa đơn tới trạng thái đích theo đường đi hợp lệ (ví dụ PENDING -> PAID đi qua APPROVED
// để tiền hoàn vẫn được cộng). Trả về true nếu trạng thái có thay đổi.
export async function advanceOrderStatus(
  tx: Prisma.TransactionClient,
  order: OrderRow,
  to: OrderStatus,
): Promise<boolean> {
  const path = orderStatusPath(order.status, to);
  if (!path || path.length === 0) return false;

  let current = order;
  for (const step of path) {
    const changed = await transitionOrder(tx, current, step);
    if (!changed) return false;
    current = { ...current, status: step };
  }
  return true;
}
