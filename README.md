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

Quyền được kiểm tra ở server cho mọi thao tác, và mỗi thao tác chạy trong transaction Serializable
qua máy trạng thái, nên hai admin bấm cùng lúc không ghi sổ cái hai lần.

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
4. **Adapter.** Giao diện `AffiliateProvider` với hai việc: tạo link và lấy đơn hàng. Bản đầu dùng `MockProvider`, về sau thêm nhà cung cấp thật mà không sửa phần còn lại.

## Lộ trình

- [x] Giai đoạn 0: khung dự án Next.js, repo Git
- [x] Giai đoạn 1: giao diện và các trang tĩnh
- [x] Giai đoạn 2: cơ sở dữ liệu và đăng nhập
- [x] Giai đoạn 3: link, đơn hàng, MockProvider
- [x] Giai đoạn 4: ví và lịch sử thu chi
- [x] Giai đoạn 5: rút tiền và mã QR
- [x] Giai đoạn 6: trang Admin (duyệt đơn, duyệt rút tiền), kiểm thử và CI
- [ ] Giai đoạn 7: nối nhà cung cấp affiliate thật
- [ ] Giai đoạn 8: chống gian lận, giám sát, sao lưu
- [ ] Giai đoạn 9-11: pháp lý, beta kín, mở công khai

## Lưu ý

Không đưa mật khẩu hoặc khóa API vào code. Dùng file `.env` (đã nằm trong `.gitignore`).
