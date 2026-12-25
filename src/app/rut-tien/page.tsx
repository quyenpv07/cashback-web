import type { Metadata } from "next";
import Image from "next/image";
import { ResendVerificationButton } from "@/components/ResendVerificationButton";
import { WithdrawalStatusBadge } from "@/components/WithdrawalStatusBadge";
import { WithdrawForm } from "@/components/WithdrawForm";
import { findBank } from "@/lib/banks";
import { formatDateTime, formatVnd } from "@/lib/format";
import {
  evaluateWithdrawalCooldown,
  formatUnlockTime,
} from "@/lib/fraud-rules";
import { getDb } from "@/lib/prisma";
import { sortSavedAccounts } from "@/lib/saved-banks";
import { requireUser } from "@/lib/session";
import { getWalletBalance } from "@/lib/wallet";
import {
  buildVietQrUrl,
  MIN_WITHDRAWAL_AMOUNT,
  withdrawalTransferContent,
} from "@/lib/withdrawal";
import {
  deleteBankAccountAction,
  setDefaultBankAccountAction,
} from "../withdraw-actions";

export const metadata: Metadata = {
  title: "Rút tiền",
};

// Trang đọc cookie và dữ liệu theo người dùng nên không có phần tĩnh để prerender.
export const instant = false;

export default async function WithdrawPage() {
  const user = await requireUser();
  const db = getDb();
  const [balance, withdrawals, savedBankAccounts] = await Promise.all([
    getWalletBalance(user.id, db),
    db.withdrawal.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    }),
    db.savedBankAccount.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        bankCode: true,
        bankAccount: true,
        accountName: true,
        isDefault: true,
      },
    }),
  ]);
  const savedAccounts = sortSavedAccounts(savedBankAccounts);
  const emailVerified = Boolean(user.emailVerifiedAt);
  const cooldown = evaluateWithdrawalCooldown({
    now: new Date(),
    withdrawalLockedUntil: user.withdrawalLockedUntil,
    passwordChangedAt: user.passwordChangedAt,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Rút tiền</h1>
        <p className="mt-1 text-stone-600">
          Gửi yêu cầu rút số dư về ngân hàng. Hệ thống tạo mã QR để chuyển khoản.
        </p>
      </div>

      {!emailVerified && (
        <section className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-5">
          <p className="text-sm font-medium text-amber-900">
            Bạn cần xác thực email trước khi rút tiền.
          </p>
          <p className="text-sm text-amber-800">
            Chúng tôi đã gửi liên kết xác thực tới email đăng ký của bạn. Kiểm
            tra hộp thư (kể cả thư rác) hoặc gửi lại email xác thực bên dưới.
          </p>
          <ResendVerificationButton />
        </section>
      )}

      {!cooldown.allowed && (
        <section className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-5">
          <p className="text-sm font-medium text-amber-900">
            Chức năng rút tiền đang tạm khóa.
          </p>
          <p className="text-sm text-amber-800">
            {cooldown.error} Thời điểm mở khóa:{" "}
            <span className="font-semibold">
              {formatUnlockTime(cooldown.unlockAt)}
            </span>
            .
          </p>
        </section>
      )}

      <div className="rounded-xl border border-stone-200 bg-white p-5">
        <p className="text-sm text-stone-500">Số dư khả dụng</p>
        <p className="mt-1 text-2xl font-bold">{formatVnd(balance)}</p>
      </div>

      <section className="rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold">Tạo yêu cầu rút tiền</h2>
        <WithdrawForm
          balance={balance}
          minAmount={MIN_WITHDRAWAL_AMOUNT}
          savedAccounts={savedAccounts}
        />
      </section>

      {savedAccounts.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Tài khoản ngân hàng đã lưu</h2>
          <ul className="space-y-2">
            {savedAccounts.map((account) => {
              const bank = findBank(account.bankCode);
              return (
                <li
                  key={account.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-semibold">
                      {bank?.shortName ?? account.bankCode}
                      {account.isDefault && (
                        <span className="ml-2 rounded bg-orange-100 px-2 py-0.5 text-xs font-medium text-orange-700">
                          Mặc định
                        </span>
                      )}
                    </p>
                    <p className="break-all text-xs text-stone-500">
                      <span className="font-mono">{account.bankAccount}</span> ·{" "}
                      {account.accountName}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {!account.isDefault && (
                      <form action={setDefaultBankAccountAction}>
                        <input type="hidden" name="id" value={account.id} />
                        <button
                          type="submit"
                          className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                        >
                          Đặt mặc định
                        </button>
                      </form>
                    )}
                    <form action={deleteBankAccountAction}>
                      <input type="hidden" name="id" value={account.id} />
                      <button
                        type="submit"
                        className="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                      >
                        Xóa
                      </button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Yêu cầu đã gửi</h2>

        {withdrawals.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center text-stone-500">
            Chưa có yêu cầu rút tiền nào.
          </div>
        ) : (
          <ul className="space-y-3">
            {withdrawals.map((withdrawal) => {
              const bank = findBank(withdrawal.bankCode);
              const transferContent = withdrawalTransferContent(withdrawal.id);
              return (
                <li
                  key={withdrawal.id}
                  className="rounded-xl border border-stone-200 bg-white p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">
                          {bank?.shortName ?? withdrawal.bankCode}
                        </span>
                        <WithdrawalStatusBadge status={withdrawal.status} />
                      </div>
                      <p className="break-all text-sm text-stone-600">
                        STK: <span className="font-mono">{withdrawal.bankAccount}</span>{" "}
                        · {withdrawal.accountName}
                      </p>
                      <p className="text-xs text-stone-500">
                        Gửi lúc {formatDateTime(withdrawal.createdAt)}
                        {withdrawal.processedAt
                          ? ` · Xử lý lúc ${formatDateTime(withdrawal.processedAt)}`
                          : ""}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-xs text-stone-500">Số tiền rút</p>
                      <p className="text-lg font-bold">{formatVnd(withdrawal.amount)}</p>
                    </div>
                  </div>

                  {withdrawal.status === "PENDING" && (
                    <div className="mt-4 flex flex-col gap-4 border-t border-stone-100 pt-4 sm:flex-row sm:items-center">
                      <Image
                        src={buildVietQrUrl({
                          bankCode: withdrawal.bankCode,
                          bankAccount: withdrawal.bankAccount,
                          accountName: withdrawal.accountName,
                          amount: withdrawal.amount,
                          content: transferContent,
                        })}
                        alt={`Mã VietQR rút ${formatVnd(withdrawal.amount)}`}
                        width={260}
                        height={300}
                        className="h-auto w-[220px] rounded-lg border border-stone-200"
                      />
                      <div className="space-y-1 text-sm">
                        <p className="font-medium text-stone-700">
                          Mã VietQR chuyển khoản
                        </p>
                        <p className="text-stone-600">
                          Quét mã hoặc chuyển khoản đúng số tiền tới tài khoản
                          trên. Nội dung chuyển khoản:
                        </p>
                        <p className="inline-block rounded-md bg-stone-100 px-3 py-1 font-mono text-xs text-stone-800">
                          {transferContent}
                        </p>
                        <p className="text-xs text-stone-500">
                          Yêu cầu đang chờ duyệt. Admin sẽ chuyển khoản sau khi
                          đối chiếu.
                        </p>
                      </div>
                    </div>
                  )}

                  {withdrawal.status === "REJECTED" && (
                    <p className="mt-3 border-t border-stone-100 pt-3 text-sm text-stone-600">
                      Yêu cầu bị từ chối, số tiền đã được hoàn lại vào số dư ví.
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
