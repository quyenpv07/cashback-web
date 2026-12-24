#!/usr/bin/env node
// Sao lưu database PostgreSQL bằng pg_dump (định dạng custom, nén sẵn).
// Dùng: npm run db:backup
// Biến môi trường tùy chọn:
//   BACKUP_DIR               thư mục lưu (mặc định "backups")
//   BACKUP_RETENTION_DAYS    số ngày giữ lại (mặc định 14, 0 = giữ tất cả)
//   PG_DUMP                  đường dẫn pg_dump (mặc định "pg_dump")

import "dotenv/config";
import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, statSync, unlinkSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  buildBackupFileName,
  isBackupExpired,
  redactDatabaseUrl,
} from "./backup-lib.mjs";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("Thiếu biến môi trường DATABASE_URL.");
  process.exit(1);
}

const backupDir = resolve(process.env.BACKUP_DIR || "backups");
const retentionDays = Number(process.env.BACKUP_RETENTION_DAYS || "14");
const pgDump = process.env.PG_DUMP || "pg_dump";

mkdirSync(backupDir, { recursive: true });
const fileName = buildBackupFileName(new Date());
const filePath = join(backupDir, fileName);

console.log(`Sao lưu ${redactDatabaseUrl(databaseUrl)} -> ${filePath}`);

const result = spawnSync(
  pgDump,
  [
    "--format=custom",
    "--no-owner",
    "--no-privileges",
    "--file",
    filePath,
    databaseUrl,
  ],
  { stdio: "inherit" },
);

if (result.error) {
  console.error(
    `Không chạy được ${pgDump}: ${result.error.message}. Cài PostgreSQL client và thêm vào PATH.`,
  );
  process.exit(1);
}
if (result.status !== 0) {
  console.error(`pg_dump thất bại (mã ${result.status}).`);
  process.exit(result.status ?? 1);
}

const sizeKb = Math.round(statSync(filePath).size / 1024);
let removed = 0;
const now = new Date();
for (const name of readdirSync(backupDir)) {
  if (isBackupExpired(name, now, retentionDays)) {
    unlinkSync(join(backupDir, name));
    removed += 1;
  }
}

console.log(
  `Đã tạo ${fileName} (${sizeKb} KB). Xóa ${removed} bản sao lưu cũ hơn ${retentionDays} ngày.`,
);
