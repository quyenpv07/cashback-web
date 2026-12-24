# CashBack Web

Web hoàn tiền (cashback) cho đơn mua trên sàn thương mại điện tử. Người dùng dán link sản phẩm, hệ thống tạo link affiliate gắn mã người dùng, ghi nhận đơn hàng và cộng tiền hoàn vào ví để rút về ngân hàng.

Đây là dự án cá nhân để học thiết kế hệ thống. **Trạng thái: đang phát triển, chưa có tính năng nào hoàn chỉnh.**

## Mục tiêu

- Xây một hệ thống có luồng tiền đầy đủ: link, đơn hàng, ví, rút tiền.
- Áp dụng các khái niệm: sổ cái chỉ-thêm (ledger), máy trạng thái, idempotency, adapter cho nhà cung cấp affiliate.
- Chạy cho người dùng thật sau khi đối soát ổn định.

## Công nghệ

- Next.js, TypeScript, Tailwind CSS
- PostgreSQL (dự kiến), Prisma (dự kiến)
- VietQR để tạo mã QR chuyển khoản (dự kiến)

## Chạy trên máy

Yêu cầu: Node.js 20 trở lên.

```bash
git clone <địa-chỉ-repo>
cd cashback-web
npm install
npm run dev
```

Mở http://localhost:3000.

Các lệnh khác:

```bash
npm run build   # sinh Prisma client rồi build bản production
npm run lint    # kiểm tra mã nguồn
npm test        # chạy kiểm thử (vitest, không cần database)
npm run db:backup  # sao lưu database (cần pg_dump trong PATH)
npm run db:restore -- <file.dump>  # phục hồi database từ bản sao lưu
```

Prisma client được sinh vào `src/generated/prisma` (không commit). Lệnh `npm install` tự sinh nó
qua `postinstall`, và `npm run build` sinh lại trước khi build, nên Vercel hay hosting khác chỉ cần
chạy `npm run build`. Cần đặt `DATABASE_URL` khi chạy ứng dụng và khi chạy migration.

## Admin

Trang `/admin` dành cho tài khoản có vai trò `ADMIN`; người khác truy cập sẽ nhận 404. Cấp quyền bằng SQL:

```sql
UPDATE "User" SET "role" = 'ADMIN' WHERE "email" = 'admin@example.com';
```

Admin có thể:

- **Duyệt yêu cầu rút tiền:** xem mã VietQR và nội dung chuyển khoản, bấm "Đã chuyển khoản" hoặc
  "Từ chối" (từ chối sẽ hoàn lại tiền đã giữ vào ví).
- **Duyệt đơn hàng:** duyệt (cộng tiền hoàn vào ví), đánh dấu đã chi trả, hoặc từ chối
  (đảo tiền hoàn nếu đã cộng).
- **Cảnh báo gian lận:** xem các cảnh báo do hệ thống tạo và đánh dấu đã xử lý.
- **Sức khỏe sổ cái:** kiểm tra mọi đơn/lệnh rút có dòng sổ cái tương ứng và không có số dư âm.
- **Nhật ký thao tác:** xem lại ai đã duyệt/từ chối gì và khi nào.

Quyền được kiểm tra ở server cho mọi thao tác, và mỗi thao tác chạy trong transaction Serializable
qua máy trạng thái, nên hai admin bấm cùng lúc không ghi sổ cái hai lần. Nhật ký thao tác được ghi
trong cùng transaction với thay đổi trạng thái.

## Chống gian lận

Quy tắc nằm ở `src/lib/fraud-rules.ts` (hàm thuần, có kiểm thử):

- **Tài khoản mới** phải đủ 24 giờ tuổi mới được gửi yêu cầu rút tiền.
- **Mỗi người một lệnh rút chờ duyệt** tại một thời điểm, tối đa 3 yêu cầu trong 24 giờ.
- **Tài khoản ngân hàng dùng chung:** nếu tài khoản nhận tiền đã có lệnh rút PENDING/PAID của
  người dùng khác thì yêu cầu bị chặn và tạo cảnh báo `SHARED_BANK_ACCOUNT` cho admin.
- **Đơn hàng bất thường:** khi đồng bộ, đơn có số tiền âm/không nguyên, tiền hoàn lớn hơn hoa hồng
  hoặc hoa hồng lớn hơn giá trị đơn sẽ bị bỏ qua và tạo cảnh báo `SUSPICIOUS_ORDER` (không tạo
  cảnh báo trùng nếu đơn vẫn còn trong báo cáo).
- **Giới hạn tần suất** (`src/lib/rate-limit.ts`, trong bộ nhớ tiến trình): tạo link tối đa 20
  lần/10 phút mỗi người dùng; đăng nhập tối đa 10 lần/15 phút mỗi email. Khi chạy nhiều instance
  nên thay kho lưu trữ bằng Redis.

## Giám sát

- **`GET /api/health`** trả JSON `{ status, database, time }`; mã 200 khi database truy vấn được,
  503 khi lỗi. Dùng cho uptime monitor. Không cache.
- **Log có cấu trúc** (`src/lib/logger.ts`): mỗi sự kiện là một dòng JSON (`ts`, `level`, `event`,
  các trường kèm theo) như `orders_synced`, `orders_sync_failed`, `health_check_failed`.
