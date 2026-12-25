import type { Metadata } from "next";
import { CURRENT_TERMS_VERSION } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Chính sách bảo mật",
};

// Trang tĩnh: nội dung là bản nháp, cần điền thông tin chủ sở hữu trước khi mở công khai.
const sections = [
  {
    title: "1. Thông tin chúng tôi thu thập",
    body: [
      "Thông tin tài khoản: tên hiển thị, email, mật khẩu (chỉ lưu dạng băm).",
      "Thông tin giao dịch: link sản phẩm, đơn hàng ghi nhận từ sàn, lịch sử ví và lệnh rút.",
      "Thông tin ngân hàng: mã ngân hàng, số tài khoản, tên chủ tài khoản mà bạn khai báo để nhận tiền hoàn.",
      "Dữ liệu kỹ thuật cơ bản: cookie phiên đăng nhập, địa chỉ IP và nhật ký thao tác phục vụ bảo mật, chống gian lận.",
    ],
  },
  {
    title: "2. Mục đích sử dụng",
    body: [
      "Xác thực đăng nhập, ghi nhận đơn hàng, tính và chi trả tiền hoàn.",
      "Phòng chống gian lận, phát hiện tài khoản ngân hàng dùng chung hoặc hành vi lạm dụng.",
      "Liên hệ, hỗ trợ khiếu nại và thực hiện nghĩa vụ theo quy định pháp luật.",
    ],
  },
  {
    title: "3. Chia sẻ dữ liệu",
    body: [
      "Chúng tôi không bán dữ liệu cá nhân của bạn. Thông tin chỉ được chia sẻ với nhà cung cấp dịch vụ cần thiết để vận hành hệ thống (lưu trữ, gửi thông báo, đối soát đơn hàng) hoặc khi có yêu cầu từ cơ quan nhà nước có thẩm quyền.",
      "Thông tin tài khoản ngân hàng chỉ được dùng để tạo mã chuyển khoản và chi trả tiền hoàn.",
    ],
  },
  {
    title: "4. Lưu trữ và bảo mật",
    body: [
      "Mật khẩu được băm một chiều; phiên đăng nhập lưu bằng cookie httpOnly và chỉ giữ hash của token trong cơ sở dữ liệu.",
      "Dữ liệu giao dịch và sổ cái được lưu trữ có sao lưu định kỳ. Chúng tôi áp dụng biện pháp kỹ thuật hợp lý để bảo vệ dữ liệu nhưng không thể đảm bảo tuyệt đối.",
    ],
  },
  {
    title: "5. Quyền của bạn",
    body: [
      "Bạn có thể yêu cầu xem, chỉnh sửa hoặc xóa thông tin cá nhân, và yêu cầu ngừng nhận thông báo.",
      "Bạn có thể xóa tài khoản ngân hàng đã lưu trên trang Rút tiền bất cứ lúc nào.",
    ],
  },
  {
    title: "6. Liên hệ",
    body: [
      "Chủ sở hữu / đơn vị chịu trách nhiệm bảo mật dữ liệu: [Điền thông tin liên hệ].",
      "Chính sách áp dụng cho phiên bản điều khoản " + CURRENT_TERMS_VERSION + ".",
    ],
  },
];

export default function PrivacyPolicyPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black tracking-tight text-ink">
          Chính sách bảo mật
        </h1>
        <p className="mt-1 text-sm text-ink-soft">
          Cách chúng tôi thu thập, sử dụng và bảo vệ dữ liệu của bạn. Nội dung
          là bản nháp và cần được rà soát pháp lý trước khi mở công khai.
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
