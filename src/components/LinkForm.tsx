"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import {
  createLinkAction,
  previewProductAction,
  type CreateLinkState,
  type PreviewProductState,
} from "@/app/link-actions";
import type { ProductPreview } from "@/lib/affiliate/types";
import { formatVnd } from "@/lib/format";
import { parseProductUrl, PLATFORM_LABELS } from "@/lib/platform";

function percentLabel(rate: number | null | undefined): string {
  if (typeof rate !== "number" || !Number.isFinite(rate)) return "—";
  return `${(rate * 100).toFixed(2).replace(/\.?0+$/, "")}%`;
}

export function LinkForm() {
  const [url, setUrl] = useState("");
  const [clientError, setClientError] = useState<string | null>(null);
  const [previewState, setPreviewState] = useState<PreviewProductState>({});
  const [linkState, setLinkState] = useState<CreateLinkState>({});
  const [copied, setCopied] = useState(false);
  const [previewPending, startPreview] = useTransition();
  const [createPending, startCreate] = useTransition();

  function resetResults() {
    setPreviewState({});
    setLinkState({});
    setCopied(false);
  }

  function handlePreview() {
    const parsed = parseProductUrl(url);
    if (!parsed.ok) {
      setClientError(parsed.message);
      return;
    }
    setClientError(null);
    resetResults();

    const formData = new FormData();
    formData.set("url", url);
    startPreview(async () => {
      const result = await previewProductAction({}, formData);
      setPreviewState(result);
    });
  }

  function handleCreate() {
    const parsed = parseProductUrl(url);
    if (!parsed.ok) {
      setClientError(parsed.message);
      return;
    }
    setClientError(null);
    setCopied(false);

    const formData = new FormData();
    formData.set("url", url);
    startCreate(async () => {
      const result = await createLinkAction({}, formData);
      setLinkState(result);
    });
  }

  async function handleCopy() {
    if (!linkState.link) return;
    try {
      await navigator.clipboard.writeText(linkState.link.affiliateUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const preview: ProductPreview | undefined = previewState.preview;
  const error = clientError ?? previewState.error ?? linkState.error;

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          name="url"
          value={url}
          onChange={(event) => {
            setUrl(event.target.value);
            if (clientError) setClientError(null);
            resetResults();
          }}
          placeholder="Dán link sản phẩm Shopee, Lazada hoặc TikTok Shop"
          aria-label="Link sản phẩm"
          className="flex-1 rounded-lg border border-stone-300 bg-white px-4 py-3 text-base outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
        />
        <button
          type="button"
          onClick={handlePreview}
          disabled={previewPending || createPending}
          className="rounded-lg border border-orange-600 bg-white px-5 py-3 font-semibold text-orange-700 hover:bg-orange-50 disabled:opacity-60"
        >
          {previewPending ? "Đang xem..." : "Xem tiền hoàn"}
        </button>
      </div>

      {error && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
          {(previewState.needsLogin || linkState.needsLogin) && (
            <>
              {" "}
              <Link href="/dang-nhap" className="font-semibold underline">
                Đăng nhập
              </Link>
            </>
          )}
        </p>
      )}

      {preview && (
        <div className="space-y-3 rounded-lg border border-orange-200 bg-orange-50 px-4 py-4 text-sm text-stone-800">
          <p className="font-semibold">
            Sản phẩm {PLATFORM_LABELS[preview.platform]}
          </p>
          <div className="flex flex-wrap gap-4">
            {preview.productImage && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={preview.productImage}
                alt={preview.productName}
                className="h-24 w-24 rounded-md border border-stone-200 object-cover"
              />
            )}
            <div className="min-w-0 space-y-1">
              <p className="font-semibold">{preview.productName}</p>
              <p className="text-xs text-stone-600">
                {preview.shopName} · {preview.category}
              </p>
              <p>Giá: {formatVnd(preview.price)}</p>
              <p>
                Hoàn ước tính:{" "}
                <span className="font-semibold text-orange-700">
                  {formatVnd(preview.estimatedCashbackAmount)}
                </span>{" "}
                ({percentLabel(preview.estimatedCashbackRate)})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCreate}
            disabled={createPending || previewPending}
            className="rounded-lg bg-orange-600 px-6 py-2.5 font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
          >
            {createPending ? "Đang tạo..." : "Tạo link & Mua ngay"}
          </button>
        </div>
      )}

      {linkState.link && (
        <div className="space-y-3 rounded-lg bg-green-50 px-4 py-4 text-sm text-green-900">
          <p className="font-semibold">
            Link hoàn tiền {PLATFORM_LABELS[linkState.link.platform]} đã tạo
            {linkState.link.productName ? ` · ${linkState.link.productName}` : ""}
          </p>
          <p className="break-all rounded-md border border-green-200 bg-white px-3 py-2 font-mono text-xs text-stone-700">
            {linkState.link.affiliateUrl}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={linkState.link.affiliateUrl}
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
