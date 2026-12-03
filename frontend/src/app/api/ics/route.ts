import { NextResponse } from "next/server";

export async function GET() {
  // Wednesday, December 16, 2026, 11:00 CET (UTC+1) => 10:00 UTC to 12:00 UTC
  const icsContent = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Forecaster.biz//Keynote Live Event 2026//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    "UID:forecaster-keynote-20261216@forecaster.biz",
    "DTSTAMP:20261203T080000Z",
    "DTSTART:20261216T100000Z",
    "DTEND:20261216T120000Z",
    "SUMMARY:Forecaster Keynote LIVE EVENT — A NEW WORLD",
    "DESCRIPTION:Join the Forecaster.biz Live Keynote unveiling our deterministic multi-model Fair Value engine\\, 30-year detrended Seasonality scanner\\, CFTC COT Smart Money alerts\\, and citation-locked AI Financial Analyst.\\n\\nAccess Terminal: http://localhost:3000/terminal",
    "LOCATION:Live Stream — Forecaster.biz",
    "STATUS:CONFIRMED",
    "BEGIN:VALARM",
    "TRIGGER:-PT15M",
    "ACTION:DISPLAY",
    "DESCRIPTION:Forecaster Keynote LIVE EVENT starts in 15 minutes",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  return new NextResponse(icsContent, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="forecaster-keynote-2026.ics"',
      "Cache-Control": "no-store",
    },
  });
}
