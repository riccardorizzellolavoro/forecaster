"use client";

import React, { useState } from "react";
import { Check, Database, KeyRound, RefreshCw, Server, ShieldCheck } from "lucide-react";
import { localDb, type AiProvider, type AppSettings } from "@/lib/db";
import { COT_CONTRACTS, fetchLiveCftcCot } from "@/lib/quant/cot";

interface SettingsViewProps {
  settings: AppSettings;
  onSave: (next: AppSettings) => void;
}

export function SettingsView({ settings, onSave }: SettingsViewProps) {
  const [provider, setProvider] = useState<AiProvider>(settings.aiProvider);
  const [ollamaUrl, setOllamaUrl] = useState(settings.ollamaUrl);
  const [ollamaModel, setOllamaModel] = useState(settings.ollamaModel);
  const [openaiBaseUrl, setOpenaiBaseUrl] = useState(settings.openaiBaseUrl);
  const [openaiModel, setOpenaiModel] = useState(settings.openaiModel);
  const [apiKey, setApiKey] = useState(settings.apiKey);
  const [saved, setSaved] = useState(false);

  const [refreshingData, setRefreshingData] = useState(false);
  const [dataNotice, setDataNotice] = useState<string | null>(null);

  const info = localDb.getStorageInfo();

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated = await localDb.saveSettings({
      aiProvider: provider,
      ollamaUrl: ollamaUrl.trim() || "http://localhost:11434",
      ollamaModel: ollamaModel.trim() || "llama3.2",
      openaiBaseUrl: openaiBaseUrl.trim() || "https://api.openai.com/v1",
      openaiModel: openaiModel.trim() || "gpt-4o-mini",
      apiKey: apiKey.trim(),
    });
    onSave(updated);
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  const handleBulkCftcRefresh = async () => {
    setRefreshingData(true);
    setDataNotice(null);
    let synced = 0;
    for (const c of COT_CONTRACTS.slice(0, 4)) {
      try {
        const live = await fetchLiveCftcCot(c.code);
        await localDb.setKv(`cot_cache_${c.code}`, live);
        synced++;
      } catch {
        // continue
      }
    }
    setRefreshingData(false);
    setDataNotice(
      synced > 0
        ? `Refreshed ${synced} live CFTC contracts into local SQLite.`
        : "Offline / CORS fallback active — local embedded CFTC & SEC datasets remain ready."
    );
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Settings</h1>
        <p className="mt-1 text-sm text-slate-400">
          Zero cloud accounts · Portable executable-relative SQLite paths, local data refresh, and
          optional BYOK / Ollama AI configuration.
        </p>
      </div>

      {/* Portable Storage Paths */}
      <div
        data-testid="settings-storage-card"
        className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <Database className="w-4 h-4 text-[#10B981]" />
          <h2 className="text-sm font-semibold text-white">{info.label}</h2>
        </div>

        <div className="grid grid-cols-1 gap-3 text-xs">
          <div className="flex items-center justify-between gap-4 py-2 border-b border-white/[0.06]">
            <span className="text-slate-400">SQLite Database</span>
            <code className="font-mono-num text-slate-200">{info.dbPath}</code>
          </div>
          <div className="flex items-center justify-between gap-4 py-2 border-b border-white/[0.06]">
            <span className="text-slate-400">Imported PDF / TXT Filings</span>
            <code className="font-mono-num text-slate-200">{info.filingsDir}</code>
          </div>
          <div className="flex items-center justify-between gap-4 py-2">
            <span className="text-slate-400">Portable WebView2 User Data</span>
            <code className="font-mono-num text-slate-200">{info.webview2Dir}</code>
          </div>
        </div>
      </div>

      {/* Local Data Refresh */}
      <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Local Data Refresh (CFTC / SEC)</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Sync fresh weekly CFTC Commitment of Traders positioning into SQLite or import CSV
              files in the Seasonality &amp; Smart Money tabs.
            </p>
          </div>
          <button
            type="button"
            disabled={refreshingData}
            onClick={handleBulkCftcRefresh}
            className="inline-flex items-center gap-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] px-4 py-2 text-xs font-medium text-white cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshingData ? "animate-spin" : ""}`} />
            Refresh CFTC Data
          </button>
        </div>
        {dataNotice && <p className="text-xs text-slate-300">{dataNotice}</p>}
      </div>

      {/* AI Analyst Configuration (Offline / Ollama / BYOK) */}
      <form
        onSubmit={handleSave}
        className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5"
      >
        <div>
          <h2 className="text-sm font-semibold text-white">AI Analyst Provider (Cmd+J)</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Choose offline SQLite FTS5 grounding, local Ollama, or Bring Your Own Key (BYOK).
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 p-1 rounded-lg bg-[#0B0E14] border border-white/[0.08]">
          {(
            [
              { id: "local", label: "Offline SQLite FTS5", icon: ShieldCheck },
              { id: "ollama", label: "Local Ollama", icon: Server },
              { id: "openai", label: "BYOK API Key", icon: KeyRound },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = provider === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setProvider(item.id)}
                className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium transition cursor-pointer ${
                  active ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {provider === "ollama" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Ollama Base URL</label>
              <input
                type="text"
                value={ollamaUrl}
                onChange={(e) => setOllamaUrl(e.target.value)}
                className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Ollama Model</label>
              <input
                type="text"
                value={ollamaModel}
                onChange={(e) => setOllamaModel(e.target.value)}
                className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
          </div>
        )}

        {provider === "openai" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">API Base URL</label>
                <input
                  type="text"
                  value={openaiBaseUrl}
                  onChange={(e) => setOpenaiBaseUrl(e.target.value)}
                  className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Model</label>
                <input
                  type="text"
                  value={openaiModel}
                  onChange={(e) => setOpenaiModel(e.target.value)}
                  className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">
                API Key (Saved Only in Local SQLite)
              </label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk-..."
                className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-[#10B981] flex items-center gap-1">
            {saved && (
              <>
                <Check className="w-3.5 h-3.5" /> Saved to local SQLite
              </>
            )}
          </span>
          <button
            type="submit"
            data-testid="settings-save-btn"
            className="rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] px-5 py-2 text-xs font-medium text-white cursor-pointer"
          >
            Save Preferences
          </button>
        </div>
      </form>
    </div>
  );
}
