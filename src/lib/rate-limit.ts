// Giới hạn tần suất trong bộ nhớ tiến trình (cửa sổ trượt).
// Đủ để chặn lạm dụng cơ bản khi chạy một tiến trình. Khi triển khai nhiều instance
// nên thay bằng kho lưu trữ dùng chung (ví dụ Redis) mà vẫn giữ nguyên giao diện check/reset.

export type RateLimitOptions = {
  limit: number;
  windowMs: number;
  now?: () => number;
};

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
};

export type RateLimiter = {
  check(key: string): RateLimitResult;
  reset(key: string): void;
};

const MAX_KEYS = 5000;

export function createRateLimiter(options: RateLimitOptions): RateLimiter {
  const now = options.now ?? (() => Date.now());
  const hits = new Map<string, number[]>();

  function prune(key: string, currentTime: number): number[] {
    const timestamps = hits.get(key);
    if (!timestamps) return [];
    const valid = timestamps.filter(
      (timestamp) => timestamp + options.windowMs > currentTime,
    );
    if (valid.length === 0) {
      hits.delete(key);
    } else {
      hits.set(key, valid);
    }
    return valid;
  }

  return {
    check(key: string): RateLimitResult {
      const currentTime = now();
      const valid = prune(key, currentTime);

      if (valid.length >= options.limit) {
        const oldest = valid[0];
        return {
          allowed: false,
          remaining: 0,
          retryAfterMs: Math.max(0, oldest + options.windowMs - currentTime),
        };
      }

      valid.push(currentTime);
      hits.set(key, valid);

      // Dọn các khóa đã rỗng để bộ nhớ không tăng vô hạn.
      if (hits.size > MAX_KEYS) {
        for (const existingKey of hits.keys()) {
          if (existingKey === key) continue;
          prune(existingKey, currentTime);
        }
      }

      return {
        allowed: true,
        remaining: options.limit - valid.length,
        retryAfterMs: 0,
      };
    },

    reset(key: string): void {
      hits.delete(key);
    },
  };
}
