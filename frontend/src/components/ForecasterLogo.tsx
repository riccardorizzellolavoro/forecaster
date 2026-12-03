import React from "react";

interface LogoProps {
  dark?: boolean;
  compact?: boolean;
  iconOnly?: boolean;
}

export function ForecasterLogo({ dark = true, compact = false, iconOnly = false }: LogoProps) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <svg
        width={compact || iconOnly ? 28 : 32}
        height={compact || iconOnly ? 28 : 32}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <circle cx="20" cy="20" r="11.5" stroke="#3B82F6" strokeWidth="1.9" />
        <ellipse cx="20" cy="20" rx="5.5" ry="11.5" stroke="#3B82F6" strokeWidth="1.3" opacity="0.75" />
        <line x1="8.8" y1="20" x2="31.2" y2="20" stroke="#3B82F6" strokeWidth="1.2" opacity="0.6" />
        <ellipse
          cx="20"
          cy="20"
          rx="17"
          ry="6"
          transform="rotate(-24 20 20)"
          stroke={dark ? "#E2E8F0" : "#0F172A"}
          strokeWidth="1.6"
          opacity="0.85"
        />
        <circle cx="34.2" cy="13.8" r="2.4" fill="#3B82F6" />
      </svg>
      {!iconOnly && (
        <span
          className={`font-semibold tracking-tight whitespace-nowrap ${
            compact ? "text-[15px]" : "text-[17px]"
          } ${dark ? "text-white" : "text-slate-900"}`}
        >
          Forecaster<span className="text-[#3B82F6]">.biz</span>
        </span>
      )}
    </div>
  );
}
