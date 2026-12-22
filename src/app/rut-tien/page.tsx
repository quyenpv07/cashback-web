import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Rút tiền",
};

export default function WithdrawPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Rút tiền</h1>
        <p className="mt-1 text-stone-600">
          Gửi yêu cầu rút số dư về ngân hàng. Hệ thống tạo mã QR để chuyển khoản.
        </p>
      </div>
      <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center text-stone-500">
        Chức năng rút tiền sẽ có ở Giai đoạn 5.
      </div>
    </div>
  );
}
