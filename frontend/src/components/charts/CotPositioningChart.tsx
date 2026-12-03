"use client";

import React, { useMemo } from "react";
import type { EChartsOption } from "echarts";
import type { CotPoint } from "@/lib/types";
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
          backgroundColor: "#0F172A",
          borderColor: "#334155",
          textStyle: { color: "#F8FAFC", fontSize: 12 },
        },
        legend: {
          top: 4,
          textStyle: { color: "#CBD5E1", fontSize: 11 },
        },
        grid: { left: 52, right: 64, top: 42, bottom: 32 },
        xAxis: {
          type: "category",
          data: dates,
          axisLine: { lineStyle: { color: "#334155" } },
          axisLabel: { color: "#94A3B8", fontSize: 10 },
        },
        yAxis: [
          {
            type: "value",
            min: 0,
            max: 100,
            name: "52W COT %",
            nameTextStyle: { color: "#94A3B8", fontSize: 10 },
            splitLine: { lineStyle: { color: "rgba(30, 41, 59, 0.65)" } },
            axisLabel: { color: "#94A3B8", formatter: "{value}%" },
          },
          {
            type: "value",
            name: "Price",
            scale: true,
            nameTextStyle: { color: "#94A3B8", fontSize: 10 },
            splitLine: { show: false },
            axisLabel: { color: "#94A3B8" },
          },
        ],
        series: [
          {
            name: "Commercial Hedgers 52W Pct",
            type: "line",
            data: points.map((p) => p.commercial_percentile_52w),
            showSymbol: false,
            lineStyle: { color: "#10B981", width: 2.5 },
            areaStyle: { color: "rgba(16, 185, 129, 0.12)" },
            markLine: {
              silent: true,
              symbol: "none",
              data: [
                { yAxis: 80, lineStyle: { color: "#10B981", type: "dashed" }, label: { formatter: "80% Bullish Extreme", color: "#34D399" } },
                { yAxis: 20, lineStyle: { color: "#F43F5E", type: "dashed" }, label: { formatter: "20% Bearish Extreme", color: "#FB7185" } },
              ],
            },
          },
          {
            name: "Large Speculators 52W Pct",
            type: "line",
            data: points.map((p) => p.large_spec_percentile_52w),
            showSymbol: false,
            lineStyle: { color: "#5C9CE6", width: 2 },
          },
          {
            name: `${contractName} Price`,
            type: "line",
            yAxisIndex: 1,
            data: prices,
            showSymbol: false,
            lineStyle: { color: "#F8FAFC", width: 1.5, type: "dotted" },
          },
        ],
      };
    }

    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#0F172A",
        borderColor: "#334155",
        textStyle: { color: "#F8FAFC", fontSize: 12 },
      },
      legend: {
        top: 4,
        textStyle: { color: "#CBD5E1", fontSize: 11 },
      },
      grid: { left: 68, right: 64, top: 44, bottom: 32 },
      xAxis: {
        type: "category",
        data: dates,
        axisLine: { lineStyle: { color: "#334155" } },
        axisLabel: { color: "#94A3B8", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Net Contracts",
          nameTextStyle: { color: "#94A3B8", fontSize: 10 },
          splitLine: { lineStyle: { color: "rgba(30, 41, 59, 0.65)" } },
          axisLabel: {
            color: "#94A3B8",
            formatter: (v: number) => `${(v / 1000).toFixed(0)}k`,
          },
        },
        {
          type: "value",
          name: "Futures Price",
          scale: true,
          nameTextStyle: { color: "#94A3B8", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#94A3B8" },
        },
      ],
      series: [
        {
          name: "Commercial Hedgers Net",
          type: "bar",
          data: points.map((p) => p.commercial_net),
          itemStyle: { color: "rgba(16, 185, 129, 0.68)" },
        },
        {
          name: "Large Speculators Net",
          type: "line",
          data: points.map((p) => p.large_spec_net),
          showSymbol: false,
          lineStyle: { color: "#5C9CE6", width: 2.4 },
        },
        {
          name: "Small Traders Net",
          type: "line",
          data: points.map((p) => p.small_trader_net),
          showSymbol: false,
          lineStyle: { color: "#A855F7", width: 1.6 },
        },
        {
          name: "Futures Price",
          type: "line",
          yAxisIndex: 1,
          data: prices,
          showSymbol: false,
          lineStyle: { color: "#F59E0B", width: 2 },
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
