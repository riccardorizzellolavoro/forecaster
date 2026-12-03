"use client";

import React, { useMemo } from "react";
import type { EChartsOption } from "echarts";
import {
  computeCotGapSeries,
  getDisaggregatedLabels,
  type CotPoint,
  type CotTraderGroupId,
} from "@/lib/quant/cot";
import { EChartWrapper } from "./EChartWrapper";

export type CotChartViewMode = "net" | "pct_oi" | "percentile" | "gap";
export type CotGroupMode = "legacy" | "disaggregated";

interface CotPositioningChartProps {
  points: CotPoint[];
  contractName: string;
  reportFamily: "financial" | "commodity";
  viewMode: CotChartViewMode;
  groupMode: CotGroupMode;
  gapGroupA?: CotTraderGroupId;
  gapGroupB?: CotTraderGroupId;
}

const GROUP_LABELS: Record<CotTraderGroupId, string> = {
  commercial_net: "Commercials",
  large_spec_net: "Large Speculators",
  small_trader_net: "Small Traders",
  disagg_primary_net: "Asset Mgrs / Producers",
  disagg_spec_net: "Lev. Funds / Managed Money",
  disagg_dealer_net: "Dealers / Swap Dealers",
};

export function CotPositioningChart({
  points,
  contractName,
  reportFamily,
  viewMode,
  groupMode,
  gapGroupA = "commercial_net",
  gapGroupB = "large_spec_net",
}: CotPositioningChartProps) {
  const disaggLabels = getDisaggregatedLabels(reportFamily);

  const option: EChartsOption = useMemo(() => {
    const dates = points.map((p) => p.date);
    const prices = points.map((p) => p.price);

    if (viewMode === "gap") {
      const gapData = computeCotGapSeries(points, gapGroupA, gapGroupB);
      const labelA = GROUP_LABELS[gapGroupA];
      const labelB = GROUP_LABELS[gapGroupB];
      return {
        animation: false,
        backgroundColor: "transparent",
        tooltip: {
          trigger: "axis",
          backgroundColor: "#12161F",
          borderColor: "rgba(255,255,255,0.12)",
          textStyle: { color: "#F1F5F9", fontSize: 12 },
        },
        legend: { top: 4, left: 0, textStyle: { color: "#94A3B8", fontSize: 11 } },
        grid: { left: 56, right: 56, top: 44, bottom: 28 },
        xAxis: {
          type: "category",
          data: dates,
          axisLine: { lineStyle: { color: "rgba(255,255,255,0.08)" } },
          axisLabel: { color: "#64748B", fontSize: 10 },
        },
        yAxis: [
          {
            type: "value",
            splitLine: { lineStyle: { color: "rgba(255,255,255,0.05)" } },
            axisLabel: {
              color: "#64748B",
              formatter: (v: number) => `${(v / 1000).toFixed(0)}k`,
            },
          },
          {
            type: "value",
            min: 0,
            max: 100,
            splitLine: { show: false },
            axisLabel: { color: "#F59E0B", formatter: "{value}%" },
          },
        ],
        series: [
          {
            name: `COT Gap (${labelA} − ${labelB})`,
            type: "bar",
            data: gapData.map((g) => ({
              value: g.gapContracts,
              itemStyle: {
                color:
                  g.gapContracts >= 0
                    ? "rgba(16, 185, 129, 0.52)"
                    : "rgba(244, 63, 94, 0.52)",
              },
            })),
          },
          {
            name: "Normalized Gap Index (52W %)",
            type: "line",
            yAxisIndex: 1,
            showSymbol: false,
            itemStyle: { color: "#F59E0B" },
            lineStyle: { color: "#F59E0B", width: 2.2 },
            data: gapData.map((g) => g.gapIndex52w),
            markLine: {
              silent: true,
              symbol: "none",
              data: [
                { yAxis: 80, lineStyle: { color: "rgba(16,185,129,0.5)", type: "dashed" }, label: { formatter: "80", color: "#10B981" } },
                { yAxis: 20, lineStyle: { color: "rgba(244,63,94,0.5)", type: "dashed" }, label: { formatter: "20", color: "#F43F5E" } },
              ],
            },
          },
        ],
      };
    }

    if (viewMode === "percentile") {
      const seriesAName =
        groupMode === "disaggregated"
          ? `${disaggLabels.primary} 52W %`
          : "Commercial Hedgers 52W %";
      const seriesBName =
        groupMode === "disaggregated"
          ? `${disaggLabels.spec} 52W %`
          : "Large Speculators 52W %";

      return {
        animation: false,
        backgroundColor: "transparent",
        tooltip: {
          trigger: "axis",
          backgroundColor: "#12161F",
          borderColor: "rgba(255,255,255,0.12)",
          textStyle: { color: "#F1F5F9", fontSize: 12 },
        },
        legend: { top: 4, left: 0, textStyle: { color: "#94A3B8", fontSize: 11 } },
        grid: { left: 48, right: 56, top: 44, bottom: 28 },
        xAxis: {
          type: "category",
          data: dates,
          axisLine: { lineStyle: { color: "rgba(255,255,255,0.08)" } },
          axisLabel: { color: "#64748B", fontSize: 10 },
        },
        yAxis: [
          {
            type: "value",
            min: 0,
            max: 100,
            splitLine: { lineStyle: { color: "rgba(255,255,255,0.05)" } },
            axisLabel: { color: "#64748B", formatter: "{value}%" },
          },
          {
            type: "value",
            scale: true,
            splitLine: { show: false },
            axisLabel: { color: "#64748B" },
          },
        ],
        series: [
          {
            name: seriesAName,
            type: "line",
            data: points.map((p) =>
              groupMode === "disaggregated"
                ? p.disagg_primary_percentile_52w
                : p.commercial_percentile_52w
            ),
            showSymbol: false,
            itemStyle: { color: "#10B981" },
            lineStyle: { color: "#10B981", width: 2 },
            areaStyle: { color: "rgba(16, 185, 129, 0.08)" },
            markLine: {
              silent: true,
              symbol: "none",
              data: [
                { yAxis: 80, lineStyle: { color: "rgba(16,185,129,0.5)", type: "dashed" }, label: { formatter: "80%", color: "#10B981" } },
                { yAxis: 20, lineStyle: { color: "rgba(244,63,94,0.5)", type: "dashed" }, label: { formatter: "20%", color: "#F43F5E" } },
              ],
            },
          },
          {
            name: seriesBName,
            type: "line",
            data: points.map((p) =>
              groupMode === "disaggregated"
                ? p.disagg_spec_percentile_52w
                : p.large_spec_percentile_52w
            ),
            showSymbol: false,
            itemStyle: { color: "#3B82F6" },
            lineStyle: { color: "#3B82F6", width: 1.8 },
          },
          {
            name: `${contractName} Price`,
            type: "line",
            yAxisIndex: 1,
            data: prices,
            showSymbol: false,
            itemStyle: { color: "#94A3B8" },
            lineStyle: { color: "#94A3B8", width: 1.3, type: "dotted" },
          },
        ],
      };
    }

    const isPctOi = viewMode === "pct_oi";
    const series1Name = groupMode === "disaggregated" ? disaggLabels.primary : "Commercial Hedgers";
    const series2Name = groupMode === "disaggregated" ? disaggLabels.spec : "Large Speculators";
    const series3Name = groupMode === "disaggregated" ? disaggLabels.dealer : "Small Traders";

    const data1 = points.map((p) =>
      groupMode === "disaggregated"
        ? isPctOi
          ? p.disagg_primary_pct_oi
          : p.disagg_primary_net
        : isPctOi
        ? p.commercial_pct_oi
        : p.commercial_net
    );
    const data2 = points.map((p) =>
      groupMode === "disaggregated"
        ? isPctOi
          ? p.disagg_spec_pct_oi
          : p.disagg_spec_net
        : isPctOi
        ? p.large_spec_pct_oi
        : p.large_spec_net
    );
    const data3 = points.map((p) =>
      groupMode === "disaggregated"
        ? isPctOi
          ? p.disagg_dealer_pct_oi
          : p.disagg_dealer_net
        : isPctOi
        ? p.small_trader_pct_oi
        : p.small_trader_net
    );

    return {
      animation: false,
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#12161F",
        borderColor: "rgba(255,255,255,0.12)",
        textStyle: { color: "#F1F5F9", fontSize: 12 },
      },
      legend: { top: 4, left: 0, textStyle: { color: "#94A3B8", fontSize: 11 } },
      grid: { left: 60, right: 56, top: 44, bottom: 28 },
      xAxis: {
        type: "category",
        data: dates,
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.08)" } },
        axisLabel: { color: "#64748B", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          splitLine: { lineStyle: { color: "rgba(255,255,255,0.05)" } },
          axisLabel: {
            color: "#64748B",
            formatter: (v: number) => (isPctOi ? `${v.toFixed(0)}%` : `${(v / 1000).toFixed(0)}k`),
          },
        },
        {
          type: "value",
          scale: true,
          splitLine: { show: false },
          axisLabel: { color: "#64748B" },
        },
      ],
      series: [
        {
          name: series1Name,
          type: "bar",
          data: data1,
          itemStyle: { color: "rgba(16, 185, 129, 0.55)" },
        },
        {
          name: series2Name,
          type: "line",
          data: data2,
          showSymbol: false,
          itemStyle: { color: "#3B82F6" },
          lineStyle: { color: "#3B82F6", width: 2 },
        },
        {
          name: series3Name,
          type: "line",
          data: data3,
          showSymbol: false,
          itemStyle: { color: "#64748B" },
          lineStyle: { color: "#64748B", width: 1.5 },
        },
        {
          name: "Futures Price",
          type: "line",
          yAxisIndex: 1,
          data: prices,
          showSymbol: false,
          itemStyle: { color: "#E2E8F0" },
          lineStyle: { color: "#E2E8F0", width: 1.6 },
        },
      ],
    };
  }, [points, contractName, viewMode, groupMode, disaggLabels, gapGroupA, gapGroupB]);

  return (
    <div className="w-full h-[360px]" data-testid="cot-chart">
      <EChartWrapper option={option} />
    </div>
  );
}
