// Nội dung trang Hướng dẫn: 4 bước tạo link hoàn tiền, chỗ chèn ảnh/video minh họa
// và câu hỏi thường gặp. Module thuần, không đọc database hay cookie/header để
// trang /huong-dan luôn prerender tĩnh được.
//
// Các con số trong nội dung được lấy từ hằng số dùng chung (mức rút tối thiểu,
// thời gian khóa rút tiền, giới hạn rút...) để chỉ cần sửa một nơi khi đổi chính sách.

import { CASHBACK_RATE } from "./affiliate/cashback";
import {
  MAX_WITHDRAWALS_PER_DAY,
  MIN_ACCOUNT_AGE_HOURS,
  PASSWORD_CHANGE_COOLDOWN_HOURS,
} from "./fraud-rules";
import { formatVnd } from "./format";
import { MIN_WITHDRAWAL_AMOUNT } from "./withdrawal";

export type GuideStep = {
  stepNumber: number;
  title: string;
  description: string;
  tip: string;
  // Đường dẫn ảnh chụp màn hình trong thư mục public/ (ví dụ "/guide/buoc-1.png").
  // Để null khi chưa có ảnh; giao diện sẽ hiển thị khung chỗ trống.
  imageUrl: string | null;
  imageAlt: string;
};

// Đặt ảnh chụp màn hình thật vào public/guide/ rồi điền imageUrl tương ứng,
// không cần sửa code giao diện.
export const GUIDE_STEPS: readonly GuideStep[] = [
  {
    stepNumber: 1,
    title: "Sao chép link sản phẩm Shopee",
    description:
      "Mở sản phẩm bạn muốn mua trên ứng dụng hoặc website Shopee, bấm nút Chia sẻ rồi chọn Sao chép đường dẫn. Bạn cũng có thể sao chép trực tiếp đường dẫn trên thanh địa chỉ trình duyệt.",
    tip: "Chỉ cần link sản phẩm hoặc link shop; không dùng link rút gọn của người bán hay link tiếp thị của người khác.",
    imageUrl: null,
    imageAlt: "Minh họa bước 1: bấm Chia sẻ và Sao chép đường dẫn trên trang sản phẩm Shopee",
  },
  {
    stepNumber: 2,
    title: "Dán link để tạo link hoàn tiền",
    description:
      "Vào trang chủ CashBack Web, dán link vừa sao chép vào ô tạo link. Bấm Xem tiền hoàn để xem tỷ lệ và số tiền hoàn ước tính, sau đó bấm Tạo link & Mua ngay để nhận link hoàn tiền gắn mã theo dõi của bạn.",
    tip: "Bạn cần đăng nhập trước khi tạo link để hệ thống ghi nhận đơn hàng vào đúng tài khoản.",
    imageUrl: null,
    imageAlt: "Minh họa bước 2: dán link sản phẩm vào ô tạo link trên trang chủ và xem tiền hoàn ước tính",
  },
  {
    stepNumber: 3,
    title: "Bấm mở Shopee và đặt hàng bình thường",
    description:
      "Bấm nút Mua ngay bên cạnh link hoàn tiền vừa tạo để mở sản phẩm trên Shopee. Thêm sản phẩm vào giỏ hàng sau khi đã mở link, áp dụng voucher, mã giảm giá hoặc xu như bình thường rồi thanh toán.",
    tip: "Không bấm link tiếp thị của người khác hoặc mở ứng dụng Shopee trực tiếp để mua trong lúc đang đặt hàng, vì đơn có thể không được ghi nhận cho bạn.",
    imageUrl: null,
    imageAlt: "Minh họa bước 3: bấm Mua ngay để mở sản phẩm Shopee từ link hoàn tiền rồi đặt hàng",
  },
  {
    stepNumber: 4,
    title: `Theo dõi đơn & rút tiền về ngân hàng từ ${formatVnd(MIN_WITHDRAWAL_AMOUNT)}`,
    description:
      "Đơn hàng được ghi nhận tự động sau khi Shopee đối soát và hiển thị trên trang Đơn hàng. Khi đơn hoàn tất, tiền hoàn được cộng vào số dư ví. Bạn vào trang Rút tiền, nhập số tiền từ " +
      formatVnd(MIN_WITHDRAWAL_AMOUNT) +
      " và tài khoản ngân hàng chính chủ để gửi yêu cầu.",
    tip: "Yêu cầu rút tiền được admin duyệt và chuyển khoản thủ công. Hãy xác thực email trước để rút tiền được ngay.",
    imageUrl: null,
    imageAlt: "Minh họa bước 4: theo dõi đơn hàng và gửi yêu cầu rút tiền về ngân hàng",
  },
];

