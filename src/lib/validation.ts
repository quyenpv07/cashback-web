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
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Email không hợp lệ.")),
  password: z.string().min(1, "Vui lòng nhập mật khẩu."),
});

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
});

export type FieldErrors = Record<string, string[] | undefined>;

export type ActionState = {
  error?: string;
  fieldErrors?: FieldErrors;
};
