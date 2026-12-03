import React from "react";

interface LogoProps {
  dark?: boolean;
  compact?: boolean;
}

export function ForecasterLogo({ dark = false, compact = false }: LogoProps) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <svg
        width={compact ? 30 : 36}
        height={compact ? 30 : 36}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="fcOrbitGrad" x1="4" y1="6" x2="36" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#5C9CE6" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
        </defs>
        {/* Outer globe sphere */}
        <circle cx="20" cy="20" r="11.5" stroke="url(#fcOrbitGrad)" strokeWidth="2" />
        {/* Meridian & latitude arcs */}
        <ellipse cx="20" cy="20" rx="5.5" ry="11.5" stroke="url(#fcOrbitGrad)" strokeWidth="1.4" opacity="0.85" />
        <line x1="8.8" y1="20" x2="31.2" y2="20" stroke="url(#fcOrbitGrad)" strokeWidth="1.3" opacity="0.7" />
        {/* Tilted orbital ring */}
        <ellipse
          cx="20"
          cy="20"
          rx="17.5"
          ry="6.5"
          transform="rotate(-24 20 20)"
          stroke={dark ? "#7DD3FC" : "#0F172A"}
          strokeWidth="1.8"
        />
        {/* Satellite data node */}
        <circle cx="34.5" cy="13.5" r="2.6" fill="#5C9CE6" />
      </svg>
      <div className="flex flex-col leading-none">
        <span
          className={`font-extrabold tracking-tight ${
            compact ? "text-[16px]" : "text-[19px]"
          } ${dark ? "text-white" : "text-[#0B1320]"}`}
        >
          Forecaster<span className="text-[#5C9CE6]">.biz</span>
        </span>
        <span
          className={`mt-0.5 text-[10px] font-medium tracking-[0.04em] ${
            dark ? "text-slate-400" : "text-slate-500"
          }`}
        >
          Forecaster means profits
        </span>
      </div>
    </div>
  );
}
