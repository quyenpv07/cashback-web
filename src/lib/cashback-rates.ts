// Bảng tỷ lệ hoàn tiền Shopee theo ngành hàng và các hàm thuần để ước tính, lọc.
// Module này không đọc database, không đọc giờ hệ thống và không đọc cookie/header
// nên dùng được ở trang tĩnh và trong kiểm thử.

import { roundDownToThousand } from "./affiliate/cashback";

export type CashbackRate = {
  id: string;
  category: string;
  /** Khoảng tỷ lệ hoàn tiền hiển thị cho người dùng, ví dụ "3% - 8%". */
  rateRange: string;
  /** Mức hoàn tối đa cho một đơn (VND), null nghĩa là không giới hạn. */
  maxCapPerOrder: number | null;
  /** Thời gian dự kiến từ lúc đặt hàng đến khi đơn được duyệt. */
  estimatedDays: string;
  notes: string;
};

export const SHOPEE_CASHBACK_RATES: readonly CashbackRate[] = [
  {
    id: "thoi-trang-phu-kien",
    category: "Thời trang & Phụ kiện",
    rateRange: "3% - 8%",
    maxCapPerOrder: 50_000,
    estimatedDays: "15 - 30 ngày",
    notes:
      "Quần áo, giày dép, túi xách, đồng hồ, trang sức. Một số shop Mall có tỷ lệ thấp hơn.",
  },
  {
    id: "sac-dep-my-pham",
    category: "Sắc đẹp & Mỹ phẩm",
    rateRange: "4% - 10%",
    maxCapPerOrder: 50_000,
    estimatedDays: "15 - 30 ngày",
    notes: "Mỹ phẩm, chăm sóc da, nước hoa, dụng cụ làm đẹp.",
  },
  {
    id: "nha-cua-doi-song",
    category: "Nhà cửa & Đời sống",
    rateRange: "2% - 7%",
    maxCapPerOrder: 50_000,
    estimatedDays: "15 - 30 ngày",
    notes: "Gia dụng, nội thất, chăn ga, đồ dùng nhà bếp, trang trí nhà cửa.",
  },
  {
    id: "me-be",
    category: "Mẹ & Bé",
    rateRange: "3% - 8%",
    maxCapPerOrder: 50_000,
    estimatedDays: "15 - 30 ngày",
    notes: "Tã bỉm, sữa và dinh dưỡng, đồ dùng cho bé, xe đẩy, ghế ăn.",
  },
  {
    id: "dien-tu-cong-nghe",
    category: "Điện tử & Công nghệ",
    rateRange: "1% - 5%",
    maxCapPerOrder: 100_000,
    estimatedDays: "15 - 30 ngày",
    notes:
      "Điện thoại, máy tính, phụ kiện, thiết bị điện tử. Hàng giá trị cao thường có tỷ lệ thấp hơn.",
  },
  {
    id: "bach-hoa-thuc-pham",
    category: "Bách hóa & Thực phẩm",
    rateRange: "1% - 5%",
    maxCapPerOrder: 30_000,
    estimatedDays: "15 - 30 ngày",
    notes: "Đồ ăn, đồ uống, thực phẩm khô, đồ dùng hằng ngày.",
  },
  {
    id: "nganh-hang-khac",
    category: "Ngành hàng khác",
    rateRange: "1% - 5%",
    maxCapPerOrder: null,
    estimatedDays: "15 - 30 ngày",
    notes:
      "Các ngành hàng còn lại có trả hoa hồng; sản phẩm thuộc nhóm Shopee không trả hoa hồng sẽ không được hoàn tiền.",
  },
];

// Tên ngắn gọn dùng khi không cần nhấn mạnh sàn.
export const CASHBACK_RATES = SHOPEE_CASHBACK_RATES;

// Ước tính tiền hoàn (VND) cho một đơn hàng.
// - orderAmount: giá trị thực trả của đơn (VND).
// - ratePercent: tỷ lệ hoàn tiền theo phần trăm, ví dụ 8 nghĩa là 8%.
// - maxCap: mức hoàn tối đa cho một đơn, bỏ trống hoặc null nghĩa là không giới hạn.
// Tiền hoàn được làm tròn xuống nghìn giống cách hệ thống ghi tiền hoàn thật.
export function estimateCashback(
  orderAmount: number,
  ratePercent: number,
  maxCap?: number | null,
): number {
  if (!Number.isFinite(orderAmount) || orderAmount <= 0) return 0;
  if (!Number.isFinite(ratePercent) || ratePercent <= 0) return 0;

  const estimated = roundDownToThousand((orderAmount * ratePercent) / 100);
  if (estimated <= 0) return 0;

  if (typeof maxCap === "number" && Number.isFinite(maxCap) && maxCap >= 0) {
    return Math.min(estimated, Math.floor(maxCap));
  }
  return estimated;
}

// Bỏ dấu tiếng Việt, viết thường để tìm kiếm không phân biệt dấu và hoa/thường.
function normalizeSearchText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

// Lọc bảng tỷ lệ theo từ khóa (tên ngành hàng, tỷ lệ, ghi chú hoặc id).
// Chuỗi rỗng hoặc chỉ có khoảng trắng trả về toàn bộ bảng.
export function filterRatesByQuery(query: string): CashbackRate[] {
  const needle = normalizeSearchText(query);
  if (!needle) return [...SHOPEE_CASHBACK_RATES];

  const tokens = needle.split(" ").filter(Boolean);
  return SHOPEE_CASHBACK_RATES.filter((rate) => {
    const haystack = normalizeSearchText(
      [rate.id, rate.category, rate.rateRange, rate.estimatedDays, rate.notes].join(
        " ",
      ),
    );
    return tokens.every((token) => haystack.includes(token));
  });
}