- **Nhật ký thao tác** (`AuditLog`): ghi các lần admin duyệt/từ chối đơn, rút tiền, xử lý cảnh báo
  và các lần đồng bộ đơn.
- **Kiểm tra sổ cái** (`src/lib/ledger-check.ts`): đối chiếu đơn hàng, lệnh rút và bảng giao dịch ví
  để phát hiện thiếu dòng cộng/đảo tiền, lệch số tiền, hoàn tiền không có gốc, số dư âm. Kết quả
  hiển thị trên trang Admin.

## Sao lưu và phục hồi

Cần PostgreSQL client (`pg_dump`, `pg_restore`) trong PATH. Script đọc `DATABASE_URL` từ `.env`.

```bash
npm run db:backup                                   # tạo backups/cashback-YYYYMMDD-HHmmssZ.dump
npm run db:restore -- backups/cashback-....dump     # phục hồi (ghi đè dữ liệu hiện có)
```

Biến môi trường tùy chọn: `BACKUP_DIR` (mặc định `backups`), `BACKUP_RETENTION_DAYS` (mặc định 14,
`0` để giữ tất cả), `PG_DUMP`, `PG_RESTORE`. Bản sao lưu cũ hơn số ngày giữ lại bị xóa sau mỗi lần
sao lưu; thư mục `backups/` đã nằm trong `.gitignore`.

Nên lên lịch chạy hằng ngày (ví dụ cron `0 2 * * *`) và định kỳ thử phục hồi vào một database
trống để chắc chắn bản sao lưu dùng được.

## Nhà cung cấp affiliate

Chọn nhà cung cấp bằng biến môi trường `AFFILIATE_PROVIDER`:

- `mock` (mặc định): sinh link và đơn giả trong bộ nhớ, dùng khi phát triển.
- `shopee`: gọi Shopee Affiliate Open API (GraphQL). Cần đặt `SHOPEE_AFFILIATE_APP_ID` và
  `SHOPEE_AFFILIATE_SECRET` (có thể đổi địa chỉ API bằng `SHOPEE_AFFILIATE_ENDPOINT`).

Với Shopee, `subIds` gắn vào link là `id` của bản ghi `Link`. Khi đồng bộ, hệ thống lấy
`conversionReport` trong 30 ngày gần nhất (phân trang bằng `scrollId`) và nối đơn với `Link` qua
`utmContent`. Trạng thái đơn được ánh xạ: `UNPAID`/`PENDING` → `PENDING`, `COMPLETED` → `APPROVED`,
`CANCELLED` → `REJECTED`. Tiền hoàn bằng 70% tổng hoa hồng của các item, làm tròn xuống nghìn.
Nhà cung cấp này chỉ tạo link cho sàn Shopee.

## Trang dự kiến

| Trang | Nội dung |
|---|---|
| Trang chủ | Ô dán link, số dư, đơn gần đây |
| Hướng dẫn | Cách sử dụng |
| Quy định | Thời gian chờ, điều kiện hoàn tiền, mức rút tối thiểu |
| Đơn hàng | Danh sách đơn và trạng thái |
| Lịch sử thu chi | Mọi lần tiền vào và tiền ra |
| Rút tiền | Gửi yêu cầu rút, kèm mã QR |
| Admin | Duyệt yêu cầu rút, duyệt đơn hàng |

## Thiết kế

Các quyết định chính (sẽ viết chi tiết khi triển khai):

1. **Sổ cái chỉ-thêm.** Số dư bằng tổng các dòng trong bảng giao dịch ví. Không sửa hoặc xóa dòng đã ghi.
2. **Máy trạng thái.** Đơn hàng và yêu cầu rút tiền chuyển trạng thái theo quy tắc đặt tại một nơi trong code.
3. **Idempotency.** Nhập cùng một đơn nhiều lần không cộng tiền nhiều lần.
4. **Adapter.** Giao diện `AffiliateProvider` với hai việc: tạo link và lấy đơn hàng. `MockProvider` dùng khi phát triển; `ShopeeProvider` nối Shopee Affiliate Open API thật mà không phải sửa phần còn lại.

## Lộ trình

- [x] Giai đoạn 0: khung dự án Next.js, repo Git
- [x] Giai đoạn 1: giao diện và các trang tĩnh
- [x] Giai đoạn 2: cơ sở dữ liệu và đăng nhập
- [x] Giai đoạn 3: link, đơn hàng, MockProvider
- [x] Giai đoạn 4: ví và lịch sử thu chi
- [x] Giai đoạn 5: rút tiền và mã QR
- [x] Giai đoạn 6: trang Admin (duyệt đơn, duyệt rút tiền), kiểm thử và CI
- [x] Giai đoạn 7: nối nhà cung cấp affiliate thật (Shopee Affiliate Open API)
- [x] Giai đoạn 8: chống gian lận, giám sát, sao lưu
- [ ] Giai đoạn 9-11: pháp lý, beta kín, mở công khai

## Lưu ý

Không đưa mật khẩu hoặc khóa API vào code. Dùng file `.env` (đã nằm trong `.gitignore`).
