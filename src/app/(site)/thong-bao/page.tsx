import type { Metadata } from "next";
import Link from "next/link";
import { IconBell } from "@/components/icons";
import { formatDateTime } from "@/lib/format";
import { NOTIFICATION_TYPE_LABELS } from "@/lib/notifications";
import { getDb } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/app/notification-actions";

export const metadata: Metadata = {
  title: "Thông báo",
};

// Trang đọc cookie và dữ liệu theo người dùng nên không có phần tĩnh để prerender.
export const instant = false;

const PAGE_LIMIT = 100;

export default async function NotificationsPage() {
  const user = await requireUser();
  const db = getDb();

  const [notifications, unreadCount] = await Promise.all([
    db.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: PAGE_LIMIT,
    }),
    db.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-ink">
            Thông báo
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            Cập nhật về đơn hàng và yêu cầu rút tiền của bạn.
            {unreadCount > 0 ? ` Có ${unreadCount} thông báo chưa đọc.` : ""}
          </p>
        </div>
        {unreadCount > 0 && (
          <form action={markAllNotificationsReadAction}>
            <button type="submit" className="btn-secondary w-full text-sm sm:w-auto">
              Đọc tất cả
            </button>
          </form>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="rounded-2xl border-[1.5px] border-dashed border-line/30 bg-paper p-8 text-center text-sm text-ink-soft">
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border-[1.5px] border-line bg-gold/70 text-ink">
            <IconBell className="h-5 w-5" />
          </span>
          Chưa có thông báo nào.
        </div>
      ) : (
        <ul className="space-y-3">
          {notifications.map((notification) => {
            const unread = notification.readAt === null;
            return (
              <li
                key={notification.id}
                className={`card space-y-3 p-4 ${
                  unread ? "!bg-[#FFF4E5]" : ""
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {unread && (
                      <span
                        className="h-2.5 w-2.5 rounded-full bg-brand"
                        aria-label="Chưa đọc"
                      />
                    )}
                    <span className="text-xs font-bold text-ink-soft">
                      {NOTIFICATION_TYPE_LABELS[notification.type] ??
                        notification.type}
                    </span>
                  </div>
                  <p
                    className={`text-sm ${
                      unread
                        ? "font-extrabold text-ink"
                        : "font-bold text-ink"
                    }`}
                  >
                    {notification.title}
                  </p>
                  <p className="text-sm text-ink-soft">{notification.body}</p>
                  <p className="text-xs text-ink-soft">
                    {formatDateTime(notification.createdAt)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {notification.href && (
                    <Link
                      href={notification.href}
                      className="btn-secondary !min-h-[44px] !px-4 text-xs"
                    >
                      Xem chi tiết
                    </Link>
                  )}
                  {unread && (
                    <form action={markNotificationReadAction}>
                      <input
                        type="hidden"
                        name="id"
                        value={notification.id}
                      />
                      <button
                        type="submit"
                        className="btn-secondary !min-h-[44px] !px-4 text-xs"
                      >
                        Đánh dấu đã đọc
                      </button>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
