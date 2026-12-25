import type { Metadata } from "next";
import Link from "next/link";
import { IconArrowRight, IconBook, IconSpark } from "@/components/icons";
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
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="pill border-[1.5px] border-line bg-brand px-3 py-1 text-white shadow-[2px_2px_0_0_#4A2511]">
          <IconBook className="h-3.5 w-3.5 text-gold" />
          Cẩm nang hoàn tiền
        </p>
        <h1 className="text-2xl font-black tracking-tight text-ink">
          Hướng dẫn sử dụng
        </h1>
        <p className="text-sm text-ink-soft">
          Bốn bước để nhận hoàn tiền khi mua sắm trên Shopee.
        </p>
      </header>

      <section aria-labelledby="guide-steps-heading" className="space-y-3">
        <h2 id="guide-steps-heading" className="text-base font-extrabold text-ink">
          Các bước thực hiện
        </h2>
        <ol className="space-y-3">
          {GUIDE_STEPS.map((step) => (
            <li key={step.stepNumber} className="card p-4 sm:p-5">
              <div className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-line bg-gold text-sm font-black text-ink shadow-[2px_2px_0_0_#4A2511]"
                >
                  {step.stepNumber}
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  <h3 className="text-base font-extrabold leading-snug text-ink">
                    Bước {step.stepNumber}: {step.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-ink-soft">
                    {step.description}
                  </p>
                  <p className="rounded-2xl border-[1.5px] border-[#FCD34D] bg-[#FEF3C7] px-3 py-2 text-sm text-[#92400E]">
                    <span className="font-extrabold">Lưu ý:</span> {step.tip}
                  </p>

                  {step.imageUrl ? (
                    <figure className="space-y-1">
                      {/* Ảnh chụp màn hình đặt trong public/guide/, dùng thẻ img thường vì kích thước ảnh thay đổi. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={step.imageUrl}
                        alt={step.imageAlt}
                        className="w-full rounded-xl border-[1.5px] border-line/25"
                      />
                      <figcaption className="text-xs text-ink-soft">
                        {step.imageAlt}
                      </figcaption>
                    </figure>
                  ) : (
                    <div
                      role="img"
                      aria-label={step.imageAlt}
                      className="flex aspect-video w-full items-center justify-center rounded-xl border-[1.5px] border-dashed border-line/30 bg-cream p-4 text-center text-sm text-ink-soft"
                    >
                      <span>
                        Ảnh minh họa bước {step.stepNumber} (đang cập nhật)
                        <span className="mt-1 block text-xs">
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

      <section aria-labelledby="guide-video-heading" className="card space-y-3 p-4 sm:p-5">
        <h2 id="guide-video-heading" className="text-base font-extrabold text-ink">
          {video.title}
        </h2>
        <p className="text-sm text-ink-soft">{video.description}</p>
        {video.url && videoEmbed ? (
          <div className="aspect-video w-full overflow-hidden rounded-xl border-[1.5px] border-line/25 bg-black">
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
          <div className="flex aspect-video w-full items-center justify-center rounded-xl border-[1.5px] border-dashed border-line/30 bg-cream p-4 text-center text-sm text-ink-soft">
            <span>
              Video hướng dẫn đang được cập nhật.
              <span className="mt-1 block text-xs">
                Khung video 16:9 — cấu hình biến môi trường
                NEXT_PUBLIC_GUIDE_VIDEO_URL để hiển thị video.
              </span>
            </span>
          </div>
        )}
      </section>

      <section aria-labelledby="guide-faq-heading" className="space-y-3">
        <h2 id="guide-faq-heading" className="text-base font-extrabold text-ink">
          Câu hỏi thường gặp
        </h2>
        <div className="space-y-2.5">
          {GUIDE_FAQ.map((faq) => (
            <details
              key={faq.id}
              id={faq.id}
              className="card px-4 py-2"
            >
              <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-bold text-ink">
                {faq.question}
              </summary>
              <p className="pb-3 text-sm leading-relaxed text-ink-soft">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </section>

      <section className="card space-y-3 p-4 text-sm sm:p-5">
        <h2 className="text-base font-extrabold text-ink">Xem thêm</h2>
        <div className="flex flex-col gap-2">
          <Link
            href="/quy-dinh"
            className="flex min-h-[44px] items-center justify-between gap-2 rounded-2xl border-[1.5px] border-line/20 bg-cream/60 px-3.5 font-bold text-ink hover:bg-cream"
          >
            <span className="flex items-center gap-2">
              <IconSpark className="h-4 w-4 text-brand" />
              Bảng tỷ lệ hoàn tiền và điều kiện nhận hoàn tiền
            </span>
            <IconArrowRight className="h-4 w-4 shrink-0 text-ink-soft" />
          </Link>
          <Link
            href="/"
            className="btn-primary w-full text-sm"
          >
            Tạo link hoàn tiền ngay
            <IconArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
