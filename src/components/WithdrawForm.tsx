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
          <p className="text-sm font-medium text-stone-700">
            Tài khoản đã lưu
          </p>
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
                  className={`rounded-lg border px-3 py-1.5 text-left text-xs transition-colors ${
                    selected
                      ? "border-orange-400 bg-orange-50 text-orange-800"
                      : "border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
                  }`}
                >
                  <span className="block font-semibold">
                    {bank?.shortName ?? account.bankCode}
                    {account.isDefault ? " · Mặc định" : ""}
                  </span>
                  <span className="block font-mono">
                    {account.bankAccount} · {account.accountName}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <form
        action={formAction}
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        <div>
          <label
            htmlFor="withdraw-amount"
            className="block text-sm font-medium text-stone-700"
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
            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-4 py-2.5 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200 disabled:bg-stone-100"
          />
          <p className="mt-1 text-xs text-stone-500">
            Số dư khả dụng: {formatVnd(balance)} · Mức rút tối thiểu:{" "}
            {formatVnd(minAmount)}
          </p>
        </div>

        <div>
          <label
            htmlFor="withdraw-bank"
            className="block text-sm font-medium text-stone-700"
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
            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-4 py-2.5 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200 disabled:bg-stone-100"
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
              className="block text-sm font-medium text-stone-700"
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
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-4 py-2.5 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200 disabled:bg-stone-100"
            />
          </div>
          <div>
            <label
              htmlFor="withdraw-name"
              className="block text-sm font-medium text-stone-700"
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
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-4 py-2.5 uppercase outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200 disabled:bg-stone-100"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={pending || !canWithdraw}
          className="rounded-lg bg-orange-600 px-5 py-2.5 font-semibold text-white transition-colors hover:bg-orange-700 disabled:opacity-60"
        >
          {pending ? "Đang gửi..." : "Gửi yêu cầu rút tiền"}
        </button>
      </form>

      {!canWithdraw && (
        <p className="text-sm text-stone-500">
          Bạn cần có ít nhất {formatVnd(minAmount)} trong ví để gửi yêu cầu rút.
        </p>
      )}

      {clientError && (
        <p role="alert" className="text-sm text-red-600">
          {clientError}
        </p>
      )}

      {!clientError && state.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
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
        <ul role="alert" className="space-y-1 text-sm text-red-600">
          {Object.values(state.fieldErrors)
            .flat()
            .filter((message): message is string => Boolean(message))
            .map((message) => (
              <li key={message}>{message}</li>
            ))}
        </ul>
      )}

      {!clientError && state.withdrawal && (
        <p className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-900">
          Đã gửi yêu cầu rút {formatVnd(state.withdrawal.amount)}. Yêu cầu đang
          chờ duyệt, mã QR chuyển khoản ở danh sách bên dưới.
        </p>
      )}

      <details className="rounded-lg border border-stone-200 bg-stone-50 p-4">
        <summary className="cursor-pointer text-sm font-medium text-stone-700">
          Lưu tài khoản ngân hàng để điền nhanh
        </summary>
        <form action={saveFormAction} className="mt-4 space-y-3">
          {savedState.error && (
            <p role="alert" className="text-sm text-red-600">
              {savedState.error}
            </p>
          )}
          {savedState.saved && (
            <p className="text-sm text-green-700">
              Đã lưu tài khoản ngân hàng.
            </p>
          )}
          {savedState.fieldErrors && (
            <ul role="alert" className="space-y-1 text-sm text-red-600">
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
              className="block text-sm font-medium text-stone-700"
            >
              Ngân hàng
            </label>
            <select
              id="save-bank"
              name="bankCode"
              defaultValue=""
              required
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-4 py-2.5 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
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
                className="block text-sm font-medium text-stone-700"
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
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-4 py-2.5 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
              />
            </div>
            <div>
              <label
                htmlFor="save-name"
                className="block text-sm font-medium text-stone-700"
              >
                Tên chủ tài khoản
              </label>
              <input
                id="save-name"
                name="accountName"
                type="text"
                required
                placeholder="NGUYEN VAN A"
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-4 py-2.5 uppercase outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-stone-700">
            <input
              type="checkbox"
              name="isDefault"
              className="h-4 w-4 rounded border-stone-300 accent-orange-600"
            />
            Đặt làm tài khoản mặc định
          </label>
          <button
            type="submit"
            disabled={savePending}
            className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-60"
          >
            {savePending ? "Đang lưu..." : "Lưu tài khoản"}
          </button>
        </form>
      </details>
    </div>
  );
}
