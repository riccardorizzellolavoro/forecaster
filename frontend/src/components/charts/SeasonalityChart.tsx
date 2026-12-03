"use client";

import React, { useCallback, useMemo, useRef } from "react";
import type { ECharts, EChartsOption } from "echarts";
import type { SeasonalPoint } from "@/lib/quant/seasonality";
import { EChartWrapper } from "./EChartWrapper";

interface SeasonalityChartProps {
  curves: SeasonalPoint[];
  startDoy: number;
  endDoy: number;
  visibleHorizons: {
    y10: boolean;
    y20: boolean;
    y30: boolean;
    dailyAvg?: boolean;
    currentYear?: boolean;
  };
  onRangeSelect: (startDoy: number, endDoy: number) => void;
}

export function SeasonalityChart({
  curves,
  startDoy,
  endDoy,
  visibleHorizons,
  onRangeSelect,
}: SeasonalityChartProps) {
  const chartInstanceRef = useRef<ECharts | null>(null);
  const labels = useMemo(() => curves.map((c) => c.date_label), [curves]);

  const handleChartReady = useCallback((instance: ECharts) => {
    chartInstanceRef.current = instance;
    setTimeout(() => {
      if (!instance.isDisposed()) {
        instance.dispatchAction({
          type: "takeGlobalCursor",
          key: "brush",
          brushOption: { brushType: "lineX", brushMode: "single" },
        });
      }
    }, 150);
  }, []);

  const events = useMemo(
    () => ({
      brushEnd: (rawParams: unknown) => {
        const params = rawParams as {
          areas?: Array<{ coordRange?: [number, number] }>;
        };
        const area = params?.areas?.[0];
        if (!area?.coordRange) return;
        const [rawStart, rawEnd] = area.coordRange;
        const sIdx = Math.max(0, Math.min(364, Math.round(Math.min(rawStart, rawEnd))));
        const eIdx = Math.max(0, Math.min(364, Math.round(Math.max(rawStart, rawEnd))));
        if (eIdx - sIdx >= 2) {
          onRangeSelect(sIdx + 1, eIdx + 1);
          const inst = chartInstanceRef.current;
          if (inst && !inst.isDisposed()) {
            inst.dispatchAction({ type: "brush", areas: [] });
          }
        }
      },
    }),
    [onRangeSelect]
  );

  const option: EChartsOption = useMemo(() => {
    const startIdx = Math.max(0, Math.min(364, startDoy - 1));
    const endIdx = Math.max(0, Math.min(364, endDoy - 1));

    const markAreaData =
      endIdx >= startIdx
        ? [[{ xAxis: labels[startIdx] }, { xAxis: labels[endIdx] }]]
        : [
            [{ xAxis: labels[startIdx] }, { xAxis: labels[364] }],
            [{ xAxis: labels[0] }, { xAxis: labels[endIdx] }],
          ];

    const series: EChartsOption["series"] = [];

    if (visibleHorizons.y10) {
      series.push({
        name: "10-Year",
        type: "line",
        data: curves.map((c) => c.curve_10y),
        smooth: 0.25,
        showSymbol: false,
        lineStyle: { color: "#3B82F6", width: 2 },
        itemStyle: { color: "#3B82F6" },
        markArea: {
          silent: true,
          itemStyle: {
            color: "rgba(16, 185, 129, 0.12)",
            borderColor: "rgba(16, 185, 129, 0.45)",
            borderWidth: 1,
            borderType: "dashed",
          },
          data: markAreaData as never,
        },
      });
    }

    if (visibleHorizons.y20) {
      series.push({
        name: "20-Year",
        type: "line",
        data: curves.map((c) => c.curve_20y),
        smooth: 0.25,
        showSymbol: false,
        lineStyle: { color: "#10B981", width: 2.2 },
        itemStyle: { color: "#10B981" },
        ...(series.length === 0
          ? {
              markArea: {
                silent: true,
                itemStyle: {
                  color: "rgba(16, 185, 129, 0.12)",
                  borderColor: "rgba(16, 185, 129, 0.45)",
                  borderWidth: 1,
                  borderType: "dashed",
                },
                data: markAreaData as never,
              },
            }
          : {}),
      });
    }

    if (visibleHorizons.y30) {
      series.push({
        name: "30-Year",
        type: "line",
        data: curves.map((c) => c.curve_30y),
        smooth: 0.25,
        showSymbol: false,
        lineStyle: { color: "#94A3B8", width: 1.8, type: "dashed" },
        itemStyle: { color: "#94A3B8" },
        ...(series.length === 0
          ? {
              markArea: {
                silent: true,
                itemStyle: {
                  color: "rgba(16, 185, 129, 0.12)",
                  borderColor: "rgba(16, 185, 129, 0.45)",
                  borderWidth: 1,
                  borderType: "dashed",
                },
                data: markAreaData as never,
              },
            }
          : {}),
      });
    }

    if (visibleHorizons.dailyAvg) {
      series.push({
        name: "Daily Average",
        type: "line",
        data: curves.map((c) => c.daily_avg),
        smooth: 0.2,
        showSymbol: false,
        lineStyle: { color: "#F59E0B", width: 2.1, type: "dotted" },
        itemStyle: { color: "#F59E0B" },
      });
    }

    if (visibleHorizons.currentYear !== false) {
      series.push({
        name: "2026 Current Year",
        type: "line",
        data: curves.map((c) => c.current_year),
        smooth: 0.15,
        showSymbol: false,
        lineStyle: { color: "#F8FAFC", width: 2 },
        itemStyle: { color: "#F8FAFC" },
      });
    }

    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#12161F",
        borderColor: "rgba(255,255,255,0.12)",
        textStyle: { color: "#F1F5F9", fontSize: 12 },
        valueFormatter: (val) => {
          const n = Number(val);
          return `${n > 0 ? "+" : ""}${n.toFixed(2)}%`;
        },
      },
      legend: {
        top: 4,
        left: 0,
        textStyle: { color: "#94A3B8", fontSize: 11 },
      },
      toolbox: {
        show: true,
        right: 8,
        top: 0,
        feature: { brush: { type: ["lineX", "clear"] } },
        iconStyle: { borderColor: "#64748B" },
      },
      brush: {
        xAxisIndex: 0,
        brushStyle: {
          borderWidth: 1,
          color: "rgba(59, 130, 246, 0.18)",
          borderColor: "#3B82F6",
        },
      },
      grid: { left: 48, right: 16, top: 44, bottom: 28 },
      xAxis: {
        type: "category",
        data: labels,
        boundaryGap: false,
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.08)" } },
        axisLabel: { color: "#64748B", fontSize: 11, interval: 30 },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "rgba(255, 255, 255, 0.05)" } },
        axisLabel: {
          color: "#64748B",
          fontSize: 11,
          formatter: (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(0)}%`,
        },
      },
      series,
    };
  }, [curves, labels, startDoy, endDoy, visibleHorizons]);

  return (
    <div className="w-full h-[380px]" data-testid="seasonality-chart">
      <EChartWrapper option={option} onChartReady={handleChartReady} events={events} />
    </div>
  );
}
