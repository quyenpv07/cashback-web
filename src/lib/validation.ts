import { z } from "zod";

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

export type FieldErrors = Record<string, string[] | undefined>;

export type ActionState = {
  error?: string;
  fieldErrors?: FieldErrors;
};
