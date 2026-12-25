"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import {
  createLinkAction,
  previewProductAction,
  type CreateLinkState,
  type PreviewProductState,
} from "@/app/link-actions";
import {
  IconArrowRight,
  IconLink,
  IconPaste,
  IconSpark,
} from "@/components/icons";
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
  const [pasteNote, setPasteNote] = useState<string | null>(null);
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

  async function handlePaste() {
    setPasteNote(null);
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setUrl(text.trim());
        setClientError(null);
        resetResults();
      }
    } catch {
      setPasteNote(
        "Trình duyệt chưa cho phép đọc bộ nhớ tạm. Hãy chạm giữ vào ô nhập rồi chọn Dán.",
      );
    }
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
    <div className="space-y-4">
      <div>
        <label
          htmlFor="product-url"
          className="mb-1.5 block text-sm font-semibold text-ink"
        >
          Dán link sản phẩm
        </label>
        <div className="flex items-center gap-2 rounded-2xl border-[1.5px] border-line bg-white p-1.5 pl-3.5 focus-within:border-brand focus-within:ring-3 focus-within:ring-brand/15">
          <IconLink className="h-5 w-5 shrink-0 text-ink-soft" />
          <input
            id="product-url"
            type="text"
            name="url"
            inputMode="url"
            autoComplete="off"
            value={url}
            onChange={(event) => {
              setUrl(event.target.value);
              if (clientError) setClientError(null);
              setPasteNote(null);
              resetResults();
            }}
            placeholder="Dán link sản phẩm"
            aria-label="Link sản phẩm"
            className="min-h-[44px] min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-[#A88B7C]"
          />
          <button
            type="button"
            onClick={handlePaste}
            aria-label="Dán link từ bộ nhớ tạm"
            title="Dán link"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-line bg-gold text-ink shadow-[2px_2px_0_0_#4A2511] transition-transform active:translate-y-0.5 active:shadow-none"
          >
            <IconPaste className="h-5 w-5" />
          </button>
        </div>
        {pasteNote && (
          <p className="mt-2 text-sm text-ink-soft">{pasteNote}</p>
        )}
      </div>

      <button
        type="button"
        onClick={handlePreview}
        disabled={previewPending || createPending}
        className="btn-primary w-full !py-3.5 text-base"
      >
        {previewPending ? (
          "Đang xem tiền hoàn..."
        ) : (
          <>
            Dán &amp; Tìm kiếm
            <IconArrowRight className="h-5 w-5" />
          </>
        )}
      </button>

      {error && (
        <p role="alert" className="alert-error">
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
        <div className="card-soft space-y-3 bg-cream/60 p-4 text-sm text-ink">
          <p className="pill border-[1.5px] border-line/20 bg-gold/60 text-ink">
            <IconSpark className="h-3.5 w-3.5" />
            Sản phẩm {PLATFORM_LABELS[preview.platform]}
          </p>
          <div className="flex gap-3">
            {preview.productImage && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={preview.productImage}
                alt={preview.productName}
                className="h-24 w-24 shrink-0 rounded-xl border-[1.5px] border-line/30 bg-white object-cover"
              />
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-bold leading-snug text-ink">
                {preview.productName}
              </p>
              <p className="text-xs text-ink-soft">
                {preview.shopName} · {preview.category}
              </p>
              <p className="text-ink">
                Giá: <span className="font-semibold">{formatVnd(preview.price)}</span>
              </p>
              <p className="text-ink">
                Hoàn ước tính:{" "}
                <span className="font-extrabold text-brand">
                  {formatVnd(preview.estimatedCashbackAmount)}
                </span>{" "}
                <span className="text-xs text-ink-soft">
                  ({percentLabel(preview.estimatedCashbackRate)})
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCreate}
            disabled={createPending || previewPending}
            className="btn-primary w-full"
          >
            {createPending ? "Đang tạo..." : "Tạo link & Mua ngay"}
          </button>
        </div>
      )}

      {linkState.link && (
        <div className="space-y-3 rounded-2xl border-[1.5px] border-[#86EFAC] bg-[#DCFCE7] p-4 text-sm text-[#14532D]">
          <p className="font-bold">
            Link hoàn tiền {PLATFORM_LABELS[linkState.link.platform]} đã tạo
            {linkState.link.productName
              ? ` · ${linkState.link.productName}`
              : ""}
          </p>
          <p className="break-all rounded-xl border border-[#86EFAC] bg-white px-3 py-2 font-mono text-xs text-ink">
            {linkState.link.affiliateUrl}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={linkState.link.affiliateUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary !min-h-[44px] !px-4 !py-2 text-sm"
            >
              Mua ngay
            </a>
            <button
              type="button"
              onClick={handleCopy}
              className="btn-secondary !min-h-[44px] !px-4 !py-2 text-sm"
            >
              {copied ? "Đã sao chép" : "Sao chép link"}
            </button>
            <Link
              href="/don-hang"
              className="inline-flex min-h-[44px] items-center px-1 font-semibold underline underline-offset-4"
            >
              Xem đơn hàng
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
