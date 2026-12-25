# CashBack Web

Web hoàn tiền (cashback) cho đơn mua trên sàn thương mại điện tử. Người dùng dán link sản phẩm, hệ thống tạo link affiliate gắn mã người dùng, ghi nhận đơn hàng và cộng tiền hoàn vào ví để rút về ngân hàng.

Đây là dự án cá nhân để học thiết kế hệ thống. **Trạng thái: đang phát triển, chưa mở cho người dùng thật.**

## Mục tiêu

- Xây một hệ thống có luồng tiền đầy đủ: link, đơn hàng, ví, rút tiền.
- Áp dụng các khái niệm: sổ cái chỉ-thêm (ledger), máy trạng thái, idempotency, adapter cho nhà cung cấp affiliate.
- Chạy cho người dùng thật sau khi đối soát ổn định.

## Công nghệ

- **Next.js 16** (App Router, Cache Components, Partial Prefetching, Turbopack), React 19, TypeScript
- **Tailwind CSS 4**
- **PostgreSQL + Prisma 7** (driver adapter `@prisma/adapter-pg`)
- **Vitest** cho kiểm thử đơn vị (không cần database), ESLint, GitHub Actions CI
- **VietQR** (`img.vietqr.io`) để tạo mã QR chuyển khoản
- **Resend** để gửi email xác thực và đặt lại mật khẩu (bỏ trống thì in link ra console khi phát triển)
- **Shopee Affiliate Open API** (GraphQL) hoặc nhà cung cấp `mock` khi phát triển
- Zod để kiểm tra dữ liệu đầu vào

## Chạy trên máy

Yêu cầu: Node.js 20 trở lên, PostgreSQL (Supabase/Neon hoặc local).

```bash
git clone <địa-chỉ-repo>
cd cashback-web
npm install
cp .env.example .env    # điền DATABASE_URL và các biến cần thiết
npm run dev
```

Mở http://localhost:3000.

Các lệnh khác:

```bash
npm run build   # sinh Prisma client rồi build bản production
npm run start   # chạy bản production sau khi build
npm run lint    # kiểm tra mã nguồn
npm test        # chạy kiểm thử (vitest, không cần database)
npm run db:backup  # sao lưu database (cần pg_dump trong PATH)
npm run db:restore -- <file.dump>  # phục hồi database từ bản sao lưu
```

Prisma client được sinh vào `src/generated/prisma` (không commit). Lệnh `npm install` tự sinh nó
qua `postinstall`, và `npm run build` sinh lại trước khi build, nên Vercel hay hosting khác chỉ cần
chạy `npm run build`. Cần đặt `DATABASE_URL` khi chạy ứng dụng và khi chạy migration.

### Biến môi trường

Xem mô tả đầy đủ trong [`.env.example`](.env.example). Các nhóm chính:

| Nhóm | Biến | Ghi chú |
|---|---|---|
| Database | `DATABASE_URL`, `DIRECT_URL`, `DB_POOL_MAX` | Runtime dùng `DATABASE_URL`; migration ưu tiên `DIRECT_URL` |
| Affiliate | `AFFILIATE_PROVIDER`, `SHOPEE_AFFILIATE_APP_ID`, `SHOPEE_AFFILIATE_SECRET`, `SHOPEE_AFFILIATE_ENDPOINT` | `mock` (mặc định) hoặc `shopee` |
| Cron đồng bộ đơn | `CRON_SECRET` | Header `Authorization: Bearer <CRON_SECRET>` |
| Email | `RESEND_API_KEY`, `EMAIL_FROM`, `APP_URL` | Thiếu Resend thì in link ra console |
| Beta kín | `BETA_INVITE_CODE` | Có giá trị thì bắt buộc mã mời khi đăng ký |
| Sao lưu | `BACKUP_DIR`, `BACKUP_RETENTION_DAYS`, `PG_DUMP`, `PG_RESTORE` | Mặc định `backups`, `14` ngày |
| Hướng dẫn | `NEXT_PUBLIC_GUIDE_VIDEO_URL` | Video trên `/huong-dan` (YouTube/Vimeo/mp4) |

## Trang và API