export type GuideFaq = {
  id: string;
  question: string;
  answer: string;
};

export const GUIDE_FAQ: readonly GuideFaq[] = [
  {
    id: "dung-chung-voucher",
    question: "Có dùng chung mã Freeship/Voucher Shopee được không?",
    answer:
      "Có. Bạn vẫn áp dụng mã giảm giá, mã freeship, voucher shop và xu như bình thường sau khi mở link hoàn tiền. Tiền hoàn được tính trên số tiền bạn thực trả sau khi trừ các khoản giảm giá, nên dùng voucher giúp bạn tiết kiệm thêm chứ không làm mất quyền hoàn tiền. Lưu ý không dùng thêm link tiếp thị hoặc mã giới thiệu của chương trình khác trong cùng đơn hàng.",
  },
  {
    id: "bao-lau-don-hien",
    question: "Bao lâu thì đơn hiện trên hệ thống?",
    answer:
      "Đơn được đồng bộ tự động từ báo cáo đối soát của Shopee, thường xuất hiện trên trang Đơn hàng trong vài giờ đến vài ngày sau khi đặt hàng. Đơn ở trạng thái Chờ xác nhận cho đến khi Shopee đối soát xong, thường 15 - 30 ngày sau khi giao hàng thành công, tùy ngành hàng.",
  },
  {
    id: "tai-sao-don-bi-tu-choi",
    question: "Tại sao đơn bị từ chối?",
    answer:
      "Đơn bị từ chối khi bị hủy, hoàn trả hoặc không được Shopee thanh toán hoa hồng; khi bạn không mua qua link hoàn tiền (ví dụ mở ứng dụng Shopee trực tiếp); khi dùng link tiếp thị của người khác; hoặc khi sản phẩm thuộc nhóm Shopee không trả hoa hồng. Nếu tiền hoàn đã cộng vào ví trước khi đơn bị từ chối, hệ thống sẽ ghi một dòng trừ tương ứng.",
  },
  {
    id: "muc-rut-toi-thieu",
    question: "Mức rút tối thiểu là bao nhiêu?",
    answer: `Mức rút tối thiểu là ${formatVnd(MIN_WITHDRAWAL_AMOUNT)} cho mỗi yêu cầu. Mỗi lúc chỉ có một yêu cầu rút tiền chờ duyệt và tối đa ${MAX_WITHDRAWALS_PER_DAY} yêu cầu trong 24 giờ. Tài khoản mới cần đủ ${MIN_ACCOUNT_AGE_HOURS} giờ tuổi mới được rút tiền.`,
  },
  {
    id: "phi-rut-tien",
    question: "Có mất phí rút tiền không?",
    answer:
      "Không. CashBack Web không thu phí rút tiền; bạn nhận đúng số tiền đã gửi yêu cầu. Tiền được giữ ngay khi bạn gửi yêu cầu và hoàn lại vào ví nếu yêu cầu bị từ chối.",
  },
  {
    id: "quen-mat-khau",
    question: "Quên mật khẩu thì bao lâu rút được tiền?",
    answer: `Sau khi đặt lại mật khẩu (hoặc đổi mật khẩu trong trang Bảo mật), chức năng rút tiền tạm khóa ${PASSWORD_CHANGE_COOLDOWN_HOURS} giờ để bảo vệ tài khoản. Bạn có thể gửi yêu cầu rút tiền trở lại sau ${PASSWORD_CHANGE_COOLDOWN_HOURS} giờ kể từ lúc đổi mật khẩu.`,
  },
  {
    id: "cach-tinh-tien-hoan",
    question: "Tiền hoàn được tính thế nào?",
    answer: `Tiền hoàn bằng ${Math.round(CASHBACK_RATE * 100)}% hoa hồng mà Shopee trả cho đơn hàng hợp lệ, làm tròn xuống đến nghìn đồng. Tỷ lệ hoàn theo từng ngành hàng được công bố trên trang Quy định.`,
  },
  {
    id: "xac-thuc-email",
    question: "Vì sao cần xác thực email trước khi rút tiền?",
    answer:
      "Xác thực email giúp bảo vệ tài khoản và số dư của bạn. Bạn cần xác thực email đăng ký trước khi gửi yêu cầu rút tiền; nếu chưa thấy email, hãy kiểm tra hộp thư rác hoặc bấm gửi lại email xác thực trên trang Rút tiền hoặc Bảo mật tài khoản.",
  },
];

