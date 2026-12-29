import Link from "next/link";
import { Suspense } from "react";
import { LinkForm } from "@/components/LinkForm";
import { OrderStatusBadge } from "@/components/OrderStatusBadge";
import {
  IconArrowRight,
  IconBag,
  IconBook,
  IconLink,
  IconSpark,
  IconWallet,
} from "@/components/icons";
import { formatVnd } from "@/lib/format";
import { PLATFORM_LABELS } from "@/lib/platform";
import { getDb } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { getWalletBalance } from "@/lib/wallet";

const platforms = ["SHOPEE", "LAZADA", "TIKTOK_SHOP"] as const;

export default function HomePage() {
  return (
    <div className="space-y-6">
      <section className="space-y-3 pt-1">
        <p className="pill border-[1.5px] border-line bg-brand px-3 py-1 text-white shadow-[2px_2px_0_0_#4A2511]">
          <IconSpark className="h-3.5 w-3.5 text-gold" />
          Hoàn tiền Shopee nhanh chóng
        </p>
        <h1 className="text-[2rem] font-black leading-[1.12] tracking-tight text-ink sm:text-4xl">
          Đổi link,{" "}
          <span className="relative inline-block text-brand">
            rinh hoàn tiền
            <span
              aria-hidden="true"
              className="absolute -bottom-1 left-0 right-0 h-2 rounded-full bg-gold/70 -z-10"
            />
          </span>
        </h1>
        <p className="text-base text-ink-soft">
          Dán link sản phẩm rồi đặt hàng để nhận hoàn tiền.
        </p>
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          {platforms.map((platform) => (
            <span
              key={platform}
              className="rounded-full border-[1.5px] border-line/25 bg-paper px-2.5 py-1 text-ink"
            >
              {PLATFORM_LABELS[platform]}
            </span>
          ))}
        </div>
        <Suspense fallback={null}>
          <Greeting />
        </Suspense>
      </section>

      <section className="card space-y-4 p-4 sm:p-5">
        <LinkForm />
      </section>

      <section aria-label="Ba bước nhận hoàn tiền" className="space-y-3">
        <ol className="flex items-start justify-between gap-1">
          <StepItem step="1" label="Dán link" Icon={IconLink} />
          <StepConnector />
          <StepItem step="2" label="Xem tiền hoàn" Icon={IconSpark} />
          <StepConnector />
          <StepItem step="3" label="Bấm link & mua" Icon={IconBag} />
        </ol>
        <p className="text-center text-sm text-ink-soft">
          Lần đầu dùng?{" "}
          <Link
            href="/huong-dan"
            className="inline-flex min-h-[44px] items-center gap-1 font-bold text-brand underline-offset-4 hover:underline"
          >
            <IconBook className="h-4 w-4" />
            Xem hướng dẫn
            <IconArrowRight className="h-4 w-4" />
          </Link>
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="card p-4 sm:p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink-soft">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gold/70 text-ink">
              <IconWallet className="h-4 w-4" />
            </span>
            Số dư khả dụng
          </div>
          <Suspense fallback={<p className="mt-2 text-2xl font-extrabold">—</p>}>
            <WalletBalance />
          </Suspense>
        </div>
        <div className="card p-4 sm:p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink-soft">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#166534]">
              <IconBag className="h-4 w-4" />
            </span>
            Đơn gần đây
          </div>
          <Suspense fallback={<p className="mt-2 text-2xl font-extrabold">—</p>}>
            <RecentOrders />
          </Suspense>
        </div>
      </section>
    </div>
  );
}

function StepItem({
  step,
  label,
  Icon,
}: {
  step: string;
  label: string;
  Icon: typeof IconLink;
}) {
  return (
    <li className="flex w-[30%] flex-col items-center gap-1.5 text-center">
      <span className="relative flex h-12 w-12 items-center justify-center rounded-full border-[1.5px] border-line bg-paper text-ink shadow-[2px_2px_0_0_#4A2511]">
        <Icon className="h-5 w-5" />
        <span
          aria-hidden="true"
          className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border border-line bg-gold text-[11px] font-black text-ink"
        >
          {step}
        </span>
      </span>
      <span className="text-xs font-bold leading-tight text-ink">{label}</span>
    </li>
  );
}

function StepConnector() {
  return (
    <li
      aria-hidden="true"
      className="mt-6 flex-1 border-t-2 border-dotted border-line/40"
    />
  );
}

async function Greeting() {
  const user = await getCurrentUser();
  if (!user) return null;
  return (
    <p className="text-sm font-semibold text-ink">
      Chào {user.name}, hôm nay mua gì?
    </p>
  );
}

async function WalletBalance() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <p className="mt-2 text-sm text-ink-soft">
        <Link
          href="/dang-nhap"
          className="font-bold text-brand underline underline-offset-4"
        >
          Đăng nhập
        </Link>{" "}
        để xem số dư.
      </p>
    );
  }

  const balance = await getWalletBalance(user.id);

  return (
    <>
      <p className="mt-2 text-2xl font-extrabold text-ink">
        {formatVnd(balance)}
      </p>
      <Link
        href="/thu-chi"
        className="mt-1 inline-flex min-h-[44px] items-center text-sm font-bold text-brand underline-offset-4 hover:underline"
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
      <p className="mt-2 text-sm text-ink-soft">
        <Link
          href="/dang-nhap"
          className="font-bold text-brand underline underline-offset-4"
        >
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
      <p className="mt-2 text-sm text-ink-soft">
        Chưa có đơn hàng nào.{" "}
        <Link
          href="/don-hang"
          className="font-bold text-brand underline underline-offset-4"
        >
          Xem đơn hàng
        </Link>
      </p>
    );
  }

  return (
    <div className="mt-2 space-y-2">
      <p className="text-xs text-ink-soft">{total} đơn · 3 đơn mới nhất</p>
      {newOrders > 0 && (
        <p className="pill bg-gold/70 text-ink">{newOrders} đơn mới từ lần xem trước</p>
      )}
      <ul className="space-y-1.5">
        {orders.map((order) => (
          <li
            key={order.id}
            className="flex items-center justify-between gap-2 text-sm"
          >
            <span className="font-bold text-[#166534]">
              +{formatVnd(order.cashbackAmount)}
            </span>
            <OrderStatusBadge status={order.status} />
          </li>
        ))}
      </ul>
      <Link
        href="/don-hang"
        className="inline-flex min-h-[44px] items-center text-sm font-bold text-brand underline-offset-4 hover:underline"
      >
        Xem tất cả đơn
      </Link>
    </div>
  );
}