| Đường dẫn | Nội dung |
|---|---|
| `/` | Ô dán link, xem tiền hoàn ước tính, tạo link hoàn tiền, số dư và đơn gần đây |
| `/huong-dan` | 4 bước tạo link và rút tiền, chỗ chèn ảnh/video minh họa, câu hỏi thường gặp (trang tĩnh) |
| `/quy-dinh` | Bảng tỷ lệ hoàn tiền Shopee theo ngành hàng, điều kiện đơn hợp lệ, quy định rút tiền (trang tĩnh) |
| `/dieu-khoan`, `/chinh-sach-bao-mat` | Điều khoản sử dụng và chính sách bảo mật (trang tĩnh) |
| `/dang-ky`, `/dang-nhap`, `/quen-mat-khau`, `/dat-lai-mat-khau`, `/xac-thuc-email` | Đăng ký, đăng nhập, quên/đặt lại mật khẩu, xác thực email |
| `/don-hang` | Danh sách đơn, lọc theo sàn/trạng thái/từ khóa, đồng bộ đơn (khi dùng mock) |
| `/thu-chi` | Lịch sử giao dịch ví và thống kê thu chi theo ngày/tháng/năm |
| `/rut-tien` | Gửi yêu cầu rút tiền, mã VietQR, tài khoản ngân hàng đã lưu |
| `/thong-bao` | Thông báo trong ứng dụng |
| `/bao-mat` | Xác thực email, đổi mật khẩu, quản lý phiên đăng nhập |
| `/admin` | Duyệt rút tiền/đơn hàng, cảnh báo gian lận, sức khỏe sổ cái, nhật ký thao tác, quản lý người dùng |
| `GET /api/health` | Health check cho uptime monitor (`{ status, database, time }`, 200/503) |
| `POST /api/cron/sync-orders` | Đồng bộ đơn cấp hệ thống, bảo vệ bằng `CRON_SECRET` |

### Trang tĩnh và dữ liệu dùng chung

- `/huong-dan` và `/quy-dinh` không đọc cookie/header/database nên được prerender tĩnh cùng phần còn lại của layout.
- Nội dung trang tĩnh nằm trong module thuần: `src/lib/guide-content.ts` (4 bước, FAQ, cấu hình video) và `src/lib/cashback-rates.ts` (bảng tỷ lệ hoàn tiền, `estimateCashback`, `filterRatesByQuery`).
- Các con số chính sách (mức rút tối thiểu, khóa rút tiền 24 giờ sau khi đổi/đặt lại mật khẩu, yêu cầu xác thực email, tối đa 3 yêu cầu/24 giờ, tuổi tài khoản 24 giờ) được lấy từ hằng số dùng chung trong `src/lib/withdrawal.ts` và `src/lib/fraud-rules.ts`.
- Ảnh minh họa cho từng bước được đặt trong `public/guide/` rồi điền `imageUrl` trong `guide-content.ts`; chưa có ảnh thì giao diện hiển thị khung chỗ trống.
- Video hướng dẫn lấy từ `NEXT_PUBLIC_GUIDE_VIDEO_URL` (YouTube, Vimeo hoặc file `.mp4`/`.webm`); chưa cấu hình thì hiển thị khung 16:9 chỗ trống.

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
- **Đồng bộ đơn hàng:** chạy đồng bộ thủ công và xem lần đồng bộ thành công gần nhất.
- **Cảnh báo gian lận:** xem các cảnh báo do hệ thống tạo và đánh dấu đã xử lý.
- **Sức khỏe sổ cái:** kiểm tra mọi đơn/lệnh rút có dòng sổ cái tương ứng và không có số dư âm.
- **Người dùng:** tìm kiếm, khóa/mở khóa tài khoản, khôi phục email thủ công.
- **Nhật ký thao tác:** xem lại ai đã duyệt/từ chối gì và khi nào.

Quyền được kiểm tra ở server cho mọi thao tác, và mỗi thao tác chạy trong transaction Serializable
qua máy trạng thái, nên hai admin bấm cùng lúc không ghi sổ cái hai lần. Nhật ký thao tác được ghi
trong cùng transaction với thay đổi trạng thái.

## Tài khoản, bảo mật và xác thực email

- Mật khẩu băm bằng bcrypt; phiên đăng nhập lưu cookie httpOnly và chỉ lưu hash token trong database.
- Đăng ký gửi email xác thực (hiệu lực 24 giờ). Rút tiền **bắt buộc xác thực email**; có thể gửi lại email xác thực trên trang Rút tiền hoặc Bảo mật.
- Quên mật khẩu gửi liên kết đặt lại (hiệu lực 30 phút). Đặt lại mật khẩu đăng xuất mọi phiên và **khóa rút tiền 24 giờ**.
- Đổi mật khẩu khi đã đăng nhập giữ phiên hiện tại, đăng xuất các thiết bị khác và cũng khóa rút tiền 24 giờ.
- Trang `/bao-mat` cho phép xem phiên đang hoạt động và đăng xuất các thiết bị khác.
- Chế độ beta kín: đặt `BETA_INVITE_CODE` để bắt buộc mã mời khi đăng ký.

## Chống gian lận

Quy tắc nằm ở `src/lib/fraud-rules.ts` (hàm thuần, có kiểm thử):

- **Xác thực email** là điều kiện bắt buộc trước khi gửi yêu cầu rút tiền.
- **Khóa rút tiền sau khi đổi/đặt lại mật khẩu** (hoặc khi admin khôi phục email) trong 24 giờ.
- **Tài khoản mới** phải đủ 24 giờ tuổi mới được gửi yêu cầu rút tiền.
- **Mỗi người một lệnh rút chờ duyệt** tại một thời điểm, tối đa 3 yêu cầu trong 24 giờ.
- **Tài khoản ngân hàng dùng chung:** nếu tài khoản nhận tiền đã có lệnh rút PENDING/PAID của
  người dùng khác thì yêu cầu bị chặn và tạo cảnh báo `SHARED_BANK_ACCOUNT` cho admin.
