import type { Metadata } from "next";
import { formatDateTime } from "@/lib/format";
import {
  NOTIFICATION_TYPE_LABELS,
} from "@/lib/notifications";
import { getDb } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "../notification-actions";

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
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Thông báo</h1>
          <p className="mt-1 text-stone-600">
            Cập nhật về đơn hàng và yêu cầu rút tiền của bạn.
            {unreadCount > 0 ? ` Có ${unreadCount} thông báo chưa đọc.` : ""}
          </p>
        </div>
        {unreadCount > 0 && (
          <form action={markAllNotificationsReadAction}>
            <button
              type="submit"
              className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm font-semibold text-stone-700 hover:bg-stone-50"
            >
              Đọc tất cả
            </button>
          </form>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center text-stone-500">
          Chưa có thông báo nào.
        </div>
      ) : (
        <ul className="space-y-3">
          {notifications.map((notification) => {
            const unread = notification.readAt === null;
            return (
              <li
                key={notification.id}
                className={`rounded-xl border p-5 ${
                  unread
                    ? "border-orange-200 bg-orange-50/40"
                    : "border-stone-200 bg-white"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {unread && (
                        <span
                          className="h-2 w-2 rounded-full bg-orange-500"
                          aria-label="Chưa đọc"
                        />
                      )}
                      <span className="text-xs font-medium text-stone-500">
                        {NOTIFICATION_TYPE_LABELS[notification.type] ??
                          notification.type}
                      </span>
                    </div>
                    <p
                      className={`text-sm ${
                        unread ? "font-semibold text-stone-900" : "font-medium text-stone-700"
                      }`}
                    >
                      {notification.title}
                    </p>
                    <p className="text-sm text-stone-600">{notification.body}</p>
                    <p className="text-xs text-stone-400">
                      {formatDateTime(notification.createdAt)}
                    </p>
                    {notification.href && (
                      <a
                        href={notification.href}
                        className="inline-block text-sm text-orange-600 underline hover:text-orange-700"
                      >
                        Xem chi tiết
                      </a>
                    )}
                  </div>

                  {unread && (
                    <form action={markNotificationReadAction}>
                      <input
                        type="hidden"
                        name="id"
                        value={notification.id}
                      />
                      <button
                        type="submit"
                        className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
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
