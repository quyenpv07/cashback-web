#!/usr/bin/env node
// Phục hồi database từ file sao lưu tạo bởi scripts/backup.mjs.
// Dùng: npm run db:restore -- backups/cashback-YYYYMMDD-HHmmssZ.dump
// LƯU Ý: pg_restore --clean sẽ xóa và tạo lại các bảng trong database đích.
// Nên thử phục hồi vào một database trống trước khi dùng để khôi phục thật.

import "dotenv/config";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { redactDatabaseUrl } from "./backup-lib.mjs";

const dumpArg = process.argv[2];
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error("Thiếu biến môi trường DATABASE_URL.");
  process.exit(1);
}
if (!dumpArg) {
  console.error(
    "Cách dùng: npm run db:restore -- <đường-dẫn-file.dump>",
  );
  process.exit(1);
}

const dumpPath = resolve(dumpArg);
if (!existsSync(dumpPath)) {
  console.error(`Không tìm thấy file sao lưu: ${dumpPath}`);
  process.exit(1);
}

const pgRestore = process.env.PG_RESTORE || "pg_restore";
console.warn(
  `CẢNH BÁO: phục hồi sẽ ghi đè dữ liệu hiện có trên ${redactDatabaseUrl(databaseUrl)}.`,
);
console.log(`Phục hồi từ ${dumpPath}...`);

const result = spawnSync(
  pgRestore,
  [
    "--clean",
    "--if-exists",
    "--no-owner",
    "--no-privileges",
    "--dbname",
    databaseUrl,
    dumpPath,
  ],
  { stdio: "inherit" },
);

if (result.error) {
  console.error(
    `Không chạy được ${pgRestore}: ${result.error.message}. Cài PostgreSQL client và thêm vào PATH.`,
  );
  process.exit(1);
}
if (result.status !== 0) {
  console.error(`pg_restore thất bại (mã ${result.status}).`);
  process.exit(result.status ?? 1);
}

console.log("Phục hồi xong.");