- **Đơn hàng bất thường:** khi đồng bộ, đơn có số tiền âm/không nguyên, tiền hoàn lớn hơn hoa hồng
  hoặc hoa hồng lớn hơn giá trị đơn sẽ bị bỏ qua và tạo cảnh báo `SUSPICIOUS_ORDER` (không tạo
  cảnh báo trùng nếu đơn vẫn còn trong báo cáo).
- **Giới hạn tần suất** (`src/lib/rate-limit.ts`, trong bộ nhớ tiến trình): tạo link/xem trước tối đa 20 lần/10 phút mỗi người dùng; đăng nhập tối đa 10 lần/15 phút mỗi email; gửi lại email xác thực 3 lần/giờ; quên mật khẩu 5 lần/giờ mỗi IP và 3 lần/giờ mỗi email. Khi chạy nhiều instance nên thay kho lưu trữ bằng Redis.

## Giám sát

- **`GET /api/health`** trả JSON `{ status, database, time }`; mã 200 khi database truy vấn được,
  503 khi lỗi. Dùng cho uptime monitor. Không cache.
- **Log có cấu trúc** (`src/lib/logger.ts`): mỗi sự kiện là một dòng JSON (`ts`, `level`, `event`,
  các trường kèm theo) như `orders_synced`, `orders_sync_failed`, `health_check_failed`.
- **Nhật ký thao tác** (`AuditLog`): ghi các lần admin duyệt/từ chối đơn, rút tiền, xử lý cảnh báo,
  đồng bộ đơn, thay đổi bảo mật tài khoản và thao tác quản lý người dùng.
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

Đồng bộ đơn hàng chạy cấp hệ thống (`src/lib/order-sync.ts`): một lần gọi nhà cung cấp, đối chiếu
với link của tất cả người dùng. Có thể kích hoạt bằng `POST /api/cron/sync-orders` (cron bên
ngoài với `CRON_SECRET`), từ trang Admin, hoặc nút đồng bộ ở trang Đơn hàng khi dùng `mock`.
Mỗi lần chạy ghi một bản ghi `SyncRun`.

## Thiết kế

Các quyết định chính:

1. **Sổ cái chỉ-thêm.** Số dư bằng tổng các dòng trong bảng giao dịch ví. Không sửa hoặc xóa dòng đã ghi. Ràng buộc `@@unique` theo `(orderId, type)` và `(withdrawalId, type)` đảm bảo không cộng/trừ hai lần.
2. **Máy trạng thái.** Đơn hàng (`src/lib/order-state.ts`) và yêu cầu rút tiền (`src/lib/withdrawal-state.ts`) chuyển trạng thái theo quy tắc đặt tại một nơi trong code; thay đổi trạng thái và ghi sổ cái đi cùng một transaction.
3. **Idempotency.** Mã đơn của sàn là duy nhất; nhập cùng một đơn nhiều lần không cộng tiền nhiều lần.
4. **Adapter.** Giao diện `AffiliateProvider` (`src/lib/affiliate/types.ts`) với ba việc: tạo link, xem trước sản phẩm, lấy đơn hàng. `MockProvider` dùng khi phát triển; `ShopeeProvider` nối Shopee Affiliate Open API thật mà không phải sửa phần còn lại.
5. **Hàm thuần cho quy tắc nghiệp vụ.** Chống gian lận, máy trạng thái, thống kê thu chi, lọc đơn, bảng tỷ lệ hoàn tiền và nội dung hướng dẫn đều là hàm thuần, kiểm thử không cần database.

## Cấu trúc thư mục

```txt
prisma/              lược đồ và migration
scripts/             sao lưu / phục hồi database
public/guide/        ảnh minh họa cho trang Hướng dẫn (điền sau)
src/app/             trang và server action theo App Router
src/components/      thành phần giao diện
src/lib/             logic nghiệp vụ, adapter affiliate, hằng số chính sách
src/lib/affiliate/   AffiliateProvider, MockProvider, ShopeeProvider
```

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
- [x] Giai đoạn 8.5: lọc đơn, thống kê thu chi, thông báo, tài khoản ngân hàng đã lưu, điều khoản/chính sách, xem trước sản phẩm, đồng bộ đơn cấp hệ thống
- [x] Giai đoạn 8.6: xác thực email, khóa rút tiền sau đổi mật khẩu, quản lý phiên, khôi phục email bởi admin
- [x] Giai đoạn 8.7 (Batch 3): bảng tỷ lệ hoàn tiền, hướng dẫn có chỗ chèn ảnh/video, FAQ, tài liệu dự án
- [ ] Giai đoạn 9-11: hoàn thiện giao diện (UI polish), pháp lý, beta kín, mở công khai

## Lưu ý

Không đưa mật khẩu hoặc khóa API vào code. Dùng file `.env` (đã nằm trong `.gitignore`).
