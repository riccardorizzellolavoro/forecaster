"use client";

import React, { useEffect, useRef } from "react";

interface TradingViewEmbedWidgetProps {
  scriptUrl: string;
  config: Record<string, unknown>;
  height?: number | string;
  testId?: string;
}

export function TradingViewEmbedWidget({
  scriptUrl,
  config,
  height = 460,
  testId,
}: TradingViewEmbedWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const serialized = JSON.stringify(config);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.innerHTML = "";
    const host = document.createElement("div");
    host.className = "tradingview-widget-container__widget";
    host.style.width = "100%";
    host.style.height = "100%";
    container.appendChild(host);

    const script = document.createElement("script");
    script.src = scriptUrl;
    script.type = "text/javascript";
    script.async = true;
    script.textContent = serialized;
    container.appendChild(script);

    return () => {
      container.innerHTML = "";
    };
  }, [scriptUrl, serialized]);

  return (
    <div
      ref={containerRef}
      data-testid={testId}
      className="tradingview-widget-container w-full overflow-hidden rounded-lg bg-[#0B0E14]"
      style={{ height }}
    />
  );
}
