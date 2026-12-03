"use client";

import React, { useCallback, useMemo, useRef } from "react";
import type { ECharts, EChartsOption } from "echarts";
import type { SeasonalPoint } from "@/lib/types";
import { EChartWrapper } from "./EChartWrapper";

interface SeasonalityChartProps {
  curves: SeasonalPoint[];
  startDoy: number;
  endDoy: number;
  visibleHorizons: { y10: boolean; y20: boolean; y30: boolean };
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
    // Activate horizontal drag-select brush tool immediately so users can drag any date window directly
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
          // Clear temporary brush rectangle because markArea renders the persisted window cleanly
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
        name: "10-Year Detrended",
        type: "line",
        data: curves.map((c) => c.curve_10y),
        smooth: 0.25,
        showSymbol: false,
        lineStyle: { color: "#5C9CE6", width: 2.5 },
        itemStyle: { color: "#5C9CE6" },
        markArea: {
          silent: true,
          itemStyle: {
            color: "rgba(16, 185, 129, 0.16)",
            borderColor: "rgba(16, 185, 129, 0.55)",
            borderWidth: 1,
            borderType: "dashed",
          },
          data: markAreaData as never,
        },
      });
    }

    if (visibleHorizons.y20) {
      series.push({
        name: "20-Year Detrended",
        type: "line",
        data: curves.map((c) => c.curve_20y),
        smooth: 0.25,
        showSymbol: false,
        lineStyle: { color: "#10B981", width: 2.5 },
        itemStyle: { color: "#10B981" },
        ...(series.length === 0
          ? {
              markArea: {
                silent: true,
                itemStyle: {
                  color: "rgba(16, 185, 129, 0.16)",
                  borderColor: "rgba(16, 185, 129, 0.55)",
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
        name: "30-Year Detrended",
        type: "line",
        data: curves.map((c) => c.curve_30y),
        smooth: 0.25,
        showSymbol: false,
        lineStyle: { color: "#F59E0B", width: 2, type: "dashed" },
        itemStyle: { color: "#F59E0B" },
        ...(series.length === 0
          ? {
              markArea: {
                silent: true,
                itemStyle: {
                  color: "rgba(16, 185, 129, 0.16)",
                  borderColor: "rgba(16, 185, 129, 0.55)",
                  borderWidth: 1,
                  borderType: "dashed",
                },
                data: markAreaData as never,
              },
            }
          : {}),
      });
    }

    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#0F172A",
        borderColor: "#334155",
        textStyle: { color: "#F8FAFC", fontSize: 12 },
        valueFormatter: (val) => {
          const n = Number(val);
          return `${n > 0 ? "+" : ""}${n.toFixed(2)}%`;
        },
      },
      legend: {
        top: 4,
        left: 8,
        textStyle: { color: "#CBD5E1", fontSize: 11 },
      },
      toolbox: {
        show: true,
        right: 12,
        top: 0,
        feature: {
          brush: { type: ["lineX", "clear"] },
        },
        iconStyle: { borderColor: "#94A3B8" },
      },
      brush: {
        xAxisIndex: 0,
        brushStyle: {
          borderWidth: 1,
          color: "rgba(92, 156, 230, 0.22)",
          borderColor: "#5C9CE6",
        },
      },
      grid: { left: 54, right: 20, top: 44, bottom: 34 },
      xAxis: {
        type: "category",
        data: labels,
        boundaryGap: false,
        axisLine: { lineStyle: { color: "#334155" } },
        axisLabel: {
          color: "#94A3B8",
          fontSize: 11,
          interval: 29,
        },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "rgba(30, 41, 59, 0.65)" } },
        axisLabel: {
          color: "#94A3B8",
          fontSize: 11,
          formatter: (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)}%`,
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
