import "server-only";
import { MockProvider } from "./mock-provider";
import type { AffiliateProvider } from "./types";

// Một điểm duy nhất chọn nhà cung cấp affiliate. Khi nối nhà cung cấp thật,
// thêm nhánh ở đây thay vì sửa phần tạo link hay đồng bộ đơn hàng.

let instance: AffiliateProvider | undefined;

export function getAffiliateProvider(): AffiliateProvider {
  if (!instance) {
    instance = new MockProvider();
  }
  return instance;
}
