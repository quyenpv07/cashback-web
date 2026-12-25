import type { Metadata } from "next";
import { CASHBACK_RATE } from "@/lib/affiliate/cashback";
import { SHOPEE_CASHBACK_RATES } from "@/lib/cashback-rates";
import { formatVnd } from "@/lib/format";
import {
  EMAIL_VERIFICATION_REQUIRED_FOR_WITHDRAWAL,
  MAX_WITHDRAWALS_PER_DAY,
  MIN_ACCOUNT_AGE_HOURS,
  PASSWORD_CHANGE_COOLDOWN_HOURS,
} from "@/lib/fraud-rules";
import { MIN_WITHDRAWAL_AMOUNT } from "@/lib/withdrawal";

export const metadata: Metadata = {
  title: "Quy định",
  description:
    "Bảng tỷ lệ hoàn tiền Shopee theo ngành hàng, điều kiện nhận hoàn tiền và quy định rút tiền.",
};

// Trang tĩnh: nội dung lấy từ hằng số dùng chung, không đọc cookie/header hay database.

const CASHBACK_PERCENT = `${Math.round(CASHBACK_RATE * 100)}%`;

const eligibleConditions = [
  "Đơn hàng được tạo sau khi bạn bấm nút Mua ngay từ link hoàn tiền do CashBack Web tạo.",
  "Bạn thêm sản phẩm vào giỏ và thanh toán trong cùng phiên mở từ link hoàn tiền, không chuyển sang link khác.",
  "Đơn hàng được Shopee ghi nhận hoa hồng và đối soát thành công sau thời gian chờ.",
  "Sản phẩm thuộc ngành hàng Shopee có trả hoa hồng cho chương trình tiếp thị liên kết.",
  "Bạn có thể dùng voucher, mã freeship, xu hoặc mã giảm giá của Shopee sau khi mở link hoàn tiền.",
];

const ineligibleConditions = [
  "Đơn bị hủy, hoàn trả, khiếu nại hoặc không được Shopee thanh toán hoa hồng.",
  "Bạn mua trực tiếp trong ứng dụng Shopee hoặc website Shopee mà không bấm qua link hoàn tiền.",
  "Bạn dùng thêm link tiếp thị, mã giới thiệu hoặc link rút gọn của người khác trong cùng đơn hàng.",
  "Bạn dùng voucher hoặc mã giảm giá từ chương trình tiếp thị khác (không phải voucher của Shopee) trong cùng đơn hàng.",
  "Bạn đổi sang tài khoản Shopee khác, thiết bị khác hoặc xóa cookie/đăng xuất giữa chừng trước khi đặt hàng.",
  "Sản phẩm thuộc nhóm Shopee không trả hoa hồng (ví dụ nạp thẻ, dịch vụ số, một số mã giảm giá).",
];

