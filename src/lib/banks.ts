// Danh sách ngân hàng hỗ trợ VietQR. code là mã BIN dùng để tạo ảnh QR,
// cũng là giá trị lưu trong Withdrawal.bankCode.

export type Bank = {
  code: string;
  shortName: string;
  name: string;
};

export const BANKS: readonly Bank[] = [
  { code: "970436", shortName: "Vietcombank", name: "Ngân hàng TMCP Ngoại thương Việt Nam" },
  { code: "970415", shortName: "VietinBank", name: "Ngân hàng TMCP Công thương Việt Nam" },
  { code: "970418", shortName: "BIDV", name: "Ngân hàng TMCP Đầu tư và Phát triển Việt Nam" },
  { code: "970405", shortName: "Agribank", name: "Ngân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam" },
  { code: "970407", shortName: "Techcombank", name: "Ngân hàng TMCP Kỹ thương Việt Nam" },
  { code: "970422", shortName: "MB Bank", name: "Ngân hàng TMCP Quân đội" },
  { code: "970416", shortName: "ACB", name: "Ngân hàng TMCP Á Châu" },
  { code: "970432", shortName: "VPBank", name: "Ngân hàng TMCP Việt Nam Thịnh Vượng" },
  { code: "970423", shortName: "TPBank", name: "Ngân hàng TMCP Tiên Phong" },
  { code: "970403", shortName: "Sacombank", name: "Ngân hàng TMCP Sài Gòn Thương Tín" },
  { code: "970437", shortName: "HDBank", name: "Ngân hàng TMCP Phát triển Thành phố Hồ Chí Minh" },
  { code: "970441", shortName: "VIB", name: "Ngân hàng TMCP Quốc tế Việt Nam" },
  { code: "970443", shortName: "SHB", name: "Ngân hàng TMCP Sài Gòn - Hà Nội" },
  { code: "970440", shortName: "SeABank", name: "Ngân hàng TMCP Đông Nam Á" },
  { code: "970426", shortName: "MSB", name: "Ngân hàng TMCP Hàng Hải Việt Nam" },
  { code: "970448", shortName: "OCB", name: "Ngân hàng TMCP Phương Đông" },
  { code: "970449", shortName: "LPBank", name: "Ngân hàng TMCP Lộc Phát Việt Nam" },
  { code: "970431", shortName: "Eximbank", name: "Ngân hàng TMCP Xuất Nhập khẩu Việt Nam" },
  { code: "970428", shortName: "Nam A Bank", name: "Ngân hàng TMCP Nam Á" },
  { code: "970412", shortName: "PVcomBank", name: "Ngân hàng TMCP Đại Chúng Việt Nam" },
  { code: "970438", shortName: "BaoViet Bank", name: "Ngân hàng TMCP Bảo Việt" },
  { code: "970452", shortName: "KienLongBank", name: "Ngân hàng TMCP Kiên Long" },
];

export function findBank(code: string): Bank | undefined {
  return BANKS.find((bank) => bank.code === code);
}
