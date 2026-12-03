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
        : "#94A3B8";

    return {
      backgroundColor: "transparent",
      series: [
        {
          type: "gauge",
          startAngle: 205,
          endAngle: -25,
          min: -50,
          max: 60,
          center: ["50%", "62%"],
          radius: "84%",
          axisLine: {
            lineStyle: {
              width: 12,
              color: [
                [0.41, "#F43F5E"],
                [0.5, "#475569"],
                [1.0, "#10B981"],
              ],
            },
          },
          pointer: {
            icon: "path://M12.8,0.7l12,40.1H0.7L12.8,0.7z",
            length: "52%",
            width: 8,
            offsetCenter: [0, "-16%"],
            itemStyle: { color: "#E2E8F0" },
          },
          axisTick: { show: false },
          splitLine: {
            distance: -16,
            length: 6,
            lineStyle: { color: "rgba(255,255,255,0.18)", width: 1 },
          },
          axisLabel: {
            color: "#64748B",
            distance: -24,
            fontSize: 10,
            formatter: (v: number) => {
              if (v === -50) return "-50%";
              if (v === 0) return "Fair";
              if (v === 60) return "+60%";
              return "";
            },
          },
          title: {
            offsetCenter: [0, "20%"],
            fontSize: 11,
            fontWeight: 600,
            color: labelColor,
          },
          detail: {
            valueAnimation: true,
            offsetCenter: [0, "-2%"],
            fontSize: 24,
            fontWeight: 600,
            fontFamily: "JetBrains Mono, monospace",
            color: "#F8FAFC",
            formatter: () => {
              if (mispricingPct === null) return "—";
              const sign = mispricingPct > 0 ? "+" : "";
              return `${sign}${mispricingPct.toFixed(1)}%`;
            },
          },
          data: [
            {
              value: clampedValue,
              name: mispricingPct === null ? "Select a model" : verdict,
            },
          ],
        },
      ],
    };
  }, [clampedValue, mispricingPct, verdict]);

  return (
    <div className="flex flex-col items-center">
      <div className="w-full h-[200px]" data-testid="valuation-gauge">
        <EChartWrapper option={option} />
      </div>
      <div className="w-full flex items-center justify-between pt-3 border-t border-white/[0.08] text-sm">
        <div>
          <span className="text-slate-400">Composite Fair Value</span>
          <div
            data-testid="drawer-fair-value"
            className="text-lg font-semibold tabular-nums text-white mt-0.5"
          >
            {fairValue !== null ? `$${fairValue.toFixed(2)}` : "—"}
          </div>
        </div>
        <div className="text-right">
          <span className="text-slate-400">Market Price</span>
          <div className="text-lg font-semibold tabular-nums text-slate-300 mt-0.5">
            ${currentPrice.toFixed(2)}
          </div>
        </div>
      </div>
    </div>
  );
}
