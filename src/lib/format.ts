const vndFormatter = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

const dateTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh",
});

export function formatVnd(amount: number): string {
  return vndFormatter.format(amount);
}

export function formatDateTime(date: Date): string {
  return dateTimeFormatter.format(date);
}
