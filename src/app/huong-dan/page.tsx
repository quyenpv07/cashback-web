import type { Metadata } from "next";
import Link from "next/link";
import {
  buildGuideVideoEmbed,
  getGuideVideoConfig,
  GUIDE_FAQ,
  GUIDE_STEPS,
} from "@/lib/guide-content";

export const metadata: Metadata = {
  title: "Hướng dẫn",
  description:
    "Bốn bước tạo link hoàn tiền Shopee, theo dõi đơn hàng và rút tiền về ngân hàng.",
};

// Trang tĩnh: chỉ dùng dữ liệu tĩnh trong guide-content.ts, không đọc cookie/header.

export default function GuidePage() {
  const video = getGuideVideoConfig();
  const videoEmbed = video.url ? buildGuideVideoEmbed(video.url) : null;

  return (
    <div className="space-y-10">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold">Hướng dẫn sử dụng</h1>
        <p className="text-stone-600">
          Bốn bước để nhận hoàn tiền khi mua sắm trên Shopee.
        </p>
      </header>

      <section aria-labelledby="guide-steps-heading" className="space-y-4">
        <h2 id="guide-steps-heading" className="text-lg font-semibold">
          Các bước thực hiện
        </h2>
        <ol className="space-y-4">
          {GUIDE_STEPS.map((step) => (
            <li
              key={step.stepNumber}
              className="rounded-xl border border-stone-200 bg-white p-5"
            >
              <div className="flex gap-4">
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-100 text-sm font-bold text-orange-700"
                >
                  {step.stepNumber}
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  <h3 className="font-semibold">
                    Bước {step.stepNumber}: {step.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-stone-600">
                    {step.description}
                  </p>
                  <p className="rounded-lg bg-orange-50 px-3 py-2 text-sm text-orange-900">
                    <span className="font-semibold">Lưu ý:</span> {step.tip}
                  </p>

                  {step.imageUrl ? (
                    <figure className="space-y-1">
                      {/* Ảnh chụp màn hình đặt trong public/guide/, dùng thẻ img thường vì kích thước ảnh thay đổi. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={step.imageUrl}
                        alt={step.imageAlt}
                        className="w-full rounded-lg border border-stone-200"
                      />
                      <figcaption className="text-xs text-stone-500">
                        {step.imageAlt}
                      </figcaption>
                    </figure>
                  ) : (
                    <div
                      role="img"
                      aria-label={step.imageAlt}
                      className="flex aspect-video w-full items-center justify-center rounded-lg border border-dashed border-stone-300 bg-stone-50 p-4 text-center text-sm text-stone-500"
                    >
                      <span>
                        Ảnh minh họa bước {step.stepNumber} (đang cập nhật)
                        <span className="mt-1 block text-xs text-stone-400">
                          Chỗ chèn ảnh: {step.imageAlt}
                        </span>
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="guide-video-heading" className="space-y-3">
        <h2 id="guide-video-heading" className="text-lg font-semibold">
          {video.title}
        </h2>
        <p className="text-sm text-stone-600">{video.description}</p>
        {video.url && videoEmbed ? (
          <div className="aspect-video w-full overflow-hidden rounded-xl border border-stone-200 bg-black">
            {videoEmbed.kind === "iframe" ? (
              <iframe
                src={videoEmbed.src}
                title={video.title}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            ) : (
              <video
                src={videoEmbed.src}
                controls
                preload="metadata"
                className="h-full w-full"
              >
                Trình duyệt của bạn không hỗ trợ phát video.
              </video>
            )}
          </div>
        ) : (
          <div className="flex aspect-video w-full items-center justify-center rounded-xl border border-dashed border-stone-300 bg-stone-50 p-4 text-center text-sm text-stone-500">
            <span>
              Video hướng dẫn đang được cập nhật.
              <span className="mt-1 block text-xs text-stone-400">
                Khung video 16:9 — cấu hình biến môi trường NEXT_PUBLIC_GUIDE_VIDEO_URL
                để hiển thị video.
              </span>
            </span>
          </div>
        )}
      </section>

      <section aria-labelledby="guide-faq-heading" className="space-y-3">
        <h2 id="guide-faq-heading" className="text-lg font-semibold">
          Câu hỏi thường gặp
        </h2>
        <div className="space-y-2">
          {GUIDE_FAQ.map((faq) => (
            <details
              key={faq.id}
              id={faq.id}
              className="rounded-xl border border-stone-200 bg-white px-4 py-3"
            >
              <summary className="cursor-pointer font-medium text-stone-800">
                {faq.question}
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </section>

      <section className="space-y-2 rounded-xl border border-stone-200 bg-white p-5 text-sm">
        <h2 className="font-semibold">Xem thêm</h2>
        <p className="text-stone-600">
          <Link href="/quy-dinh" className="text-orange-600 hover:underline">
            Bảng tỷ lệ hoàn tiền và điều kiện nhận hoàn tiền
          </Link>{" "}
          ·{" "}
          <Link href="/" className="text-orange-600 hover:underline">
            Tạo link hoàn tiền ngay
          </Link>
        </p>
      </section>
    </div>
  );
}
