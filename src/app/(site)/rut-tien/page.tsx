import type { Metadata } from "next";
import Image from "next/image";
import { ResendVerificationButton } from "@/components/ResendVerificationButton";
import { WithdrawalStatusBadge } from "@/components/WithdrawalStatusBadge";
import { WithdrawForm } from "@/components/WithdrawForm";
import { IconWallet } from "@/components/icons";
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
} from "@/app/withdraw-actions";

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
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black tracking-tight text-ink">Rút tiền</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Gửi yêu cầu rút số dư về ngân hàng. Hệ thống tạo mã QR để chuyển
          khoản.
        </p>
      </div>

      {!emailVerified && (
        <section className="space-y-3 rounded-2xl border-[1.5px] border-[#FCD34D] bg-[#FEF3C7] p-4">
          <p className="text-sm font-extrabold text-[#92400E]">
            Bạn cần xác thực email trước khi rút tiền.
          </p>
          <p className="text-sm text-[#92400E]">
            Chúng tôi đã gửi liên kết xác thực tới email đăng ký của bạn. Kiểm
            tra hộp thư (kể cả thư rác) hoặc gửi lại email xác thực bên dưới.
          </p>
          <ResendVerificationButton />
        </section>
      )}

      {!cooldown.allowed && (
        <section className="space-y-1 rounded-2xl border-[1.5px] border-[#FCD34D] bg-[#FEF3C7] p-4">
          <p className="text-sm font-extrabold text-[#92400E]">
            Chức năng rút tiền đang tạm khóa.
          </p>
          <p className="text-sm text-[#92400E]">
            {cooldown.error} Thời điểm mở khóa:{" "}
            <span className="font-bold">
              {formatUnlockTime(cooldown.unlockAt)}
            </span>
            .
          </p>
        </section>
      )}

      <section className="card flex items-center justify-between gap-3 bg-[linear-gradient(180deg,#FFE4EC_0%,#FFF1E6_100%)] p-4 sm:p-5">
        <div>
          <p className="text-sm font-bold text-ink-soft">Số dư khả dụng</p>
          <p className="mt-1 text-3xl font-black tracking-tight text-ink">
            {formatVnd(balance)}
          </p>
        </div>
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-[1.5px] border-line bg-gold text-ink shadow-[2px_2px_0_0_#4A2511]">
          <IconWallet className="h-6 w-6" />
        </span>
      </section>

      <section className="card space-y-4 p-4 sm:p-5">
        <h2 className="text-base font-extrabold text-ink">
          Tạo yêu cầu rút tiền
        </h2>
        <WithdrawForm
          balance={balance}
          minAmount={MIN_WITHDRAWAL_AMOUNT}
          savedAccounts={savedAccounts}
        />
      </section>

      {savedAccounts.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-extrabold text-ink">
            Tài khoản ngân hàng đã lưu
          </h2>
          <ul className="space-y-2.5">
            {savedAccounts.map((account) => {
              const bank = findBank(account.bankCode);
              return (
                <li key={account.id} className="card space-y-3 p-4">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-extrabold text-ink">
                      {bank?.shortName ?? account.bankCode}
                      {account.isDefault && (
                        <span className="pill ml-2 border-[1.5px] border-line bg-gold px-2 text-ink">
                          Mặc định
                        </span>
                      )}
                    </p>
                    <p className="break-all text-xs text-ink-soft">
                      <span className="font-mono">{account.bankAccount}</span> ·{" "}
                      {account.accountName}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {!account.isDefault && (
                      <form action={setDefaultBankAccountAction}>
                        <input type="hidden" name="id" value={account.id} />
                        <button
                          type="submit"
                          className="btn-secondary !min-h-[44px] !px-4 text-xs"
                        >
                          Đặt mặc định
                        </button>
                      </form>
                    )}
                    <form action={deleteBankAccountAction}>
                      <input type="hidden" name="id" value={account.id} />
                      <button
                        type="submit"
                        className="btn-danger !min-h-[44px] !px-4 text-xs"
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
        <h2 className="text-base font-extrabold text-ink">Yêu cầu đã gửi</h2>

        {withdrawals.length === 0 ? (
          <div className="rounded-2xl border-[1.5px] border-dashed border-line/30 bg-paper p-8 text-center text-sm text-ink-soft">
            Chưa có yêu cầu rút tiền nào.
          </div>
        ) : (
          <ul className="space-y-3">
            {withdrawals.map((withdrawal) => {
              const bank = findBank(withdrawal.bankCode);
              const transferContent = withdrawalTransferContent(withdrawal.id);
              return (
                <li key={withdrawal.id} className="card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-ink">
                          {bank?.shortName ?? withdrawal.bankCode}
                        </span>
                        <WithdrawalStatusBadge status={withdrawal.status} />
                      </div>
                      <p className="break-all text-sm text-ink-soft">
                        STK:{" "}
                        <span className="font-mono">{withdrawal.bankAccount}</span>{" "}
                        · {withdrawal.accountName}
                      </p>
                      <p className="text-xs text-ink-soft">
                        Gửi lúc {formatDateTime(withdrawal.createdAt)}
                        {withdrawal.processedAt
                          ? ` · Xử lý lúc ${formatDateTime(withdrawal.processedAt)}`
                          : ""}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="text-xs text-ink-soft">Số tiền rút</p>
                      <p className="text-lg font-extrabold text-ink">
                        {formatVnd(withdrawal.amount)}
                      </p>
                    </div>
                  </div>

                  {withdrawal.status === "PENDING" && (
                    <div className="dashed-divider mt-4 flex flex-col gap-4 pt-4 sm:flex-row sm:items-center">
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
                        className="h-auto w-[200px] max-w-full self-center rounded-xl border-[1.5px] border-line/25 bg-white sm:self-start"
                      />
                      <div className="min-w-0 space-y-1.5 text-sm">
                        <p className="font-extrabold text-ink">
                          Mã VietQR chuyển khoản
                        </p>
                        <p className="text-ink-soft">
                          Quét mã hoặc chuyển khoản đúng số tiền tới tài khoản
                          trên. Nội dung chuyển khoản:
                        </p>
                        <p className="inline-block max-w-full break-all rounded-xl border border-line/15 bg-cream px-3 py-1.5 font-mono text-xs font-bold text-ink">
                          {transferContent}
                        </p>
                        <p className="text-xs text-ink-soft">
                          Yêu cầu đang chờ duyệt. Admin sẽ chuyển khoản sau khi
                          đối chiếu.
                        </p>
                      </div>
                    </div>
                  )}

                  {withdrawal.status === "REJECTED" && (
                    <p className="dashed-divider mt-3 pt-3 text-sm text-ink-soft">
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
