import Link from "next/link";
import { Suspense } from "react";
import { LinkForm } from "@/components/LinkForm";
import { getCurrentUser } from "@/lib/session";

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
          <p className="mt-1 text-2xl font-bold">—</p>
          <p className="mt-1 text-xs text-stone-400">
            Số dư sẽ có ở Giai đoạn 4.
          </p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <p className="text-sm text-stone-500">Đơn gần đây</p>
          <p className="mt-1 text-2xl font-bold">—</p>
          <p className="mt-1 text-xs text-stone-400">
            Chưa có dữ liệu. Sẽ có ở Giai đoạn 3.
          </p>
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
