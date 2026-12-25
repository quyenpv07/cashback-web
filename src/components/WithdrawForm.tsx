"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  createWithdrawalAction,
  saveBankAccountAction,
  type SavedBankActionState,
  type WithdrawState,
} from "@/app/withdraw-actions";
import { BANKS, findBank } from "@/lib/banks";
import { formatVnd } from "@/lib/format";
import { pickDefaultAccount } from "@/lib/saved-banks";

const initialState: WithdrawState = {};
const initialSavedState: SavedBankActionState = {};

export type SavedBankAccountOption = {
  id: string;
  bankCode: string;
  bankAccount: string;
  accountName: string;
  isDefault: boolean;
};

type WithdrawFormProps = {
  balance: number;
  minAmount: number;
  savedAccounts?: SavedBankAccountOption[];
};

export function WithdrawForm({
  balance,
  minAmount,
  savedAccounts = [],
}: WithdrawFormProps) {
  const [clientError, setClientError] = useState<string | null>(null);
  const [state, formAction, pending] = useActionState(
    createWithdrawalAction,
    initialState,
  );
  const [savedState, saveFormAction, savePending] = useActionState(
    saveBankAccountAction,
    initialSavedState,
  );

  // Tự điền sẵn tài khoản mặc định (nếu có) khi mở biểu mẫu.
  const defaultAccount = pickDefaultAccount(savedAccounts);
  const [bankCode, setBankCode] = useState(defaultAccount?.bankCode ?? "");
  const [bankAccount, setBankAccount] = useState(
    defaultAccount?.bankAccount ?? "",
  );
  const [accountName, setAccountName] = useState(
    defaultAccount?.accountName ?? "",
  );

  const canWithdraw = balance >= minAmount;

  function applySavedAccount(account: SavedBankAccountOption) {
    setBankCode(account.bankCode);
    setBankAccount(account.bankAccount);
    setAccountName(account.accountName);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    const formData = new FormData(event.currentTarget);
    const amount = Number(String(formData.get("amount") ?? "").trim());

    if (!Number.isInteger(amount) || amount < minAmount) {
      event.preventDefault();
      setClientError(`Số tiền rút tối thiểu là ${formatVnd(minAmount)}.`);
      return;
    }
    if (amount > balance) {
      event.preventDefault();
      setClientError("Số tiền vượt quá số dư khả dụng.");
      return;
    }
    setClientError(null);
  }

  return (
    <div className="space-y-4">
      {savedAccounts.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-bold text-ink">Tài khoản đã lưu</p>
          <div className="flex flex-wrap gap-2">
            {savedAccounts.map((account) => {
              const bank = findBank(account.bankCode);
              const selected =
                bankCode === account.bankCode &&
                bankAccount === account.bankAccount;
              return (
                <button
                  key={account.id}
                  type="button"
                  onClick={() => applySavedAccount(account)}
                  className={`min-h-[44px] rounded-2xl border-[1.5px] px-3 py-2 text-left text-xs transition-colors ${
                    selected
                      ? "border-brand bg-[#FFE9D6] text-ink"
                      : "border-line/25 bg-paper text-ink hover:bg-cream"
                  }`}
                >
                  <span className="block font-extrabold">
                    {bank?.shortName ?? account.bankCode}
                    {account.isDefault ? " · Mặc định" : ""}
                  </span>
                  <span className="block break-all font-mono">
                    {account.bankAccount} · {account.accountName}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <form action={formAction} onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="withdraw-amount"
            className="mb-1 block text-sm font-bold text-ink"
          >
            Số tiền rút (₫)
          </label>
          <input
            id="withdraw-amount"
            name="amount"
            type="number"
            inputMode="numeric"
            min={minAmount}
            max={Math.max(balance, minAmount)}
            step={1}
            placeholder={`Tối thiểu ${formatVnd(minAmount)}`}
            disabled={!canWithdraw}
            className="field"
          />
          <p className="mt-1 text-xs text-ink-soft">
            Số dư khả dụng: {formatVnd(balance)} · Mức rút tối thiểu:{" "}
            {formatVnd(minAmount)}
          </p>
        </div>

        <div>
          <label
            htmlFor="withdraw-bank"
            className="mb-1 block text-sm font-bold text-ink"
          >
            Ngân hàng
          </label>
          <select
            id="withdraw-bank"
            name="bankCode"
            value={bankCode}
            onChange={(event) => setBankCode(event.target.value)}
            required
            disabled={!canWithdraw}
            className="field"
          >
            <option value="" disabled>
              Chọn ngân hàng
            </option>
            {BANKS.map((bank) => (
              <option key={bank.code} value={bank.code}>
                {bank.shortName} — {bank.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="withdraw-account"
              className="mb-1 block text-sm font-bold text-ink"
            >
              Số tài khoản
            </label>
            <input
              id="withdraw-account"
              name="bankAccount"
              type="text"
              inputMode="numeric"
              pattern="\d{6,19}"
              required
              value={bankAccount}
              onChange={(event) => setBankAccount(event.target.value)}
              disabled={!canWithdraw}
              placeholder="Ví dụ: 0123456789"
              className="field"
            />
          </div>
          <div>
            <label
              htmlFor="withdraw-name"
              className="mb-1 block text-sm font-bold text-ink"
            >
              Tên chủ tài khoản
            </label>
            <input
              id="withdraw-name"
              name="accountName"
              type="text"
              required
              value={accountName}
              onChange={(event) => setAccountName(event.target.value)}
              disabled={!canWithdraw}
              placeholder="NGUYEN VAN A"
              className="field uppercase"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={pending || !canWithdraw}
          className="btn-primary w-full"
        >
          {pending ? "Đang gửi..." : "Gửi yêu cầu rút tiền"}
        </button>
      </form>

      {!canWithdraw && (
        <p className="text-sm text-ink-soft">
          Bạn cần có ít nhất {formatVnd(minAmount)} trong ví để gửi yêu cầu rút.
        </p>
      )}

      {clientError && (
        <p role="alert" className="alert-error">
          {clientError}
        </p>
      )}

      {!clientError && state.error && (
        <p role="alert" className="alert-error">
          {state.error}
          {state.needsLogin && (
            <>
              {" "}
              <Link href="/dang-nhap" className="font-semibold underline">
                Đăng nhập
              </Link>
            </>
          )}
        </p>
      )}

      {!clientError && state.fieldErrors && (
        <ul role="alert" className="space-y-1 text-sm font-semibold text-red-700">
          {Object.values(state.fieldErrors)
            .flat()
            .filter((message): message is string => Boolean(message))
            .map((message) => (
              <li key={message}>{message}</li>
            ))}
        </ul>
      )}

      {!clientError && state.withdrawal && (
        <p className="alert-success">
          Đã gửi yêu cầu rút {formatVnd(state.withdrawal.amount)}. Yêu cầu đang
          chờ duyệt, mã QR chuyển khoản ở danh sách bên dưới.
        </p>
      )}

      <details className="rounded-2xl border-[1.5px] border-line/20 bg-cream/70 p-4">
        <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-bold text-ink">
          Lưu tài khoản ngân hàng để điền nhanh
        </summary>
        <form action={saveFormAction} className="mt-3 space-y-3">
          {savedState.error && (
            <p role="alert" className="alert-error">
              {savedState.error}
            </p>
          )}
          {savedState.saved && (
            <p className="text-sm font-semibold text-[#166534]">
              Đã lưu tài khoản ngân hàng.
            </p>
          )}
          {savedState.fieldErrors && (
            <ul role="alert" className="space-y-1 text-sm font-semibold text-red-700">
              {Object.values(savedState.fieldErrors)
                .flat()
                .filter((message): message is string => Boolean(message))
                .map((message) => (
                  <li key={message}>{message}</li>
                ))}
            </ul>
          )}
          <div>
            <label
              htmlFor="save-bank"
              className="mb-1 block text-sm font-bold text-ink"
            >
              Ngân hàng
            </label>
            <select
              id="save-bank"
              name="bankCode"
              defaultValue=""
              required
              className="field"
            >
              <option value="" disabled>
                Chọn ngân hàng
              </option>
              {BANKS.map((bank) => (
                <option key={bank.code} value={bank.code}>
                  {bank.shortName} — {bank.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="save-account"
                className="mb-1 block text-sm font-bold text-ink"
              >
                Số tài khoản
              </label>
              <input
                id="save-account"
                name="bankAccount"
                type="text"
                inputMode="numeric"
                pattern="\d{6,19}"
                required
                className="field"
              />
            </div>
            <div>
              <label
                htmlFor="save-name"
                className="mb-1 block text-sm font-bold text-ink"
              >
                Tên chủ tài khoản
              </label>
              <input
                id="save-name"
                name="accountName"
                type="text"
                required
                placeholder="NGUYEN VAN A"
                className="field uppercase"
              />
            </div>
          </div>
          <label className="flex min-h-[44px] items-center gap-2 text-sm font-medium text-ink">
            <input
              type="checkbox"
              name="isDefault"
              className="h-5 w-5 rounded border-line/40 accent-brand"
            />
            Đặt làm tài khoản mặc định
          </label>
          <button
            type="submit"
            disabled={savePending}
            className="btn-secondary w-full text-sm"
          >
            {savePending ? "Đang lưu..." : "Lưu tài khoản"}
          </button>
        </form>
      </details>
    </div>
  );
}
