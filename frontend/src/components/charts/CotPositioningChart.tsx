"use client";

import React, { useMemo } from "react";
import type { EChartsOption } from "echarts";
import type { CotPoint } from "@/lib/quant/cot";
import { EChartWrapper } from "./EChartWrapper";

interface CotPositioningChartProps {
  points: CotPoint[];
  contractName: string;
  viewMode: "net" | "percentile";
}

export function CotPositioningChart({
  points,
  contractName,
  viewMode,
}: CotPositioningChartProps) {
  const option: EChartsOption = useMemo(() => {
    const dates = points.map((p) => p.date);
    const prices = points.map((p) => p.price);

    if (viewMode === "percentile") {
      return {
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
            name: "Commercial Hedgers 52W %",
            type: "line",
            data: points.map((p) => p.commercial_percentile_52w),
            showSymbol: false,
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
            name: "Large Speculators 52W %",
            type: "line",
            data: points.map((p) => p.large_spec_percentile_52w),
            showSymbol: false,
            lineStyle: { color: "#3B82F6", width: 1.8 },
          },
          {
            name: `${contractName} Price`,
            type: "line",
            yAxisIndex: 1,
            data: prices,
            showSymbol: false,
            lineStyle: { color: "#94A3B8", width: 1.3, type: "dotted" },
          },
        ],
      };
    }

    return {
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
            formatter: (v: number) => `${(v / 1000).toFixed(0)}k`,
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
          name: "Commercial Hedgers",
          type: "bar",
          data: points.map((p) => p.commercial_net),
          itemStyle: { color: "rgba(16, 185, 129, 0.55)" },
        },
        {
          name: "Large Speculators",
          type: "line",
          data: points.map((p) => p.large_spec_net),
          showSymbol: false,
          lineStyle: { color: "#3B82F6", width: 2 },
        },
        {
          name: "Small Traders",
          type: "line",
          data: points.map((p) => p.small_trader_net),
          showSymbol: false,
          lineStyle: { color: "#64748B", width: 1.5 },
        },
        {
          name: "Futures Price",
          type: "line",
          yAxisIndex: 1,
          data: prices,
          showSymbol: false,
          lineStyle: { color: "#E2E8F0", width: 1.6 },
        },
      ],
    };
  }, [points, contractName, viewMode]);

  return (
    <div className="w-full h-[360px]" data-testid="cot-chart">
      <EChartWrapper option={option} />
    </div>
  );
}
