"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { createLinkAction, type CreateLinkState } from "@/app/link-actions";
import { parseProductUrl, PLATFORM_LABELS } from "@/lib/platform";

const initialState: CreateLinkState = {};

export function LinkForm() {
  const [url, setUrl] = useState("");
  const [clientError, setClientError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [state, formAction, pending] = useActionState(
    createLinkAction,
    initialState,
  );

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    const parsed = parseProductUrl(url);
    if (!parsed.ok) {
      event.preventDefault();
      setClientError(parsed.message);
      return;
    }
    setClientError(null);
    setCopied(false);
  }

  async function handleCopy() {
    if (!state.link) return;
    try {
      await navigator.clipboard.writeText(state.link.affiliateUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="space-y-3">
      <form
        action={formAction}
        onSubmit={handleSubmit}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <input
          type="text"
          name="url"
          value={url}
          onChange={(event) => {
            setUrl(event.target.value);
            if (clientError) setClientError(null);
          }}
          placeholder="Dán link sản phẩm Shopee, Lazada hoặc TikTok Shop"
          aria-label="Link sản phẩm"
          className="flex-1 rounded-lg border border-stone-300 bg-white px-4 py-3 text-base outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-orange-600 px-6 py-3 font-semibold text-white transition-colors hover:bg-orange-700 disabled:opacity-60"
        >
          {pending ? "Đang tạo..." : "Tạo link hoàn tiền"}
        </button>
      </form>

      {clientError && <p className="text-sm text-red-600">{clientError}</p>}

      {!clientError && state.error && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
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

      {!clientError && state.link && (
        <div className="space-y-3 rounded-lg bg-green-50 px-4 py-4 text-sm text-green-900">
          <p className="font-semibold">
            Link hoàn tiền {PLATFORM_LABELS[state.link.platform]} đã tạo
          </p>
          <p className="break-all rounded-md border border-green-200 bg-white px-3 py-2 font-mono text-xs text-stone-700">
            {state.link.affiliateUrl}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={state.link.affiliateUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-md bg-orange-600 px-3 py-1.5 font-semibold text-white hover:bg-orange-700"
            >
              Mua ngay
            </a>
            <button
              type="button"
              onClick={handleCopy}
              className="rounded-md border border-stone-300 bg-white px-3 py-1.5 font-medium text-stone-700 hover:bg-stone-100"
            >
              {copied ? "Đã sao chép" : "Sao chép link"}
            </button>
            <Link
              href="/don-hang"
              className="text-stone-600 underline hover:text-stone-900"
            >
              Xem đơn hàng
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
