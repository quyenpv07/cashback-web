import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Đơn hàng",
};

export default function OrdersPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Đơn hàng</h1>
        <p className="mt-1 text-stone-600">
          Các đơn ghi nhận từ link hoàn tiền của bạn.
        </p>
      </div>
      <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center text-stone-500">
        Chưa có đơn hàng nào. Danh sách đơn sẽ có ở Giai đoạn 3.
      </div>
    </div>
  );
}
