import type { Metadata } from "next";
import { CURRENT_TERMS_VERSION } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Điều khoản sử dụng",
};

// Trang tĩnh: nội dung là bản nháp, cần điền thông tin chủ sở hữu trước khi mở công khai.
const sections = [
  {
    title: "1. Giới thiệu",
    body: [
      "CashBack Web là dịch vụ ghi nhận đơn hàng mua sắm trên các sàn thương mại điện tử thông qua link hoàn tiền và cộng tiền hoàn vào ví của người dùng.",
      "Chủ sở hữu / đơn vị vận hành: [Điền thông tin liên hệ].",
    ],
  },
  {
    title: "2. Điều kiện sử dụng",
    body: [
      "Người dùng cần từ đủ 18 tuổi trở lên và có đầy đủ năng lực hành vi dân sự theo quy định pháp luật Việt Nam.",
      "Mỗi người dùng được tạo một tài khoản và chỉ sử dụng tài khoản ngân hàng chính chủ để nhận tiền hoàn.",
      "Người dùng không được lạm dụng hệ thống, tạo đơn khống, dùng nhiều tài khoản hoặc tài khoản ngân hàng của người khác để trục lợi.",
    ],
  },
  {
    title: "3. Cách tính và thời gian hoàn tiền",
    body: [
      "Tiền hoàn được tính theo hoa hồng thực tế sàn thanh toán cho đơn hàng hợp lệ, sau khi trừ tỷ lệ phí vận hành.",
      "Đơn hàng ở trạng thái chờ xác nhận cho đến khi sàn đối soát xong (thường 30–60 ngày sau khi giao hàng thành công).",
      "Đơn bị hủy, hoàn trả hoặc không được sàn thanh toán sẽ không được hoàn tiền; nếu tiền đã cộng, hệ thống ghi dòng trừ tương ứng.",
    ],
  },
  {
    title: "4. Rút tiền",
    body: [
      "Người dùng gửi yêu cầu rút số dư khả dụng về tài khoản ngân hàng đã khai báo. Mức rút tối thiểu và giới hạn tần suất được hiển thị trên trang Rút tiền và Quy định.",
      "Tiền được giữ ngay khi gửi yêu cầu và hoàn lại vào ví nếu yêu cầu bị từ chối. Yêu cầu rút được duyệt thủ công trước khi chuyển khoản.",
      "Hệ thống có thể yêu cầu xác minh thêm thông tin hoặc tạm giữ tiền khi phát hiện dấu hiệu gian lận.",
    ],
  },
  {
    title: "5. Quyền và nghĩa vụ của chúng tôi",
    body: [
      "Chúng tôi có quyền tạm khóa tài khoản, giữ tiền hoàn và từ chối yêu cầu rút nếu phát hiện vi phạm Điều khoản này hoặc quy định của sàn.",
      "Chúng tôi có thể thay đổi biểu phí, mức rút tối thiểu và điều kiện hoàn tiền; thay đổi sẽ được thông báo trên website trước khi áp dụng.",
    ],
  },
  {
    title: "6. Giới hạn trách nhiệm",
    body: [
      "Dịch vụ đang trong giai đoạn thử nghiệm (beta). Chúng tôi không đảm bảo dịch vụ luôn hoạt động liên tục, không lỗi và không chịu trách nhiệm về các thiệt hại gián tiếp phát sinh ngoài phạm vi pháp luật cho phép.",
      "Việc ghi nhận đơn hàng phụ thuộc vào dữ liệu đối soát từ nhà cung cấp affiliate và sàn thương mại điện tử.",
    ],
  },
  {
    title: "7. Thay đổi điều khoản và liên hệ",
    body: [
      "Điều khoản có thể được cập nhật; phiên bản hiện tại là " +
        CURRENT_TERMS_VERSION +
        ". Việc tiếp tục sử dụng dịch vụ sau khi cập nhật đồng nghĩa với việc đồng ý với nội dung mới.",
      "Mọi thắc mắc, khiếu nại xin liên hệ: [Điền thông tin liên hệ].",
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black tracking-tight text-ink">
          Điều khoản sử dụng
        </h1>
        <p className="mt-1 text-sm text-ink-soft">
          Phiên bản {CURRENT_TERMS_VERSION}. Nội dung là bản nháp và cần được
          rà soát pháp lý trước khi mở công khai.
        </p>
      </div>

      <div className="space-y-3">
        {sections.map((section) => (
          <section key={section.title} className="card p-4 sm:p-5">
            <h2 className="text-base font-extrabold text-ink">{section.title}</h2>
            {section.body.map((paragraph) => (
              <p
                key={paragraph}
                className="mt-2 text-sm leading-relaxed text-ink-soft"
              >
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
