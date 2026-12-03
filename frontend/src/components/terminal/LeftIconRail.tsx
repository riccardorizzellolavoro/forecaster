"use client";

import React from "react";
import {
  Bookmark,
  Calendar,
  CandlestickChart,
  Compass,
  Globe2,
  Radar,
  Settings,
} from "lucide-react";
import { ForecasterLogo } from "@/components/ForecasterLogo";

export type TopViewId =
  | "workspace"
  | "screener"
  | "macro"
  | "calendar"
  | "smart-money"
  | "watchlist"
  | "settings";

interface LeftIconRailProps {
  activeView: TopViewId;
  onSelectView: (view: TopViewId) => void;
}

const PRIMARY_NAV_ITEMS: Array<{
  id: Exclude<TopViewId, "settings">;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "workspace", label: "Workspace", icon: CandlestickChart },
  { id: "screener", label: "Screeners", icon: Compass },
  { id: "macro", label: "Macro", icon: Globe2 },
  { id: "calendar", label: "Calendar", icon: Calendar },
  { id: "smart-money", label: "Smart Money", icon: Radar },
  { id: "watchlist", label: "Watchlist", icon: Bookmark },
];

export function LeftIconRail({ activeView, onSelectView }: LeftIconRailProps) {
  const settingsActive = activeView === "settings";

  return (
    <aside
      aria-label="Forecaster Primary Navigation"
      data-testid="left-icon-rail"
      className="fixed left-0 top-0 bottom-0 z-40 w-16 hover:w-52 transition-all duration-200 ease-out bg-[#12161F] border-r border-white/[0.08] flex flex-col justify-between overflow-hidden group shadow-xl"
    >
      <div>
        <button
          type="button"
          onClick={() => onSelectView("workspace")}
          className="w-full h-14 px-[18px] flex items-center gap-3 border-b border-white/[0.08] cursor-pointer text-left"
        >
          <ForecasterLogo dark iconOnly />
          <span className="text-[15px] font-semibold tracking-tight text-white opacity-0 group-hover:opacity-100 transition-opacity duration-150 whitespace-nowrap">
            Forecaster
          </span>
        </button>

        {/* 6 Clean Top-Level Icons */}
        <nav className="p-2.5 mt-2 space-y-1">
          {PRIMARY_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                onClick={() => onSelectView(item.id)}
                data-testid={`nav-${item.id}`}
                className={`w-full h-10 px-3 rounded-lg flex items-center gap-3.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? "bg-white/[0.09] text-white"
                    : "text-slate-400 hover:text-white hover:bg-white/[0.04]"
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    active ? "text-[#3B82F6]" : ""
                  }`}
                />
                <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom-Pinned Settings Gear + Portable Status */}
      <div className="p-2.5 border-t border-white/[0.08] space-y-1.5">
        <button
          type="button"
          title="Settings"
          onClick={() => onSelectView("settings")}
          data-testid="nav-settings"
          className={`w-full h-10 px-3 rounded-lg flex items-center gap-3.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
            settingsActive
              ? "bg-white/[0.09] text-white"
              : "text-slate-400 hover:text-white hover:bg-white/[0.04]"
          }`}
        >
          <Settings
            className={`w-[18px] h-[18px] shrink-0 ${
              settingsActive ? "text-[#3B82F6]" : ""
            }`}
          />
          <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-150">
            Settings
          </span>
        </button>

        <div className="px-3 py-1 text-[11px] text-slate-500 whitespace-nowrap overflow-hidden">
          <span className="font-mono-num text-[#10B981]">●</span>
          <span className="ml-2.5 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
            Portable SQLite
          </span>
        </div>
      </div>
    </aside>
  );
}
