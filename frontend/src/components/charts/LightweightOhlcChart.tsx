"use client";

import React, { useEffect, useRef } from "react";
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  createChart,
  type IChartApi,
  type Time,
} from "lightweight-charts";
import type { OhlcvBar } from "@/lib/types";

interface LightweightOhlcChartProps {
  bars: OhlcvBar[];
  assetClass?: string;
  height?: number;
}

export function LightweightOhlcChart({
  bars,
  assetClass,
  height = 420,
}: LightweightOhlcChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || bars.length === 0) return;

    const chart = createChart(container, {
      width: container.clientWidth || 720,
      height,
      layout: {
        background: { type: ColorType.Solid, color: "#12161F" },
        textColor: "#94A3B8",
        fontFamily: "var(--font-jetbrains-mono), monospace",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: "rgba(255, 255, 255, 0.04)" },
        horzLines: { color: "rgba(255, 255, 255, 0.04)" },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: "rgba(59, 130, 246, 0.55)", width: 1, style: 2 },
        horzLine: { color: "rgba(59, 130, 246, 0.55)", width: 1, style: 2 },
      },
      rightPriceScale: {
        borderColor: "rgba(255, 255, 255, 0.08)",
        scaleMargins: { top: 0.08, bottom: 0.08 },
      },
      timeScale: {
        borderColor: "rgba(255, 255, 255, 0.08)",
        timeVisible: false,
      },
    });

    chartRef.current = chart;

    const isForex = assetClass === "forex";
    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: "#10B981",
      downColor: "#F43F5E",
      borderUpColor: "#10B981",
      borderDownColor: "#F43F5E",
      wickUpColor: "#10B981",
      wickDownColor: "#F43F5E",
      priceFormat: isForex
        ? { type: "price", precision: 4, minMove: 0.0001 }
        : { type: "price", precision: 2, minMove: 0.01 },
    });

    candleSeries.setData(
      bars.map((b) => ({
        time: b.time as Time,
        open: b.open,
        high: b.high,
        low: b.low,
        close: b.close,
      }))
    );
    chart.timeScale().fitContent();

    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && chartRef.current) {
        chartRef.current.applyOptions({ width: Math.floor(rect.width) });
      }
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      chart.remove();
      chartRef.current = null;
    };
  }, [bars, assetClass, height]);

  return (
    <div
      ref={containerRef}
      data-testid="lightweight-ohlc-chart"
      className="w-full rounded-lg overflow-hidden"
      style={{ height }}
    />
  );
}
