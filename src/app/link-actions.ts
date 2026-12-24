"use server";

import { randomUUID } from "node:crypto";
import type { Platform } from "@/generated/prisma/enums";
import { getAffiliateProvider } from "@/lib/affiliate";
import { parseProductUrl } from "@/lib/platform";
import { getDb } from "@/lib/prisma";
import { createRateLimiter } from "@/lib/rate-limit";
import { getCurrentUser } from "@/lib/session";

// Giới hạn tạo link để tránh lạm dụng API nhà cung cấp affiliate.
const linkRateLimiter = createRateLimiter({
  limit: 20,
  windowMs: 10 * 60 * 1000,
});

export type CreateLinkState = {
  error?: string;
  needsLogin?: boolean;
  link?: {
    affiliateUrl: string;
    platform: Platform;
    originalUrl: string;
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

  await getDb().link.create({
    data: {
      id: linkId,
      userId: user.id,
      originalUrl: parsed.url,
      affiliateUrl,
      platform: parsed.platform,
    },
  });

  return {
    link: {
      affiliateUrl,
      platform: parsed.platform,
      originalUrl: parsed.url,
    },
  };
}
