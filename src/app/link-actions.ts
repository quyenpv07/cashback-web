"use server";

import { randomUUID } from "node:crypto";
import type { Platform } from "@/generated/prisma/enums";
import { getAffiliateProvider } from "@/lib/affiliate";
import type { ProductPreview } from "@/lib/affiliate/types";
import { parseProductUrl } from "@/lib/platform";
import { getDb } from "@/lib/prisma";
import { createRateLimiter } from "@/lib/rate-limit";
import { getCurrentUser } from "@/lib/session";

// Giới hạn tạo link để tránh lạm dụng API nhà cung cấp affiliate.
const linkRateLimiter = createRateLimiter({
  limit: 20,
  windowMs: 10 * 60 * 1000,
});

export type PreviewProductState = {
  error?: string;
  needsLogin?: boolean;
  preview?: ProductPreview;
};

// Bước 1 của luồng tạo link: xem trước tên SP, giá, % và tiền hoàn ước tính.
export async function previewProductAction(
  _prevState: PreviewProductState,
  formData: FormData,
): Promise<PreviewProductState> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: "Vui lòng đăng nhập để xem tiền hoàn.",
      needsLogin: true,
    };
  }

  if (!linkRateLimiter.check(`preview:${user.id}`).allowed) {
    return {
      error: "Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.",
    };
  }

  const parsed = parseProductUrl(String(formData.get("url") ?? ""));
  if (!parsed.ok) {
    return { error: parsed.message };
  }

  try {
    const preview = await getAffiliateProvider().previewProduct({
      originalUrl: parsed.url,
      platform: parsed.platform,
    });
    return { preview };
  } catch {
    return { error: "Không xem trước được sản phẩm. Vui lòng thử lại." };
  }
}

export type CreateLinkState = {
  error?: string;
  needsLogin?: boolean;
  link?: {
    affiliateUrl: string;
    platform: Platform;
    originalUrl: string;
    productName?: string | null;
    productImage?: string | null;
    shopName?: string | null;
    category?: string | null;
    estimatedCashbackRate?: number | null;
    estimatedCashbackAmount?: number | null;
  };
};

export async function createLinkAction(
  _prevState: CreateLinkState,
  formData: FormData,
): Promise<CreateLinkState> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: "Vui lòng đăng nhập để tạo link hoàn tiền.",
      needsLogin: true,
    };
  }

  if (!linkRateLimiter.check(user.id).allowed) {
    return {
      error: "Bạn tạo link quá nhanh. Vui lòng thử lại sau ít phút.",
    };
  }

  const parsed = parseProductUrl(String(formData.get("url") ?? ""));
  if (!parsed.ok) {
    return { error: parsed.message };
  }

  // Tạo id trước để dùng làm mã theo dõi (sub_id) gắn vào link affiliate.
  const linkId = randomUUID();
  const provider = getAffiliateProvider();

  let affiliateUrl: string;
  try {
    const created = await provider.createLink({
      originalUrl: parsed.url,
      platform: parsed.platform,
      subId: linkId,
    });
    affiliateUrl = created.affiliateUrl;
  } catch {
    return { error: "Không tạo được link hoàn tiền. Vui lòng thử lại." };
  }

  // Lấy lại thông tin sản phẩm từ provider (không tin giá trị client gửi lên).
  let preview: ProductPreview | null = null;
  try {
    preview = await provider.previewProduct({
      originalUrl: parsed.url,
      platform: parsed.platform,
    });
  } catch {
    preview = null;
  }

  await getDb().link.create({
    data: {
      id: linkId,
      userId: user.id,
      originalUrl: parsed.url,
      affiliateUrl,
      platform: parsed.platform,
      productName: preview?.productName ?? null,
      productImage: preview?.productImage ?? null,
      shopName: preview?.shopName ?? null,
      category: preview?.category ?? null,
      estimatedCashbackRate: preview?.estimatedCashbackRate ?? null,
      estimatedCashbackAmount: preview?.estimatedCashbackAmount ?? null,
    },
  });

  return {
    link: {
      affiliateUrl,
      platform: parsed.platform,
      originalUrl: parsed.url,
      productName: preview?.productName ?? null,
      productImage: preview?.productImage ?? null,
      shopName: preview?.shopName ?? null,
      category: preview?.category ?? null,
      estimatedCashbackRate: preview?.estimatedCashbackRate ?? null,
      estimatedCashbackAmount: preview?.estimatedCashbackAmount ?? null,
    },
  };
}
