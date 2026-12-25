// Tài khoản ngân hàng người dùng lưu sẵn để rút tiền nhanh. Hàm thuần dùng chung
// cho trình duyệt và server.

export type SavedBankAccountView = {
  id: string;
  bankCode: string;
  bankAccount: string;
  accountName: string;
  isDefault: boolean;
};

export const MAX_SAVED_BANK_ACCOUNTS = 10;

// Tài khoản mặc định để tự điền sẵn vào biểu mẫu rút tiền: ưu tiên cờ isDefault,
// nếu không có thì lấy tài khoản đầu tiên.
export function pickDefaultAccount<T extends { isDefault: boolean }>(
  accounts: readonly T[],
): T | null {
  return accounts.find((account) => account.isDefault) ?? accounts[0] ?? null;
}

// Sắp xếp để tài khoản mặc định luôn đứng đầu.
export function sortSavedAccounts<T extends { isDefault: boolean }>(
  accounts: readonly T[],
): T[] {
  return [...accounts].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
}

// Khóa nhận diện duy nhất của một tài khoản ngân hàng (khớp @@unique của bảng).
export function savedBankAccountKey(input: {
  bankCode: string;
  bankAccount: string;
}): string {
  return `${input.bankCode}:${input.bankAccount}`;
}
