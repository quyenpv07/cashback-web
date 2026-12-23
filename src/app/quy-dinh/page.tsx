import type { Metadata } from "next";
import { formatVnd } from "@/lib/format";
import { MIN_WITHDRAWAL_AMOUNT } from "@/lib/withdrawal";

export const metadata: Metadata = {
  title: "Quy định",
};

const rules = [
  {
    title: "Đơn hợp lệ",
    body: "Đơn được tạo sau khi bấm qua link hoàn tiền và không dùng link tiếp thị khác. Sản phẩm không thuộc nhóm bị sàn loại khỏi hoa hồng.",
  },
  {
    title: "Thời gian chờ",
    body: "Đơn ở trạng thái chờ xác nhận cho đến khi sàn đối soát xong, thường 30–60 ngày sau khi giao hàng thành công.",
  },
  {
    title: "Đơn bị hủy hoặc hoàn trả",
    body: "Đơn bị hủy, hoàn trả hoặc không được sàn thanh toán sẽ không được hoàn tiền. Nếu tiền đã cộng, hệ thống ghi một dòng trừ tương ứng.",
  },
  {
    title: "Rút tiền",
    body: `Mức rút tối thiểu là ${formatVnd(MIN_WITHDRAWAL_AMOUNT)}. Tiền được giữ ngay khi bạn gửi yêu cầu và hoàn lại vào ví nếu yêu cầu bị từ chối. Yêu cầu rút được duyệt thủ công trước khi chuyển khoản.`,
  },
  {
    title: "Chống gian lận",
    body: "Mỗi người dùng một tài khoản. Tài khoản có dấu hiệu lạm dụng có thể bị khóa và giữ tiền hoàn.",
  },
];

export default function RulesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Quy định</h1>
        <p className="mt-1 text-stone-600">
          Điều kiện nhận hoàn tiền. Nội dung này là bản nháp và sẽ được cập nhật trước khi mở cho người dùng thật.
        </p>
      </div>
      <div className="space-y-4">
        {rules.map((rule) => (
          <section
            key={rule.title}
            className="rounded-xl border border-stone-200 bg-white p-5"
          >
            <h2 className="font-semibold">{rule.title}</h2>
            <p className="mt-1 text-stone-600">{rule.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
