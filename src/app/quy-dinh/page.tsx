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
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-black tracking-tight text-ink">Quy định</h1>
        <p className="text-sm text-ink-soft">
          Tỷ lệ hoàn tiền, điều kiện nhận hoàn tiền và quy định rút tiền. Nội
          dung là bản nháp và sẽ được cập nhật trước khi mở cho người dùng thật.
        </p>
      </header>

      <section aria-labelledby="rate-table-heading" className="space-y-3">
        <div className="space-y-1">
          <h2 id="rate-table-heading" className="text-base font-extrabold text-ink">
            Bảng tỷ lệ hoàn tiền Shopee theo ngành hàng
          </h2>
          <p className="text-sm text-ink-soft">
            Tỷ lệ thực tế có thể thay đổi theo từng sản phẩm và shop. Tiền hoàn
            bằng {CASHBACK_PERCENT} hoa hồng Shopee trả cho đơn hợp lệ, làm
            tròn xuống đến nghìn đồng. Số tiền hoàn ước tính hiển thị khi bạn
            dán link sản phẩm trên trang chủ.
          </p>
        </div>

        {/* Điện thoại: thẻ xếp dọc, không cần cuộn ngang. */}
        <ul className="space-y-3 md:hidden">
          {SHOPEE_CASHBACK_RATES.map((rate) => (
            <li key={rate.id} className="card space-y-2 p-4 text-sm">
              <div className="flex items-start justify-between gap-3">
                <p className="font-extrabold text-ink">{rate.category}</p>
                <span className="pill shrink-0 border-[1.5px] border-line/20 bg-gold/70 text-ink">
                  {rate.rateRange}
                </span>
              </div>
              <dl className="dashed-divider grid grid-cols-2 gap-2 pt-2 text-xs">
                <div>
                  <dt className="text-ink-soft">Tối đa mỗi đơn</dt>
                  <dd className="font-bold text-ink">
                    {rate.maxCapPerOrder === null
                      ? "Không giới hạn"
                      : formatVnd(rate.maxCapPerOrder)}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-soft">Thời gian dự kiến</dt>
                  <dd className="font-bold text-ink">{rate.estimatedDays}</dd>
                </div>
              </dl>
              {rate.notes && (
                <p className="text-xs leading-relaxed text-ink-soft">
                  {rate.notes}
                </p>
              )}
            </li>
          ))}
        </ul>

        {/* Máy tính bảng / máy tính: bảng đầy đủ. */}
        <div className="card hidden overflow-hidden md:block">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">
              Bảng tỷ lệ hoàn tiền Shopee theo ngành hàng
            </caption>
            <thead className="border-b-[1.5px] border-line/20 bg-cream text-xs uppercase text-ink-soft">
              <tr>
                <th scope="col" className="px-4 py-3 font-bold">
                  Ngành hàng
                </th>
                <th scope="col" className="px-4 py-3 font-bold">
                  Tỷ lệ hoàn tiền
                </th>
                <th scope="col" className="px-4 py-3 font-bold">
                  Tối đa mỗi đơn
                </th>
                <th scope="col" className="px-4 py-3 font-bold">
                  Thời gian dự kiến
                </th>
                <th scope="col" className="px-4 py-3 font-bold">
                  Ghi chú
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/10">
              {SHOPEE_CASHBACK_RATES.map((rate) => (
                <tr key={rate.id}>
                  <th scope="row" className="px-4 py-3 font-bold text-ink">
                    {rate.category}
                  </th>
                  <td className="whitespace-nowrap px-4 py-3 font-extrabold text-brand">
                    {rate.rateRange}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-ink">
                    {rate.maxCapPerOrder === null
                      ? "Không giới hạn"
                      : formatVnd(rate.maxCapPerOrder)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-ink">
                    {rate.estimatedDays}
                  </td>
                  <td className="px-4 py-3 text-ink-soft">{rate.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-ink-soft">
          Tỷ lệ và mức hoàn tối đa mang tính tham khảo; số tiền hoàn cuối cùng
          theo hoa hồng Shopee thực tế thanh toán cho đơn hàng.
        </p>
      </section>

      <section aria-labelledby="order-conditions-heading" className="space-y-3">
        <h2 id="order-conditions-heading" className="text-base font-extrabold text-ink">
          Điều kiện đơn hàng được hoàn tiền
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border-[1.5px] border-[#86EFAC] bg-[#F0FDF4] p-4">
            <h3 className="font-extrabold text-[#166534]">
              Đơn hợp lệ được hoàn tiền
            </h3>
            <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-ink">
              {eligibleConditions.map((condition) => (
                <li key={condition}>{condition}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border-[1.5px] border-[#FCA5A5] bg-[#FEF2F2] p-4">
            <h3 className="font-extrabold text-[#991B1B]">
              Đơn không được hoàn tiền
            </h3>
            <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-ink">
              {ineligibleConditions.map((condition) => (
                <li key={condition}>{condition}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section aria-labelledby="withdrawal-rules-heading" className="space-y-3">
        <h2 id="withdrawal-rules-heading" className="text-base font-extrabold text-ink">
          Quy định rút tiền
        </h2>
        <div className="card p-4 sm:p-5">
          <ul className="list-disc space-y-2 pl-5 text-sm text-ink-soft">
            <li>
              Mức rút tối thiểu là{" "}
              <strong className="text-ink">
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
              <strong className="text-ink">
                {MAX_WITHDRAWALS_PER_DAY}
              </strong>{" "}
              yêu cầu trong 24 giờ.
            </li>
            <li>
              Tài khoản mới cần đủ{" "}
              <strong className="text-ink">
                {MIN_ACCOUNT_AGE_HOURS} giờ
              </strong>{" "}
              tuổi mới được gửi yêu cầu rút tiền.
            </li>
            <li>
              {EMAIL_VERIFICATION_REQUIRED_FOR_WITHDRAWAL ? (
                <>
                  Bạn cần{" "}
                  <strong className="text-ink">xác thực email</strong> trước khi
                  rút tiền.
                </>
              ) : (
                <>Nên xác thực email để bảo vệ tài khoản.</>
              )}
            </li>
            <li>
              Sau khi đổi hoặc đặt lại mật khẩu, chức năng rút tiền tạm khóa{" "}
              <strong className="text-ink">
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
        <h2 id="anti-fraud-heading" className="text-base font-extrabold text-ink">
          Chống gian lận và bảo mật tài khoản
        </h2>
        <div className="card p-4 sm:p-5">
          <ul className="list-disc space-y-2 pl-5 text-sm text-ink-soft">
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
