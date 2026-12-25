"use client";

import Link from "next/link";
import { useState } from "react";
import {
  IconArrowRight,
  IconCheck,
  IconSpark,
  IconWallet,
} from "@/components/icons";
import { formatVnd } from "@/lib/format";

export type MonthlyPoint = {
  label: string;
  spent: number;
  cashback: number;
  approved: number;
  pending: number;
};

type Metric = "in" | "out";

// Biểu đồ cột 12 tháng bằng SVG thuần, thích ứng chiều rộng khung.
export function MonthlyChart({
  points,
  year,
}: {
  points: MonthlyPoint[];
  year: number;
}) {
  const [metric, setMetric] = useState<Metric>("in");

  const values = points.map((point) =>
    metric === "in"
      ? point.cashback
      : Math.max(0, point.spent - point.cashback),
  );
  const maxValue = Math.max(0, ...values);
  const hasData = maxValue > 0;

  const width = 360;
  const height = 190;
  const top = 18;
  const bottom = 26;
  const chartHeight = height - top - bottom;
  const slot = width / Math.max(points.length, 1);
  const barWidth = Math.min(18, slot * 0.56);

  function segmentHeight(value: number): number {
    if (maxValue <= 0) return 0;
    return (Math.max(0, value) / maxValue) * chartHeight;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-extrabold text-ink">Mỗi tháng</h2>
        <div
          role="group"
          aria-label="Chọn số liệu biểu đồ"
          className="inline-flex rounded-full border-[1.5px] border-line bg-cream p-1"
        >
          {(
            [
              { value: "in", label: "Thu" },
              { value: "out", label: "Chi" },
            ] as const
          ).map((option) => {
            const active = metric === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setMetric(option.value)}
                aria-pressed={active}
                className={`min-h-[44px] min-w-[56px] rounded-full px-3 text-sm font-bold transition-colors ${
                  active
                    ? "bg-line text-cream"
                    : "text-ink-soft hover:text-ink"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-xs text-ink-soft">
        {metric === "in"
          ? `Tiền hoàn ghi nhận theo tháng · năm ${year}`
          : `Thực chi sau hoàn tiền theo tháng · năm ${year}`}
      </p>

      {!hasData && (
        <p className="rounded-xl bg-cream px-3 py-2 text-center text-xs font-semibold text-ink-soft">
          Chưa có số liệu trong năm {year}.
        </p>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={
          metric === "in"
            ? `Biểu đồ tiền hoàn theo tháng năm ${year}`
            : `Biểu đồ thực chi sau hoàn tiền theo tháng năm ${year}`
        }
        className="h-auto w-full"
      >
        <line
          x1="0"
          y1={top}
          x2={width}
          y2={top}
          stroke="#4A2511"
          strokeOpacity="0.18"
          strokeDasharray="3 4"
        />
        <line
          x1="0"
          y1={top + chartHeight}
          x2={width}
          y2={top + chartHeight}
          stroke="#4A2511"
          strokeOpacity="0.3"
        />

        {points.map((point, index) => {
          const x = index * slot + (slot - barWidth) / 2;
          const baseY = top + chartHeight;
          const approvedH = segmentHeight(point.approved);
          const pendingH = segmentHeight(point.pending);
          const spentH =
            metric === "out"
              ? segmentHeight(Math.max(0, point.spent - point.cashback))
              : 0;
          const label = `T${index + 1}`;

          return (
            <g key={point.label}>
              <title>
                {point.label}:{" "}
                {formatVnd(
                  metric === "in"
                    ? point.cashback
                    : Math.max(0, point.spent - point.cashback),
                )}
              </title>
              {metric === "in" ? (
                <>
                  {pendingH > 0 && (
                    <rect
                      x={x}
                      y={baseY - approvedH - pendingH}
                      width={barWidth}
                      height={pendingH}
                      rx={3}
                      fill="#F59E0B"
                    />
                  )}
                  {approvedH > 0 && (
                    <rect
                      x={x}
                      y={baseY - approvedH}
                      width={barWidth}
                      height={approvedH}
                      rx={3}
                      fill="#16A34A"
                    />
                  )}
                  {point.cashback === 0 && (
                    <rect
                      x={x}
                      y={baseY - 3}
                      width={barWidth}
                      height={3}
                      rx={1.5}
                      fill="#4A2511"
                      fillOpacity="0.15"
                    />
                  )}
                </>
              ) : spentH > 0 ? (
                <rect
                  x={x}
                  y={baseY - spentH}
                  width={barWidth}
                  height={spentH}
                  rx={3}
                  fill="#C8102E"
                />
              ) : (
                <rect
                  x={x}
                  y={baseY - 3}
                  width={barWidth}
                  height={3}
                  rx={1.5}
                  fill="#4A2511"
                  fillOpacity="0.15"
                />
              )}
              <text
                x={index * slot + slot / 2}
                y={height - 6}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill="#7A5648"
              >
                {label}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-ink-soft">
        {metric === "in" ? (
          <>
            <LegendDot color="#16A34A" label="Về ví" />
            <LegendDot color="#F59E0B" label="Chờ duyệt" />
            <LegendDot color="#FDBA74" label="Đang xử lý" />
            <span className="text-[11px] font-medium opacity-75">
              Đang xử lý = đơn chờ xác nhận chưa giao xong
            </span>
          </>
        ) : (
          <LegendDot color="#C8102E" label="Thực chi (tiền hàng trừ hoàn tiền)" />
        )}
      </div>
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        aria-hidden="true"
        className="h-2.5 w-2.5 rounded-full"
        style={{ backgroundColor: color }}
      />
      {label}
    </span>
  );
}

export type BreakdownRow = {
  key: "wallet" | "pending" | "processing";
  label: string;
  hint: string;
  amount: number;
};

const ROW_STYLES: Record<
  BreakdownRow["key"],
  { row: string; icon: string; Icon: typeof IconCheck }
> = {
  wallet: {
    row: "border-[#86EFAC] bg-[#DCFCE7] text-[#166534]",
    icon: "bg-[#166534] text-white",
    Icon: IconCheck,
  },
  pending: {
    row: "border-[#FCD34D] bg-[#FEF3C7] text-[#92400E]",
    icon: "bg-[#D97706] text-white",
    Icon: IconSpark,
  },
  processing: {
    row: "border-[#FDBA74] bg-[#FFEDD5] text-[#9A3412]",
    icon: "bg-[#EA580C] text-white",
    Icon: IconArrowRight,
  },
};

export function StatusBreakdown({ rows }: { rows: BreakdownRow[] }) {
  return (
    <ul className="space-y-2.5">
      {rows.map((row) => {
        const style = ROW_STYLES[row.key];
        const Icon = style.Icon;
        return (
          <li
            key={row.key}
            className={`flex items-center justify-between gap-3 rounded-2xl border-[1.5px] px-3.5 py-3 ${style.row}`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${style.icon}`}
              >
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold leading-tight">{row.label}</p>
                <p className="text-xs opacity-80">{row.hint}</p>
              </div>
            </div>
            <p className="shrink-0 text-sm font-extrabold tabular-nums">
              {formatVnd(row.amount)}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

export function ReceiptCard({
  periodLabel,
  rangeCaption,
  spent,
  cashback,
  netSpent,
  orderCount,
  rejectedCount,
}: {
  periodLabel: string;
  rangeCaption: string;
  spent: number;
  cashback: number;
  netSpent: number;
  orderCount: number;
  rejectedCount: number;
}) {
  return (
    <div className="card relative overflow-hidden p-5">
      <span className="stamp absolute right-3 top-3 select-none" aria-hidden="true">
        <span>HOÀN</span>
        <span>TIỀN</span>
      </span>

      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-soft">
        Biên lai thu chi
      </p>
      <p className="mt-1 pr-20 text-xl font-black text-ink">{periodLabel}</p>
      <p className="mt-0.5 text-xs text-ink-soft">{rangeCaption}</p>

      <div className="dashed-divider my-4" />

      <dl className="space-y-3 text-sm">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-ink">
            Chi · tiền hàng{" "}
            <span className="text-xs text-ink-soft">({orderCount} đơn)</span>
          </dt>
          <dd className="font-bold tabular-nums text-ink">{formatVnd(spent)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-ink">Thu · hoàn tiền</dt>
          <dd className="font-bold tabular-nums text-[#166534]">
            {cashback > 0 ? `+${formatVnd(cashback)}` : formatVnd(cashback)}
          </dd>
        </div>
      </dl>

      <div className="dashed-divider my-4" />

      <div className="flex items-baseline justify-between gap-3">
        <p className="text-base font-extrabold text-ink">Thực chi</p>
        <p className="text-2xl font-black tabular-nums text-brand">
          {formatVnd(netSpent)}
        </p>
      </div>

      {rejectedCount > 0 && (
        <p className="mt-2 text-xs text-ink-soft">
          Không tính {rejectedCount} đơn bị từ chối trong kỳ.
        </p>
      )}

      <div className="dashed-divider my-4" />

      <p className="text-xs leading-relaxed text-ink-soft">
        Tiền hàng do sàn báo về, có thể lệch phí ship và mã của sàn. Thu gồm cả
        tiền đang chờ.
      </p>

      {/* Mép răng cưa dưới biên lai */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-2.5"
        style={{
          backgroundImage:
            "linear-gradient(45deg, #FFFDF8 50%, transparent 50%), linear-gradient(-45deg, #FFFDF8 50%, transparent 50%)",
          backgroundSize: "12px 10px",
          backgroundPosition: "0 100%",
          backgroundRepeat: "repeat-x",
          filter: "drop-shadow(0 1px 0 #4A2511)",
        }}
      />
    </div>
  );
}

export function WalletHero({
  availableBalance,
  pendingCashback,
  totalPaidOut,
}: {
  availableBalance: number;
  pendingCashback: number;
  totalPaidOut: number;
}) {
  return (
    <section className="card overflow-hidden">
      <div className="relative bg-[linear-gradient(180deg,#FFE4EC_0%,#FFF1E6_100%)] px-5 pb-5 pt-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-ink-soft">Số dư khả dụng</p>
            <p className="mt-1 text-[2.25rem] font-black leading-none tracking-tight text-ink">
              {formatVnd(availableBalance)}
            </p>
          </div>
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-[1.5px] border-line bg-gold text-ink shadow-[2px_2px_0_0_#4A2511]">
            <IconWallet className="h-6 w-6" />
          </span>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border-[1.5px] border-line/15 bg-paper/85 px-3.5 py-3">
            <p className="text-xs font-bold text-ink-soft">Sắp vào ví</p>
            <p className="mt-1 text-lg font-extrabold tabular-nums text-[#92400E]">
              {formatVnd(pendingCashback)}
            </p>
            <p className="text-[11px] text-ink-soft">chờ duyệt</p>
          </div>
          <div className="rounded-2xl border-[1.5px] border-line/15 bg-paper/85 px-3.5 py-3">
            <p className="text-xs font-bold text-ink-soft">Đã chuyển</p>
            <p className="mt-1 text-lg font-extrabold tabular-nums text-[#166534]">
              {formatVnd(totalPaidOut)}
            </p>
            <p className="text-[11px] text-ink-soft">hoàn tất</p>
          </div>
        </div>
      </div>

      <div className="border-t-[1.5px] border-dashed border-line/25 p-4">
        <Link
          href="/rut-tien"
          className="btn-primary w-full !justify-between !rounded-2xl !py-3 text-left"
        >
          <span>Rút tiền / Tài khoản nhận tiền</span>
          <IconArrowRight className="h-5 w-5 shrink-0" />
        </Link>
      </div>
    </section>
  );
}