export default function RulesPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold">Quy định</h1>
        <p className="text-stone-600">
          Tỷ lệ hoàn tiền, điều kiện nhận hoàn tiền và quy định rút tiền. Nội
          dung là bản nháp và sẽ được cập nhật trước khi mở cho người dùng thật.
        </p>
      </header>

      <section aria-labelledby="rate-table-heading" className="space-y-3">
        <div className="space-y-1">
          <h2 id="rate-table-heading" className="text-lg font-semibold">
            Bảng tỷ lệ hoàn tiền Shopee theo ngành hàng
          </h2>
          <p className="text-sm text-stone-600">
            Tỷ lệ thực tế có thể thay đổi theo từng sản phẩm và shop. Tiền hoàn
            bằng {CASHBACK_PERCENT} hoa hồng Shopee trả cho đơn hợp lệ, làm
            tròn xuống đến nghìn đồng. Số tiền hoàn ước tính hiển thị khi bạn
            dán link sản phẩm trên trang chủ.
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <caption className="sr-only">
              Bảng tỷ lệ hoàn tiền Shopee theo ngành hàng
            </caption>
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Ngành hàng
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Tỷ lệ hoàn tiền
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Tối đa mỗi đơn
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Thời gian dự kiến
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Ghi chú
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {SHOPEE_CASHBACK_RATES.map((rate) => (
                <tr key={rate.id}>
                  <th scope="row" className="px-4 py-3 font-medium text-stone-800">
                    {rate.category}
                  </th>
                  <td className="whitespace-nowrap px-4 py-3 font-semibold text-orange-700">
                    {rate.rateRange}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {rate.maxCapPerOrder === null
                      ? "Không giới hạn"
                      : formatVnd(rate.maxCapPerOrder)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {rate.estimatedDays}
                  </td>
                  <td className="px-4 py-3 text-stone-600">{rate.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-stone-500">
          Tỷ lệ và mức hoàn tối đa mang tính tham khảo; số tiền hoàn cuối cùng
          theo hoa hồng Shopee thực tế thanh toán cho đơn hàng.
        </p>
      </section>

      <section aria-labelledby="order-conditions-heading" className="space-y-4">
        <h2 id="order-conditions-heading" className="text-lg font-semibold">
          Điều kiện đơn hàng được hoàn tiền
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-green-200 bg-white p-5">
            <h3 className="font-semibold text-green-800">
              Đơn hợp lệ được hoàn tiền
            </h3>
            <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-stone-600">
              {eligibleConditions.map((condition) => (
                <li key={condition}>{condition}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-red-200 bg-white p-5">
            <h3 className="font-semibold text-red-800">
              Đơn không được hoàn tiền
            </h3>
            <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-stone-600">
              {ineligibleConditions.map((condition) => (
                <li key={condition}>{condition}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section aria-labelledby="withdrawal-rules-heading" className="space-y-4">
        <h2 id="withdrawal-rules-heading" className="text-lg font-semibold">
          Quy định rút tiền
        </h2>
        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <ul className="list-disc space-y-2 pl-5 text-sm text-stone-600">
            <li>
              Mức rút tối thiểu là{" "}
              <strong className="text-stone-800">
                {formatVnd(MIN_WITHDRAWAL_AMOUNT)}
              </strong>{" "}
              cho mỗi yêu cầu.
            </li>
            <li>
              Tiền được giữ ngay khi bạn gửi yêu cầu và hoàn lại vào ví nếu yêu
              cầu bị từ chối. Yêu cầu rút được admin duyệt và chuyển khoản thủ
              công.
            </li>
            <li>
              Mỗi lúc chỉ có một yêu cầu rút tiền chờ duyệt và tối đa{" "}
              <strong className="text-stone-800">
                {MAX_WITHDRAWALS_PER_DAY}
              </strong>{" "}
              yêu cầu trong 24 giờ.
            </li>
            <li>
              Tài khoản mới cần đủ{" "}
              <strong className="text-stone-800">
                {MIN_ACCOUNT_AGE_HOURS} giờ
              </strong>{" "}
              tuổi mới được gửi yêu cầu rút tiền.
            </li>
            <li>
              {EMAIL_VERIFICATION_REQUIRED_FOR_WITHDRAWAL ? (
                <>
                  Bạn cần{" "}
                  <strong className="text-stone-800">xác thực email</strong>{" "}
                  trước khi rút tiền.
                </>
              ) : (
                <>Nên xác thực email để bảo vệ tài khoản.</>
              )}
            </li>
            <li>
              Sau khi đổi hoặc đặt lại mật khẩu, chức năng rút tiền tạm khóa{" "}
              <strong className="text-stone-800">
                {PASSWORD_CHANGE_COOLDOWN_HOURS} giờ
              </strong>{" "}
              để bảo vệ tài khoản.
            </li>
            <li>
              Không thu phí rút tiền: bạn nhận đúng số tiền đã gửi yêu cầu.
            </li>
          </ul>
        </div>
      </section>

      <section aria-labelledby="anti-fraud-heading" className="space-y-3">
        <h2 id="anti-fraud-heading" className="text-lg font-semibold">
          Chống gian lận và bảo mật tài khoản
        </h2>
        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <ul className="list-disc space-y-2 pl-5 text-sm text-stone-600">
            <li>
              Mỗi người dùng một tài khoản và một tài khoản ngân hàng chính chủ.
            </li>
            <li>
              Yêu cầu rút tới tài khoản ngân hàng đã dùng cho tài khoản khác sẽ
              bị chặn và chuyển cho admin xem xét.
            </li>
            <li>
              Đơn hàng có số liệu bất thường (số tiền không hợp lệ, tiền hoàn
              lớn hơn hoa hồng) sẽ bị bỏ qua và gắn cờ để admin kiểm tra.
            </li>
            <li>
              Tài khoản có dấu hiệu lạm dụng có thể bị khóa và giữ tiền hoàn.
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
