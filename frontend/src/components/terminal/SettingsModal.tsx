"use client";

import React, { useEffect, useState } from "react";
import { Database, KeyRound, Server, ShieldCheck, X } from "lucide-react";
import { localDb, type AiProvider, type AppSettings } from "@/lib/db";

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  onSave: (next: AppSettings) => void;
  onClose: () => void;
}

export function SettingsModal({ open, settings, onSave, onClose }: SettingsModalProps) {
  const [provider, setProvider] = useState<AiProvider>(settings.aiProvider);
  const [ollamaUrl, setOllamaUrl] = useState(settings.ollamaUrl);
  const [ollamaModel, setOllamaModel] = useState(settings.ollamaModel);
  const [openaiBaseUrl, setOpenaiBaseUrl] = useState(settings.openaiBaseUrl);
  const [openaiModel, setOpenaiModel] = useState(settings.openaiModel);
  const [apiKey, setApiKey] = useState(settings.apiKey);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (open) {
      setProvider(settings.aiProvider);
      setOllamaUrl(settings.ollamaUrl);
      setOllamaModel(settings.ollamaModel);
      setOpenaiBaseUrl(settings.openaiBaseUrl);
      setOpenaiModel(settings.openaiModel);
      setApiKey(settings.apiKey);
      setSavedNotice(false);
    }
  }, [open, settings]);

  if (!open) return null;

  const storageInfo = localDb.getStorageInfo();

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
    setSavedNotice(true);
    setTimeout(() => onClose(), 450);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Local Portable Settings"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        data-testid="settings-modal"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl bg-[#12161F] border border-white/[0.08] p-6 shadow-2xl space-y-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-white">Local Settings</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Zero accounts · All preferences stay in your portable SQLite database
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Portable Storage Status */}
        <div className="rounded-lg bg-[#0B0E14] border border-white/[0.08] p-3.5 flex items-start gap-3">
          <Database className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="text-xs font-medium text-white">{storageInfo.label}</div>
            <div className="font-mono-num text-[11px] text-slate-400 truncate mt-0.5">
              {storageInfo.path}
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-2">
              AI Analyst Provider (Optional BYOK / Local Ollama)
            </label>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[#0B0E14] border border-white/[0.08]">
              {(
                [
                  { id: "local", label: "Offline RAG", icon: ShieldCheck },
                  { id: "ollama", label: "Ollama", icon: Server },
                  { id: "openai", label: "BYOK API", icon: KeyRound },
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
          </div>

          {provider === "local" && (
            <p className="text-xs text-slate-400 leading-relaxed">
              Runs 100% offline with zero API keys using Forecaster&apos;s citation-locked local
              filing index.
            </p>
          )}

          {provider === "ollama" && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Ollama Base URL</label>
                <input
                  type="text"
                  value={ollamaUrl}
                  onChange={(e) => setOllamaUrl(e.target.value)}
                  placeholder="http://localhost:11434"
                  className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Model Name</label>
                <input
                  type="text"
                  value={ollamaModel}
                  onChange={(e) => setOllamaModel(e.target.value)}
                  placeholder="llama3.2"
                  className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
                />
              </div>
            </div>
          )}

          {provider === "openai" && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">API Base URL</label>
                <input
                  type="text"
                  value={openaiBaseUrl}
                  onChange={(e) => setOpenaiBaseUrl(e.target.value)}
                  placeholder="https://api.openai.com/v1"
                  className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Model</label>
                <input
                  type="text"
                  value={openaiModel}
                  onChange={(e) => setOpenaiModel(e.target.value)}
                  placeholder="gpt-4o-mini"
                  className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  API Key (Stored Locally Only)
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
            <span className="text-xs text-[#10B981]">
              {savedNotice ? "Saved to local SQLite" : ""}
            </span>
            <button
              type="submit"
              data-testid="settings-save-btn"
              className="rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] px-4 py-2 text-xs font-medium text-white transition cursor-pointer"
            >
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
