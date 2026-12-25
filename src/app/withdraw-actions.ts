"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/prisma";
import { MAX_SAVED_BANK_ACCOUNTS } from "@/lib/saved-banks";
import { getCurrentUser } from "@/lib/session";
import {
  savedBankAccountSchema,
  withdrawSchema,
  type FieldErrors,
} from "@/lib/validation";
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

export type SavedBankActionState = {
  error?: string;
  fieldErrors?: FieldErrors;
  needsLogin?: boolean;
  saved?: boolean;
  savedId?: string;
};

// Lưu tài khoản ngân hàng để lần sau điền nhanh. Validate bằng cùng chuẩn
// banks.ts + normalizeAccountName như lệnh rút. Lưu trùng thì cập nhật tên chủ tài khoản.
export async function saveBankAccountAction(
  _prevState: SavedBankActionState,
  formData: FormData,
): Promise<SavedBankActionState> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: "Vui lòng đăng nhập để lưu tài khoản ngân hàng.",
      needsLogin: true,
    };
  }

  const parsed = savedBankAccountSchema.safeParse({
    bankCode: formData.get("bankCode"),
    bankAccount: formData.get("bankAccount"),
    accountName: formData.get("accountName"),
  });
  if (!parsed.success) {
    return {
      fieldErrors: parsed.error.flatten().fieldErrors as FieldErrors,
    };
  }

  const { bankCode, bankAccount, accountName } = parsed.data;
  const makeDefault = formData.get("isDefault") === "on";
  const db = getDb();

  const savedId = await db.$transaction(async (tx) => {
    const existing = await tx.savedBankAccount.findUnique({
      where: {
        userId_bankCode_bankAccount: {
          userId: user.id,
          bankCode,
          bankAccount,
        },
      },
      select: { id: true },
    });

    if (!existing) {
      const count = await tx.savedBankAccount.count({
        where: { userId: user.id },
      });
      if (count >= MAX_SAVED_BANK_ACCOUNTS) {
        throw new Error("BANK_ACCOUNT_LIMIT");
      }
    }

    if (makeDefault) {
      await tx.savedBankAccount.updateMany({
        where: { userId: user.id, isDefault: true },
        data: { isDefault: false },
      });
    }

    const hasDefault = await tx.savedBankAccount.count({
      where: { userId: user.id, isDefault: true },
    });

    const saved = await tx.savedBankAccount.upsert({
      where: {
        userId_bankCode_bankAccount: {
          userId: user.id,
          bankCode,
          bankAccount,
        },
      },
      create: {
        userId: user.id,
        bankCode,
        bankAccount,
        accountName,
        // Tài khoản đầu tiên luôn là mặc định.
        isDefault: makeDefault || hasDefault === 0,
      },
      update: {
        accountName,
        ...(makeDefault ? { isDefault: true } : {}),
      },
      select: { id: true },
    });
    return saved.id;
  }).catch((error: unknown) => {
    if (error instanceof Error && error.message === "BANK_ACCOUNT_LIMIT") {
      return null;
    }
    throw error;
  });

  if (savedId === null) {
    return {
      error: `Bạn chỉ có thể lưu tối đa ${MAX_SAVED_BANK_ACCOUNTS} tài khoản ngân hàng.`,
    };
  }

  revalidatePath("/rut-tien");
  return { saved: true, savedId };
}

export async function deleteBankAccountAction(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;

  const id = formData.get("id");
  if (typeof id !== "string" || !id) return;

  const db = getDb();
  await db.$transaction(async (tx) => {
    const target = await tx.savedBankAccount.findFirst({
      where: { id, userId: user.id },
      select: { id: true, isDefault: true },
    });
    if (!target) return;

    await tx.savedBankAccount.delete({ where: { id: target.id } });

    // Nếu xóa tài khoản mặc định, chọn tài khoản mới nhất còn lại làm mặc định.
    if (target.isDefault) {
      const next = await tx.savedBankAccount.findFirst({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        select: { id: true },
      });
      if (next) {
        await tx.savedBankAccount.update({
          where: { id: next.id },
          data: { isDefault: true },
        });
      }
    }
  });

  revalidatePath("/rut-tien");
}

export async function setDefaultBankAccountAction(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;

  const id = formData.get("id");
  if (typeof id !== "string" || !id) return;

  const db = getDb();
  await db.$transaction(async (tx) => {
    const target = await tx.savedBankAccount.findFirst({
      where: { id, userId: user.id },
      select: { id: true },
    });
    if (!target) return;

    await tx.savedBankAccount.updateMany({
      where: { userId: user.id, isDefault: true },
      data: { isDefault: false },
    });
    await tx.savedBankAccount.update({
      where: { id: target.id },
      data: { isDefault: true },
    });
  });

  revalidatePath("/rut-tien");
}
