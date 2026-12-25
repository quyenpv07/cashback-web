import { z } from "zod";
import { findBank } from "./banks";
import {
  MIN_WITHDRAWAL_AMOUNT,
  normalizeAccountName,
} from "./withdrawal";

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Tên cần ít nhất 2 ký tự.")
    .max(50, "Tên tối đa 50 ký tự."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Email không hợp lệ.")),
  password: z
    .string()
    .min(8, "Mật khẩu cần ít nhất 8 ký tự.")
    .max(100, "Mật khẩu tối đa 100 ký tự."),
  // Checkbox gửi "on" khi được tích; chấp nhận thêm true/"true"/"1" cho tiện gọi từ code.
  termsAccepted: z.preprocess(
    (value) =>
      value === true ||
      value === "on" ||
      value === "true" ||
      value === "1",
    z
      .boolean()
      .refine(
        (value) => value,
        "Vui lòng đồng ý với Điều khoản sử dụng và Chính sách bảo mật.",
      ),
  ),
  // Chỉ bắt buộc khi hệ thống bật BETA_INVITE_CODE; kiểm tra mã nằm ở server action.
  inviteCode: z.preprocess(
    (value) => (typeof value === "string" ? value : ""),
    z.string().trim().max(100, "Mã mời Beta quá dài."),
  ),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Email không hợp lệ.")),
  password: z.string().min(1, "Vui lòng nhập mật khẩu."),
});

export const newPasswordSchema = z
  .string()
  .min(8, "Mật khẩu cần ít nhất 8 ký tự.")
  .max(100, "Mật khẩu tối đa 100 ký tự.");

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Email không hợp lệ.")),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(1, "Liên kết không hợp lệ."),
  password: newPasswordSchema,
  confirmPassword: z.string().min(1, "Vui lòng nhập lại mật khẩu."),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Mật khẩu nhập lại không khớp.",
  path: ["confirmPassword"],
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Vui lòng nhập mật khẩu hiện tại."),
  newPassword: newPasswordSchema,
  confirmPassword: z.string().min(1, "Vui lòng nhập lại mật khẩu mới."),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Mật khẩu nhập lại không khớp.",
  path: ["confirmPassword"],
});

const bankAccountFields = {
  bankCode: z
    .string()
    .trim()
    .refine((code) => findBank(code) !== undefined, "Vui lòng chọn ngân hàng."),
  bankAccount: z
    .string()
    .trim()
    .regex(/^\d{6,19}$/, "Số tài khoản phải gồm 6 đến 19 chữ số."),
  accountName: z
    .string()
    .trim()
    .min(2, "Vui lòng nhập tên chủ tài khoản.")
    .max(50, "Tên chủ tài khoản tối đa 50 ký tự.")
    .regex(/^[\p{L}\s]+$/u, "Tên chủ tài khoản chỉ gồm chữ cái.")
    .transform(normalizeAccountName)
    .refine(
      (name) => /^[A-Z ]{2,50}$/.test(name),
      "Tên chủ tài khoản không hợp lệ.",
    ),
};

// Dùng chung chuẩn ngân hàng + chuẩn hóa tên cho lệnh rút và tài khoản đã lưu.
export const savedBankAccountSchema = z.object(bankAccountFields);

export const withdrawSchema = z.object({
  amount: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập số tiền rút.")
    .regex(/^\d+$/, "Số tiền không hợp lệ.")
    .transform(Number)
    .refine(Number.isSafeInteger, "Số tiền không hợp lệ.")
    .refine(
      (value) => value >= MIN_WITHDRAWAL_AMOUNT,
      `Số tiền rút tối thiểu là ${MIN_WITHDRAWAL_AMOUNT.toLocaleString("vi-VN")} ₫.`,
    ),
  ...bankAccountFields,
});

export type FieldErrors = Record<string, string[] | undefined>;

export type ActionState = {
  error?: string;
  message?: string;
  fieldErrors?: FieldErrors;
};
