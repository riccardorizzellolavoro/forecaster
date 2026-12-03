"use client";

import React, { useMemo } from "react";
import type { EChartsOption } from "echarts";
import { EChartWrapper } from "./EChartWrapper";

interface ValuationGaugeProps {
  mispricingPct: number | null;
  fairValue: number | null;
  currentPrice: number;
  verdict: string;
}

export function ValuationGauge({
  mispricingPct,
  fairValue,
  currentPrice,
  verdict,
}: ValuationGaugeProps) {
  const clampedValue = useMemo(() => {
    if (mispricingPct === null) return 0;
    return Math.max(-50, Math.min(60, mispricingPct));
  }, [mispricingPct]);

  const option: EChartsOption = useMemo(() => {
    const labelColor =
      mispricingPct === null
        ? "#94A3B8"
        : mispricingPct > 5
        ? "#10B981"
        : mispricingPct < -5
        ? "#F43F5E"
        : "#F59E0B";

    return {
      backgroundColor: "transparent",
      series: [
        {
          type: "gauge",
          startAngle: 205,
          endAngle: -25,
          min: -50,
          max: 60,
          center: ["50%", "64%"],
          radius: "82%",
          axisLine: {
            lineStyle: {
              width: 14,
              color: [
                [0.41, "#F43F5E"], // -50% to -5% Overvalued
                [0.50, "#F59E0B"], // -5% to +5% Fair
                [1.0, "#10B981"],  // +5% to +60% Undervalued
              ],
            },
          },
          pointer: {
            icon: "path://M12.8,0.7l12,40.1H0.7L12.8,0.7z",
            length: "54%",
            width: 9,
            offsetCenter: [0, "-18%"],
            itemStyle: { color: "#E2E8F0" },
          },
          axisTick: {
            distance: -18,
            length: 4,
            lineStyle: { color: "#334155", width: 1 },
          },
          splitLine: {
            distance: -20,
            length: 8,
            lineStyle: { color: "#475569", width: 1.5 },
          },
          axisLabel: {
            color: "#94A3B8",
            distance: -28,
            fontSize: 9,
            formatter: (v: number) => {
              if (v === -50) return "-50%";
              if (v === 0) return "Fair";
              if (v === 60) return "+60%";
              return "";
            },
          },
          title: {
            offsetCenter: [0, "18%"],
            fontSize: 12,
            fontWeight: 700,
            color: labelColor,
          },
          detail: {
            valueAnimation: true,
            offsetCenter: [0, "-2%"],
            fontSize: 26,
            fontWeight: 800,
            fontFamily: "JetBrains Mono, monospace",
            color: "#FFFFFF",
            formatter: () => {
              if (mispricingPct === null) return "N/A";
              const sign = mispricingPct > 0 ? "+" : "";
              return `${sign}${mispricingPct.toFixed(1)}%`;
            },
          },
          data: [
            {
              value: clampedValue,
              name:
                mispricingPct === null
                  ? "Select ≥ 1 Model"
                  : verdict.toUpperCase(),
            },
          ],
        },
      ],
    };
  }, [clampedValue, mispricingPct, verdict]);

  return (
    <div className="flex flex-col items-center">
      <div className="w-full h-[225px]" data-testid="valuation-gauge">
        <EChartWrapper option={option} />
      </div>
      <div className="w-full grid grid-cols-2 gap-3 -mt-2">
        <div className="rounded-xl bg-[#0B111E] border border-slate-800 px-3.5 py-2.5 text-center">
          <div className="text-[11px] text-slate-400">Composite Fair Value</div>
          <div
            data-testid="composite-fair-value"
            className="font-mono-num text-lg font-extrabold text-white mt-0.5"
          >
            {fairValue !== null ? `$${fairValue.toFixed(2)}` : "—"}
          </div>
        </div>
        <div className="rounded-xl bg-[#0B111E] border border-slate-800 px-3.5 py-2.5 text-center">
          <div className="text-[11px] text-slate-400">Market Price</div>
          <div className="font-mono-num text-lg font-extrabold text-[#7CB5F5] mt-0.5">
            ${currentPrice.toFixed(2)}
          </div>
        </div>
      </div>
    </div>
  );
}
