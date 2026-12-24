import type { OrderStatus, Platform } from "@/generated/prisma/enums";

// Hợp đồng giữa ứng dụng và nhà cung cấp affiliate.
// Bản thật (Shopee, Lazada...) sau này chỉ cần cài đúng hai hàm này.

export type CreateLinkInput = {
  originalUrl: string;
  platform: Platform;
  // Mã theo dõi gắn vào link. Mình dùng id của bản ghi Link để nối đơn với người dùng.
  subId: string;
};

export type AffiliateLink = {
  affiliateUrl: string;
};

export type AffiliateOrder = {
  providerOrderId: string;
  subId: string;
  platform: Platform;
  status: OrderStatus;
  orderAmount: number;
  commissionAmount: number;
  cashbackAmount: number;
  orderedAt: Date;
};

export type GetOrdersInput = {
  // Chỉ lấy đơn có thời gian mua trong khoảng này. Nhà cung cấp tự chọn mặc định nếu bỏ trống.
  since?: Date;
  until?: Date;
};

export interface AffiliateProvider {
  readonly name: string;
  createLink(input: CreateLinkInput): Promise<AffiliateLink>;
  getOrders(input?: GetOrdersInput): Promise<AffiliateOrder[]>;
}
