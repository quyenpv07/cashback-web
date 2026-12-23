"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  createWithdrawalAction,
  type WithdrawState,
} from "@/app/withdraw-actions";
import { BANKS } from "@/lib/banks";
import { formatVnd } from "@/lib/format";

const initialState: WithdrawState = {};

type WithdrawFormProps = {
  balance: number;
  minAmount: number;
};

export function WithdrawForm({ balance, minAmount }: WithdrawFormProps) {
  const [clientError, setClientError] = useState<string | null>(null);
  const [state, formAction, pending] = useActionState(
    createWithdrawalAction,
    initialState,
  );

  const canWithdraw = balance >= minAmount;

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
    <div className="space-y-3">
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
            defaultValue=""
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
    </div>
  );
}