// ---- Cấu hình video hướng dẫn ----

export const GUIDE_VIDEO_ENV_KEY = "NEXT_PUBLIC_GUIDE_VIDEO_URL";

export type GuideVideoConfig = {
  // URL video hướng dẫn (YouTube, Vimeo hoặc file mp4/webm). Null nếu chưa cấu hình.
  url: string | null;
  title: string;
  description: string;
};

export type GuideVideoEmbed =
  | { kind: "iframe"; src: string }
  | { kind: "video"; src: string };

// Lấy URL video hướng dẫn từ biến môi trường. Chuỗi rỗng hoặc chỉ có khoảng trắng
// được coi là chưa cấu hình. Mặc định đọc trực tiếp process.env.NEXT_PUBLIC_GUIDE_VIDEO_URL
// (tên biến viết đầy đủ để Next.js nhận diện biến công khai).
export function resolveGuideVideoUrl(
  env?: Record<string, string | undefined>,
): string | null {
  const raw = env
    ? env[GUIDE_VIDEO_ENV_KEY]
    : process.env.NEXT_PUBLIC_GUIDE_VIDEO_URL;
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

// Chỉ nhận URL http(s) để tránh nhúng javascript: hoặc đường dẫn lạ vào iframe.
export function buildGuideVideoEmbed(url: string): GuideVideoEmbed | null {
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");

  // YouTube: dạng watch?v=ID, youtu.be/ID, /embed/ID, /shorts/ID, /live/ID.
  if (host === "youtu.be") {
    const id = parsed.pathname.split("/").filter(Boolean)[0];
    return id ? { kind: "iframe", src: `https://www.youtube.com/embed/${id}` } : null;
  }
  if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
    const segments = parsed.pathname.split("/").filter(Boolean);
    const id =
      parsed.searchParams.get("v") ??
      (["embed", "shorts", "live"].includes(segments[0] ?? "")
        ? segments[1]
        : undefined);
    return id ? { kind: "iframe", src: `https://www.youtube.com/embed/${id}` } : null;
  }

  // File video trực tiếp.
  if (/\.(mp4|webm|ogg)$/i.test(parsed.pathname)) {
    return { kind: "video", src: parsed.toString() };
  }

  // Các dịch vụ nhúng khác (Vimeo, Facebook...): dùng URL như iframe.
  return { kind: "iframe", src: parsed.toString() };
}

export function getGuideVideoConfig(
  env?: Record<string, string | undefined>,
): GuideVideoConfig {
  return {
    url: resolveGuideVideoUrl(env),
    title: "Video hướng dẫn nhanh",
    description:
      "Video minh họa 4 bước tạo link hoàn tiền và đặt hàng trên Shopee.",
  };
}
