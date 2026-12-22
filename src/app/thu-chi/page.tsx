import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Lịch sử thu chi",
};

export default function TransactionsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Lịch sử thu chi</h1>
        <p className="mt-1 text-stone-600">
          Mọi lần tiền vào và tiền ra của ví.
        </p>
      </div>
      <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center text-stone-500">
        Chưa có giao dịch nào. Lịch sử sẽ có ở Giai đoạn 4.
      </div>
    </div>
  );
}
