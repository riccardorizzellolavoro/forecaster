"use client";

import React, { createContext, useContext } from "react";

interface TerminalContextValue {
  activeTicker: string;
  openAiDrawer: (initialQuestion?: string) => void;
  openTickerSearch: () => void;
}

export const TerminalContext = createContext<TerminalContextValue>({
  activeTicker: "AAPL",
  openAiDrawer: () => {},
  openTickerSearch: () => {},
});

export function useTerminal() {
  return useContext(TerminalContext);
}
