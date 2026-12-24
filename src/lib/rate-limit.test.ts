import { describe, expect, it } from "vitest";
import { createRateLimiter } from "./rate-limit";

describe("createRateLimiter", () => {
  it("cho phép đúng số lần trong cửa sổ rồi chặn", () => {
    const limiter = createRateLimiter({
      limit: 2,
      windowMs: 1000,
      now: () => 0,
    });

    expect(limiter.check("user-1")).toMatchObject({ allowed: true, remaining: 1 });
    expect(limiter.check("user-1")).toMatchObject({ allowed: true, remaining: 0 });

    const blocked = limiter.check("user-1");
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterMs).toBe(1000);
  });

  it("tính độc lập theo từng khóa", () => {
    const limiter = createRateLimiter({
      limit: 1,
      windowMs: 1000,
      now: () => 0,
    });

    expect(limiter.check("a").allowed).toBe(true);
    expect(limiter.check("a").allowed).toBe(false);
    expect(limiter.check("b").allowed).toBe(true);
  });

  it("cửa sổ trượt: mở lại khi lần gọi cũ hết hạn", () => {
    let now = 0;
    const limiter = createRateLimiter({
      limit: 2,
      windowMs: 1000,
      now: () => now,
    });

    expect(limiter.check("k").allowed).toBe(true); // t=0
    now = 500;
    expect(limiter.check("k").allowed).toBe(true); // t=500
    now = 600;
    expect(limiter.check("k").allowed).toBe(false);
    now = 1000; // lần t=0 hết hạn
    const result = limiter.check("k");
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(0);
    expect(limiter.check("k").allowed).toBe(false);
  });

  it("trả thời gian chờ còn lại chính xác", () => {
    let now = 0;
    const limiter = createRateLimiter({
      limit: 1,
      windowMs: 1000,
      now: () => now,
    });
    limiter.check("k");
    now = 250;
    expect(limiter.check("k").retryAfterMs).toBe(750);
  });

  it("reset xóa lịch sử của một khóa", () => {
    const limiter = createRateLimiter({
      limit: 1,
      windowMs: 1000,
      now: () => 0,
    });
    expect(limiter.check("k").allowed).toBe(true);
    expect(limiter.check("k").allowed).toBe(false);
    limiter.reset("k");
    expect(limiter.check("k").allowed).toBe(true);
  });
});
