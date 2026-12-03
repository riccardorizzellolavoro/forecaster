"use client";

import React, { useEffect, useRef } from "react";
import * as echarts from "echarts";
import type { ECharts, EChartsOption } from "echarts";

interface EChartWrapperProps {
  option: EChartsOption;
  className?: string;
  style?: React.CSSProperties;
  onChartReady?: (instance: ECharts) => void;
  events?: Record<string, (params: unknown) => void>;
}

export function EChartWrapper({
  option,
  className = "w-full h-full",
  style,
  onChartReady,
  events,
}: EChartWrapperProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<ECharts | null>(null);
  const eventsRef = useRef(events);
  eventsRef.current = events;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const instance = echarts.init(el, undefined, { renderer: "canvas" });
    chartRef.current = instance;

    if (onChartReady) {
      onChartReady(instance);
    }

    const observer = new ResizeObserver(() => {
      if (chartRef.current && !chartRef.current.isDisposed()) {
        chartRef.current.resize();
      }
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      if (chartRef.current && !chartRef.current.isDisposed()) {
        chartRef.current.dispose();
      }
      chartRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const instance = chartRef.current;
    if (!instance || instance.isDisposed()) return;
    instance.setOption(option, { notMerge: true, lazyUpdate: false });
  }, [option]);

  useEffect(() => {
    const instance = chartRef.current;
    if (!instance || instance.isDisposed() || !events) return;

    const entries = Object.entries(events);
    for (const [eventName, handler] of entries) {
      instance.off(eventName);
      instance.on(eventName, (params: unknown) => {
        eventsRef.current?.[eventName]?.(params);
      });
    }

    return () => {
      if (!instance.isDisposed()) {
        for (const [eventName] of entries) {
          instance.off(eventName);
        }
      }
    };
  }, [events]);

  return <div ref={containerRef} className={className} style={style} />;
}
