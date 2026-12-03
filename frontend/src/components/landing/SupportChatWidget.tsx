"use client";

import React, { useState } from "react";
import { MessageCircle, Send, X, Sparkles } from "lucide-react";

interface ChatMsg {
  role: "agent" | "user";
  text: string;
}

const QUICK_REPLIES = [
  "How does the 7-day free trial work?",
  "When is the Keynote LIVE event?",
  "Which assets have 30Y seasonality?",
];

function respondSupport(input: string): string {
  const lower = input.toLowerCase();
  if (lower.includes("trial") || lower.includes("free") || lower.includes("credit")) {
    return "You get 7 full days of Forecaster Terminal access with zero credit card required. Click 'Try now for free' in the navbar to open the workspace immediately.";
  }
  if (lower.includes("keynote") || lower.includes("event") || lower.includes("dec")) {
    return "The Forecaster Keynote LIVE EVENT ('A NEW WORLD') airs Wednesday, December 16, 2026 at 11:00 CET (UTC+1). Click 'Register for the event' in the hero to grab your .ics calendar invite!";
  }
  if (lower.includes("season") || lower.includes("asset") || lower.includes("ticker")) {
    return "All core assets—AAPL, NVDA, MSFT, GOOGL, AMZN, AMD, EURUSD, BTCUSD, GC=F (Gold), ES=F, and CL=F—include 30-year detrended seasonal curves and drag-to-select date backtesting.";
  }
  return "Thanks for reaching out! Our quant support desk is online. You can jump straight into /terminal to test DCF/EVA Fair Value, 30Y Seasonality, CFTC COT, and the citation-locked AI Analyst right now.";
}

export function SupportChatWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: "agent",
      text: "Hi! Welcome to Forecaster.biz Live Support. Ask anything about our 7-day trial, Keynote event, or quantitative terminal.",
    },
  ]);

  const send = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setMessages((prev) => [
      ...prev,
      { role: "user", text: trimmed },
      { role: "agent", text: respondSupport(trimmed) },
    ]);
    setInput("");
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {open ? (
        <div className="w-[340px] sm:w-[370px] rounded-2xl bg-[#0F1624] border border-slate-700 shadow-2xl overflow-hidden text-slate-100 flex flex-col">
          <div className="bg-gradient-to-r from-[#172554] to-[#1E3A8A] px-4 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#5C9CE6] text-white flex items-center justify-center shadow">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-white leading-tight">Forecaster Support</div>
                <div className="flex items-center gap-1.5 text-[11px] text-emerald-300">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  Online • Typical reply &lt; 1 min
                </div>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close live support chat"
              onClick={() => setOpen(false)}
              className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3.5 space-y-3 max-h-72 overflow-y-auto terminal-scroll bg-[#090D16]">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.role === "user"
                      ? "bg-[#5C9CE6] text-white rounded-br-sm"
                      : "bg-[#151F33] text-slate-200 border border-slate-800 rounded-bl-sm"
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}

            <div className="flex flex-wrap gap-1.5 pt-1">
              {QUICK_REPLIES.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => send(q)}
                  className="text-[11px] rounded-full border border-slate-700 bg-slate-900 hover:border-[#5C9CE6] hover:text-white text-slate-300 px-2.5 py-1 transition cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="p-3 border-t border-slate-800 bg-[#0F1624] flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Write a message..."
              className="flex-1 rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#5C9CE6]"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="p-2 rounded-lg bg-[#5C9CE6] hover:bg-[#498AD8] text-white transition cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open live support chat"
          data-testid="support-chat-toggle"
          className="group inline-flex items-center gap-2.5 rounded-full bg-[#5C9CE6] hover:bg-[#498AD8] text-white pl-4 pr-5 py-3.5 shadow-2xl shadow-[#5C9CE6]/35 transition transform hover:scale-[1.03] cursor-pointer"
        >
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400" />
          </span>
          <MessageCircle className="w-5 h-5" />
          <span className="text-xs font-bold hidden sm:inline">Live Support</span>
        </button>
      )}
    </div>
  );
}
