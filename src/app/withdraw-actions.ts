"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { withdrawSchema, type FieldErrors } from "@/lib/validation";
import { requestWithdrawal } from "@/lib/withdrawal-request";

export type WithdrawState = {
  error?: string;
  fieldErrors?: FieldErrors;
  needsLogin?: boolean;
  withdrawal?: {
    id: string;
    amount: number;
    bankCode: string;
    bankAccount: string;
    accountName: string;
  };
};

function isSerializationFailure(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2034"
  );
}

const MAX_ATTEMPTS = 3;

// Tạo yêu cầu rút tiền. Số dư kiểm tra và ghi sổ cái (giữ tiền) nằm trong cùng
// transaction Serializable để hai yêu cầu đồng thời không thể rút quá số dư.
export async function createWithdrawalAction(
  _prevState: WithdrawState,
  formData: FormData,
): Promise<WithdrawState> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: "Vui lòng đăng nhập để gửi yêu cầu rút tiền.",
      needsLogin: true,
    };
  }

  const parsed = withdrawSchema.safeParse({
    amount: formData.get("amount"),
    bankCode: formData.get("bankCode"),
    bankAccount: formData.get("bankAccount"),
    accountName: formData.get("accountName"),
  });
  if (!parsed.success) {
    return {
      fieldErrors: parsed.error.flatten().fieldErrors as FieldErrors,
    };
  }

  const { amount, bankCode, bankAccount, accountName } = parsed.data;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const result = await getDb().$transaction(
        async (tx) =>
          requestWithdrawal(tx, {
            userId: user.id,
            amount,
            bankCode,
            bankAccount,
            accountName,
          }),
        { isolationLevel: "Serializable" },
      );

      if (!result.ok) {
        return { error: result.error };
      }

      revalidatePath("/rut-tien");
      revalidatePath("/thu-chi");
      revalidatePath("/");

      return { withdrawal: result.withdrawal };
    } catch (error) {
      if (isSerializationFailure(error) && attempt < MAX_ATTEMPTS) {
        continue;
      }
      throw error;
    }
  }

  return { error: "Không tạo được yêu cầu rút tiền. Vui lòng thử lại." };
}
