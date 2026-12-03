import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Forecaster.biz — Financial Intelligence Terminal & Quant Seasonality",
  description:
    "Deterministic multi-model stock valuation, 30-year detrended seasonality, CFTC Commitment of Traders & insider tracking, and zero-hallucination citation-locked AI financial analyst.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#07090E] text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}
