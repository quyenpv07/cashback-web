import { describe, expect, it } from "vitest";
import {
  buildGuideVideoEmbed,
  getGuideVideoConfig,
  GUIDE_FAQ,
  GUIDE_STEPS,
  resolveGuideVideoUrl,
} from "./guide-content";

describe("nội dung hướng dẫn", () => {
  it("có đủ 4 bước theo thứ tự, mỗi bước có chỗ chèn ảnh và mô tả ảnh", () => {
    expect(GUIDE_STEPS.map((step) => step.stepNumber)).toEqual([1, 2, 3, 4]);
    for (const step of GUIDE_STEPS) {
      expect(step.title).toBeTruthy();
      expect(step.description).toBeTruthy();
      expect(step.tip).toBeTruthy();
      expect(step.imageAlt).toBeTruthy();
      expect(step.imageUrl === null || step.imageUrl.startsWith("/guide/")).toBe(
        true,
      );
    }
  });

  it("có ít nhất 6 câu hỏi thường gặp với id duy nhất", () => {
    expect(GUIDE_FAQ.length).toBeGreaterThanOrEqual(6);
    const ids = new Set(GUIDE_FAQ.map((faq) => faq.id));
    expect(ids.size).toBe(GUIDE_FAQ.length);
    for (const faq of GUIDE_FAQ) {
      expect(faq.question.endsWith("?")).toBe(true);
      expect(faq.answer.length).toBeGreaterThan(20);
    }
  });

  it("nội dung FAQ lấy đúng số liệu từ hằng số chính sách", () => {
    const minWithdrawal = GUIDE_FAQ.find((faq) => faq.id === "muc-rut-toi-thieu");
    expect(minWithdrawal?.answer).toContain("10.000");
    const cooldown = GUIDE_FAQ.find((faq) => faq.id === "quen-mat-khau");
    expect(cooldown?.answer).toContain("24 giờ");
  });
});

describe("cấu hình video hướng dẫn", () => {
  it("chưa cấu hình thì trả về null", () => {
    expect(resolveGuideVideoUrl({})).toBeNull();
    expect(resolveGuideVideoUrl({ NEXT_PUBLIC_GUIDE_VIDEO_URL: "   " })).toBeNull();
    expect(getGuideVideoConfig({}).url).toBeNull();
  });

  it("đọc URL sau khi trim", () => {
    expect(
      resolveGuideVideoUrl({
        NEXT_PUBLIC_GUIDE_VIDEO_URL: " https://youtu.be/abc123 ",
      }),
    ).toBe("https://youtu.be/abc123");
  });

  it("chuyển link YouTube sang dạng nhúng", () => {
    expect(buildGuideVideoEmbed("https://www.youtube.com/watch?v=abc123")).toEqual({
      kind: "iframe",
      src: "https://www.youtube.com/embed/abc123",
    });
    expect(buildGuideVideoEmbed("https://youtu.be/abc123")).toEqual({
      kind: "iframe",
      src: "https://www.youtube.com/embed/abc123",
    });
    expect(buildGuideVideoEmbed("https://www.youtube.com/shorts/xyz")).toEqual({
      kind: "iframe",
      src: "https://www.youtube.com/embed/xyz",
    });
  });

  it("nhận file video trực tiếp và từ chối URL không an toàn", () => {
    expect(
      buildGuideVideoEmbed("https://cdn.example.com/guide.mp4"),
    ).toEqual({
      kind: "video",
      src: "https://cdn.example.com/guide.mp4",
    });
    expect(buildGuideVideoEmbed("javascript:alert(1)")).toBeNull();
    expect(buildGuideVideoEmbed("khong-phai-url")).toBeNull();
  });
});
