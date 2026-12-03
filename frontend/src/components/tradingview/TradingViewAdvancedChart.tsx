"use client";

import React, { useEffect, useRef } from "react";

interface TradingViewAdvancedChartProps {
  symbol: string;
  interval?: string;
  compact?: boolean;
  className?: string;
}

export function TradingViewAdvancedChart({
  symbol,
  interval = "D",
  compact = false,
  className = "w-full h-full",
}: TradingViewAdvancedChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Clean up any previous TradingView script/iframe before remounting for new symbol
    container.innerHTML = "";

    const widgetHost = document.createElement("div");
    widgetHost.className = "tradingview-widget-container__widget";
    widgetHost.style.width = "100%";
    widgetHost.style.height = "100%";
    container.appendChild(widgetHost);

    const script = document.createElement("script");
    script.src =
      "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
    script.type = "text/javascript";
    script.async = true;
    script.textContent = JSON.stringify({
      autosize: true,
      symbol,
      interval,
      timezone: "Etc/UTC",
      theme: "dark",
      style: "1",
      locale: "en",
      backgroundColor: "#0B0E14",
      gridColor: "rgba(255, 255, 255, 0.04)",
      allow_symbol_change: true,
      hide_side_toolbar: compact,
      calendar: false,
      details: false,
      hotlist: false,
      save_image: true,
      support_host: "https://www.tradingview.com",
    });

    container.appendChild(script);

    return () => {
      container.innerHTML = "";
    };
  }, [symbol, interval, compact]);

  return (
    <div
      ref={containerRef}
      data-testid="tv-advanced-chart"
      data-symbol={symbol}
      className={`tradingview-widget-container bg-[#0B0E14] ${className}`}
    />
  );
}
