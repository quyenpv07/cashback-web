"use client";

import { useState } from "react";

const supportedDomains = ["shopee.vn", "lazada.vn", "tiktok.com"];

type Result =
  | { kind: "idle" }
  | { kind: "error"; message: string }
  | { kind: "ok"; url: string };

export function LinkForm() {
  const [url, setUrl] = useState("");
  const [result, setResult] = useState<Result>({ kind: "idle" });

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = url.trim();

    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      setResult({ kind: "error", message: "Link không hợp lệ." });
      return;
    }

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      setResult({ kind: "error", message: "Link phải bắt đầu bằng http hoặc https." });
      return;
    }

    const host = parsed.hostname.replace(/^www\./, "");
    const supported = supportedDomains.some(
      (domain) => host === domain || host.endsWith(`.${domain}`),
    );
    if (!supported) {
      setResult({
        kind: "error",
        message: "Hiện chỉ hỗ trợ link Shopee, Lazada và TikTok Shop.",
      });
      return;
    }

    setResult({ kind: "ok", url: trimmed });
  }

  return (
    <div className="space-y-3">
      <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="Dán link sản phẩm Shopee, Lazada hoặc TikTok Shop"
          aria-label="Link sản phẩm"
          className="flex-1 rounded-lg border border-stone-300 bg-white px-4 py-3 text-base outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
        />
        <button
          type="submit"
          className="rounded-lg bg-orange-600 px-6 py-3 font-semibold text-white transition-colors hover:bg-orange-700"
        >
          Tạo link hoàn tiền
        </button>
      </form>

      {result.kind === "error" && (
        <p className="text-sm text-red-600">{result.message}</p>
      )}
      {result.kind === "ok" && (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Đã nhận link. Chức năng tạo link hoàn tiền sẽ hoạt động ở Giai đoạn 3.
        </p>
      )}
    </div>
  );
}
