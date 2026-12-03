"use client";

import React, { useEffect, useState } from "react";
import { Bookmark, Check, Plus, Trash2 } from "lucide-react";
import { localDb, type PresetToolId, type SavedPresetEntry } from "@/lib/db";

interface PresetToolbarProps<T extends Record<string, unknown>> {
  tool: PresetToolId;
  currentConfig: T;
  onApplyConfig: (config: T) => void;
}

export function PresetToolbar<T extends Record<string, unknown>>({
  tool,
  currentConfig,
  onApplyConfig,
}: PresetToolbarProps<T>) {
  const [presets, setPresets] = useState<SavedPresetEntry[]>([]);
  const [savingOpen, setSavingOpen] = useState(false);
  const [presetName, setPresetName] = useState("");
  const [savedFeedback, setSavedFeedback] = useState(false);

  useEffect(() => {
    let cancelled = false;
    localDb.getPresets(tool).then((list) => {
      if (!cancelled) setPresets(list);
    });
    return () => {
      cancelled = true;
    };
  }, [tool]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = presetName.trim();
    if (!name) return;
    const next = await localDb.savePreset(tool, name, currentConfig);
    setPresets(next);
    setPresetName("");
    setSavingOpen(false);
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 1800);
  };

  const handleDelete = async (id: string) => {
    const next = await localDb.deletePreset(id, tool);
    setPresets(next);
  };

  const handleLoad = (entry: SavedPresetEntry) => {
    try {
      const parsed = JSON.parse(entry.configJson) as T;
      onApplyConfig(parsed);
    } catch {
      // ignore malformed preset
    }
  };

  return (
    <div
      data-testid={`preset-toolbar-${tool}`}
      className="flex flex-wrap items-center gap-2 text-xs"
    >
      <span className="inline-flex items-center gap-1 text-slate-500">
        <Bookmark className="w-3.5 h-3.5" />
        Presets:
      </span>

      {presets.map((p) => (
        <div
          key={p.id}
          className="inline-flex items-center rounded-full bg-[#12161F] border border-white/[0.08] overflow-hidden"
        >
          <button
            type="button"
            onClick={() => handleLoad(p)}
            data-testid={`preset-load-${p.id}`}
            className="px-2.5 py-1 text-slate-300 hover:text-white hover:bg-white/[0.05] cursor-pointer transition"
          >
            {p.name}
          </button>
          <button
            type="button"
            onClick={() => handleDelete(p.id)}
            aria-label={`Delete preset ${p.name}`}
            className="px-1.5 py-1 text-slate-500 hover:text-[#F43F5E] border-l border-white/[0.06] cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      ))}

      {savingOpen ? (
        <form onSubmit={handleSave} className="inline-flex items-center gap-1.5">
          <input
            type="text"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="Preset name..."
            autoFocus
            data-testid={`preset-name-input-${tool}`}
            className="w-36 rounded-lg bg-[#0B0E14] border border-[#3B82F6]/60 px-2.5 py-1 text-xs text-white focus:outline-none"
          />
          <button
            type="submit"
            data-testid={`preset-save-confirm-${tool}`}
            className="rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] px-2.5 py-1 text-xs font-medium text-white cursor-pointer"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => setSavingOpen(false)}
            className="text-slate-500 hover:text-slate-300 px-1 cursor-pointer"
          >
            Cancel
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setSavingOpen(true)}
          data-testid={`preset-save-btn-${tool}`}
          className="inline-flex items-center gap-1 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] px-2.5 py-1 text-slate-300 hover:text-white cursor-pointer transition"
        >
          {savedFeedback ? (
            <>
              <Check className="w-3 h-3 text-[#10B981]" />
              Saved
            </>
          ) : (
            <>
              <Plus className="w-3 h-3" />
              Save Preset
            </>
          )}
        </button>
      )}
    </div>
  );
}
