<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Project Context (CashBack Web)

- Web hoàn tiền Shopee Affiliate (link → đơn hàng → ví → rút tiền).
- **Stack:** Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS 4, PostgreSQL + Prisma 7 (`@prisma/adapter-pg`), Zod, Vitest, Resend, VietQR.
- **Routes:** `src/app/(site)/` = app chính (Tailwind + layout chung); `src/app/(landing)/` = `/gioi-thieu` cô lập (CSS riêng, không trộn Tailwind).

## Architecture & Critical Rules

- **Sổ cái chỉ-thêm (append-only ledger):** Mọi biến động số dư phải ghi bút toán mới; tuyệt đối không `UPDATE`/`DELETE` trực tiếp dòng sổ cái hay cột số dư.
- **Trạng thái & An toàn:** Tuân thủ state machine và idempotency cho đồng bộ đơn, cộng tiền, rút tiền; giữ logic Shopee Affiliate sau tầng adapter (`mock` khi dev/test).
- **Giao diện & Code:** Mobile-first (`390px`) cho mọi màn hình `(site)`; TypeScript chặt chẽ (không dùng `any` bừa bãi).
- **Bảo mật:** Tuyệt đối không đọc, sửa, in hoặc commit `.env*` hay secrets. Không đụng vào thư mục `scrollcraft/` (đã gitignore).

## Workflow & Verification

- Luôn bắt đầu bằng **Plan mode** và chờ duyệt trước khi sửa kiến trúc/nhiều file.
- Đọc `BACKLOG.md` trước khi nhận task mới; chỉ sửa đúng phạm vi task, không refactor file không liên quan.
- Sau khi sửa code, luôn chạy và pass: `npm run lint`, `npx vitest run` và `npm run build`.
- Trả lời bằng tiếng Việt, ngắn gọn, đi thẳng vào vấn đề.
- **Quản lý file này:** Không xóa 2 khối `nextjs-agent-*` ở trên; nhắc tôi rút gọn nếu phần dự án vượt quá 50 dòng.
