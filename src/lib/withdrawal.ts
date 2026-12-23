// Quy định rút tiền và cách tạo mã VietQR chuyển khoản.
// Dùng chung cho trình duyệt (hiển thị) và server (kiểm tra lại).

export const MIN_WITHDRAWAL_AMOUNT = 50_000;

// Nội dung chuyển khoản in trên mã QR. Dùng phần cuối của id lệnh rút để admin đối chiếu.
export function withdrawalTransferContent(withdrawalId: string): string {
  return `RUTTIEN ${withdrawalId.slice(-10).toUpperCase()}`;
}

// Bỏ dấu tiếng Việt, chuyển chữ hoa để ngân hàng in trên mã QR đúng chuẩn.
export function normalizeAccountName(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

// URL ảnh VietQR (img.vietqr.io) cho lệnh rút: chuyển đúng số tiền tới tài khoản người dùng.
export function buildVietQrUrl(params: {
  bankCode: string;
  bankAccount: string;
  accountName: string;
  amount: number;
  content: string;
}): string {
  const base = `https://img.vietqr.io/image/${encodeURIComponent(params.bankCode)}-${encodeURIComponent(params.bankAccount)}-compact2.png`;
  const query = new URLSearchParams({
    amount: String(params.amount),
    addInfo: params.content,
    accountName: params.accountName,
  });
  return `${base}?${query.toString()}`;
}
