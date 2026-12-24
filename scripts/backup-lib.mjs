// Hàm thuần dùng chung cho script sao lưu/phục hồi (scripts/backup.mjs, scripts/restore.mjs).
// Viết bằng JavaScript thuần để Node 20 chạy trực tiếp không cần biên dịch.

const DAY_MS = 24 * 60 * 60 * 1000;
const BACKUP_NAME_PATTERN =
  /^cashback-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})Z\.dump$/;

export function buildBackupFileName(date = new Date()) {
  const iso = date.toISOString(); // 2026-12-24T17:30:05.000Z
  const day = iso.slice(0, 10).replace(/-/g, "");
  const time = iso.slice(11, 19).replace(/:/g, "");
  return `cashback-${day}-${time}Z.dump`;
}

export function parseBackupTimestamp(fileName) {
  const match = BACKUP_NAME_PATTERN.exec(fileName);
  if (!match) return null;

  const [year, month, day, hour, minute, second] = match
    .slice(1)
    .map(Number);
  const date = new Date(
    Date.UTC(year, month - 1, day, hour, minute, second),
  );
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day ||
    date.getUTCHours() !== hour ||
    date.getUTCMinutes() !== minute ||
    date.getUTCSeconds() !== second
  ) {
    return null;
  }
  return date;
}

export function isBackupExpired(fileName, now, retentionDays) {
  if (!Number.isFinite(retentionDays) || retentionDays <= 0) return false;
  const createdAt = parseBackupTimestamp(fileName);
  if (!createdAt) return false;
  return now.getTime() - createdAt.getTime() > retentionDays * DAY_MS;
}

// Ẩn mật khẩu trước khi in chuỗi kết nối ra log.
export function redactDatabaseUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return "(không hợp lệ)";
  }
  if (!url.password) return value;
  return `${url.protocol}//${url.username}:***@${url.host}${url.pathname}${url.search}${url.hash}`;
}
