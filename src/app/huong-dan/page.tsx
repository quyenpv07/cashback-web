import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Hướng dẫn",
};

const steps = [
  {
    title: "1. Dán link sản phẩm",
    body: "Sao chép link sản phẩm trên Shopee, Lazada hoặc TikTok Shop và dán vào ô trên Trang chủ. Bấm \"Tạo link hoàn tiền\".",
  },
  {
    title: "2. Bấm qua link hoàn tiền",
    body: "Hệ thống trả về một link có gắn mã của bạn. Bấm vào link đó để mở trang sản phẩm.",
  },
  {
    title: "3. Mua hàng như bình thường",
    body: "Đặt hàng ngay trong phiên mở từ link, không đổi sang link khác. Đơn hàng sẽ được ghi nhận tự động.",
  },
  {
    title: "4. Nhận tiền hoàn",
    body: "Sau khi đơn hoàn tất và qua thời gian chờ, tiền hoàn được cộng vào số dư. Bạn có thể yêu cầu rút về ngân hàng.",
  },
];

export default function GuidePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Hướng dẫn sử dụng</h1>
        <p className="mt-1 text-stone-600">Bốn bước để nhận hoàn tiền.</p>
      </div>
      <ol className="space-y-4">
        {steps.map((step) => (
          <li
            key={step.title}
            className="rounded-xl border border-stone-200 bg-white p-5"
          >
            <h2 className="font-semibold">{step.title}</h2>
            <p className="mt-1 text-stone-600">{step.body}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
