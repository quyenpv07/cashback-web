import Link from "next/link";
import { Suspense } from "react";
import { LinkForm } from "@/components/LinkForm";
import { OrderStatusBadge } from "@/components/OrderStatusBadge";
import { formatVnd } from "@/lib/format";
import { getDb } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { getWalletBalance } from "@/lib/wallet";

export default function HomePage() {
  return (
    <div className="space-y-8">
      <section className="space-y-2">
        <Suspense fallback={<h1 className="text-3xl font-bold tracking-tight">Mua sắm, nhận hoàn tiền</h1>}>
          <Greeting />
        </Suspense>
        <p className="text-stone-600">
          Dán link sản phẩm, bấm qua link hoàn tiền rồi mua như bình thường.
        </p>
      </section>

      <section className="rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold">Tạo link hoàn tiền</h2>
        <LinkForm />
        <p className="mt-4 text-sm text-stone-500">
          Lần đầu sử dụng?{" "}
          <Link href="/huong-dan" className="text-orange-600 hover:underline">
            Xem hướng dẫn
          </Link>
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <p className="text-sm text-stone-500">Số dư khả dụng</p>
          <Suspense fallback={<p className="mt-1 text-2xl font-bold">—</p>}>
            <WalletBalance />
          </Suspense>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <p className="text-sm text-stone-500">Đơn gần đây</p>
          <Suspense fallback={<p className="mt-1 text-2xl font-bold">—</p>}>
            <RecentOrders />
          </Suspense>
        </div>
      </section>
    </div>
  );
}

async function Greeting() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <h1 className="text-3xl font-bold tracking-tight">
        Mua sắm, nhận hoàn tiền
      </h1>
    );
  }
  return (
    <h1 className="text-3xl font-bold tracking-tight">
      Chào {user.name}, hôm nay mua gì?
    </h1>
  );
}

async function WalletBalance() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <p className="mt-1 text-sm text-stone-500">
        <Link href="/dang-nhap" className="text-orange-600 hover:underline">
          Đăng nhập
        </Link>{" "}
        để xem số dư.
      </p>
    );
  }

  const balance = await getWalletBalance(user.id);

  return (
    <>
      <p className="mt-1 text-2xl font-bold">{formatVnd(balance)}</p>
      <Link
        href="/thu-chi"
        className="mt-1 inline-block text-xs text-orange-600 hover:underline"
      >
        Xem lịch sử thu chi
      </Link>
    </>
  );
}

async function RecentOrders() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <p className="mt-1 text-sm text-stone-500">
        <Link href="/dang-nhap" className="text-orange-600 hover:underline">
          Đăng nhập
        </Link>{" "}
        để xem đơn hàng.
      </p>
    );
  }

  const db = getDb();
  const [total, orders] = await Promise.all([
    db.order.count({ where: { userId: user.id } }),
    db.order.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 3,
    }),
  ]);

  // Đơn mới kể từ lần người dùng mở trang /don-hang gần nhất.
  const viewedAt = user.lastViewedOrdersAt;
  const newOrders = viewedAt
    ? await db.order.count({
        where: { userId: user.id, createdAt: { gt: viewedAt } },
      })
    : 0;

  if (total === 0) {
    return (
      <p className="mt-1 text-sm text-stone-500">
        Chưa có đơn hàng nào.{" "}
        <Link href="/don-hang" className="text-orange-600 hover:underline">
          Xem đơn hàng
        </Link>
      </p>
    );
  }

  return (
    <div className="mt-2 space-y-2">
      <p className="text-sm text-stone-500">
        {total} đơn · 3 đơn mới nhất
      </p>
      <p className="text-sm font-semibold text-orange-700">
        {newOrders} đơn mới từ lần xem trước
      </p>
      <ul className="space-y-2">
        {orders.map((order) => (
          <li
            key={order.id}
            className="flex items-center justify-between gap-2 text-sm"
          >
            <span className="font-medium text-orange-600">
              +{formatVnd(order.cashbackAmount)}
            </span>
            <OrderStatusBadge status={order.status} />
          </li>
        ))}
      </ul>
      <Link
        href="/don-hang"
        className="inline-block text-sm text-orange-600 hover:underline"
      >
        Xem tất cả đơn
      </Link>
    </div>
  );
}
