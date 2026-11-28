import { useState, useCallback } from 'react';
import { Save, Upload, Download, Trash2, Clock, HardDrive, FileText } from 'lucide-react';
import { useAppStore } from '../store';
import { HARDWARE_PROFILES } from '../data';
import { formatFileSize } from '../utils/rom-parser';
import { downloadBuffer } from '../utils/ips-patcher';
import type { SaveSlot } from '../types';

export function SaveManagerView() {
  const { activeHardware, saveSlots, addSaveSlot, removeSaveSlot, loadedRom } = useAppStore();
  const hw = HARDWARE_PROFILES.find((h) => h.id === activeHardware)!;
  const [importMsg, setImportMsg] = useState<string | null>(null);

  const handleImport = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const buffer = await file.arrayBuffer();
    const ext = file.name.split('.').pop()?.toLowerCase() as '.sav' | '.srm' | '.json';
    const isJson = ext === '.json';

    const slot: SaveSlot = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      romTitle: loadedRom?.header?.title || file.name.replace(/\.[^.]+$/, ''),
      timestamp: Date.now(),
      data: buffer,
      type: isJson ? 'state' : 'battery',
      format: ext === '.srm' ? '.srm' : ext === '.json' ? '.json' : '.sav',
    };

    addSaveSlot(slot);
    setImportMsg(`Imported: ${file.name} (${formatFileSize(buffer.byteLength)})`);
    setTimeout(() => setImportMsg(null), 3000);
  }, [addSaveSlot, loadedRom]);

  const handleExport = useCallback((slot: SaveSlot) => {
    const ext = slot.format;
    const name = `${slot.romTitle.replace(/[^a-zA-Z0-9]/g, '_')}${ext}`;
    downloadBuffer(slot.data, name);
  }, []);

  const handleQuickSave = useCallback(() => {
    // Create a mock save state from current demo session
    const stateData = {
      timestamp: Date.now(),
      romTitle: loadedRom?.header?.title || 'PokéDeck Demo',
      gameState: 'demo_save',
      version: 1,
    };
    const buffer = new TextEncoder().encode(JSON.stringify(stateData, null, 2)).buffer;

    const slot: SaveSlot = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      romTitle: loadedRom?.header?.title || 'PokéDeck Demo',
      timestamp: Date.now(),
      data: buffer,
      type: 'state',
      format: '.json',
    };

    addSaveSlot(slot);
  }, [addSaveSlot, loadedRom]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-1 tracking-tight">
        <Save className="w-5 h-5" style={{ color: hw.color }} />
        Save & State Manager
      </h2>
      <p className="text-xs text-slate-muted mb-6">
        Import/export battery saves (.sav/.srm) and save states. Manage your save slots.
      </p>

      {/* Action bar */}
      <div className="flex items-center gap-3 mb-6 flex-wrap">
        <button
          onClick={() => document.getElementById('save-import')?.click()}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-mid border border-slate-border text-sm text-white hover:bg-slate-border transition-colors"
        >
          <Upload className="w-4 h-4" />
          Import Save File
        </button>
        <input
          id="save-import"
          type="file"
          accept=".sav,.srm,.json"
          onChange={handleImport}
          className="hidden"
        />

        <button
          onClick={handleQuickSave}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-gba-indigo to-gba-violet text-white text-sm font-medium hover:shadow-lg hover:shadow-gba-indigo/20 transition-all"
        >
          <Save className="w-4 h-4" />
          Quick Save State
        </button>

        {importMsg && (
          <span className="text-xs text-emerald-400 font-mono animate-slide-in">{importMsg}</span>
        )}
      </div>

      {/* Format info */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        <FormatCard
          icon={HardDrive}
          title=".sav / .srm"
          desc="Battery saves — SRAM/Flash data from the cartridge. Varies 8KB–128KB by game."
          color="emerald"
        />
        <FormatCard
          icon={FileText}
          title="Save States"
          desc="Full emulator state snapshots. Tied to a specific emulator and ROM version."
          color="blue"
        />
        <FormatCard
          icon={Clock}
          title="Quick States"
          desc="JSON-serialized session snapshots from PokéDeck. Portable and inspectable."
          color="violet"
        />
      </div>

      {/* Save slots */}
      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-white mb-3">
          Save Slots ({saveSlots.length})
        </h3>

        {saveSlots.length === 0 ? (
          <div className="p-8 rounded-xl bg-slate-dark border border-slate-border text-center">
            <Save className="w-8 h-8 mx-auto mb-2 text-slate-muted/40" />
            <p className="text-sm text-slate-muted">No saves yet</p>
            <p className="text-xs text-slate-muted/60 mt-1">Import a .sav/.srm file or create a quick save state</p>
          </div>
        ) : (
          saveSlots.map((slot) => (
            <div key={slot.id} className="flex items-center gap-4 p-3 rounded-lg bg-slate-dark border border-slate-border hover:border-slate-muted transition-colors">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                slot.type === 'battery' ? 'bg-emerald-900/30' : 'bg-blue-900/30'
              }`}>
                {slot.type === 'battery' ? (
                  <HardDrive className="w-5 h-5 text-emerald-400" />
                ) : (
                  <FileText className="w-5 h-5 text-blue-400" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">{slot.romTitle}</p>
                <div className="flex items-center gap-3 text-[10px] font-mono text-slate-muted mt-0.5">
                  <span>{slot.format}</span>
                  <span>·</span>
                  <span>{formatFileSize(slot.data.byteLength)}</span>
                  <span>·</span>
                  <span>{new Date(slot.timestamp).toLocaleString()}</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button onClick={() => handleExport(slot)}
                  className="p-2 rounded-lg text-slate-muted hover:text-white hover:bg-slate-mid transition-colors" title="Export">
                  <Download className="w-4 h-4" />
                </button>
                <button onClick={() => removeSaveSlot(slot.id)}
                  className="p-2 rounded-lg text-slate-muted hover:text-red-400 hover:bg-red-900/20 transition-colors" title="Delete">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function FormatCard({ icon: Icon, title, desc, color }: { icon: typeof Save; title: string; desc: string; color: string }) {
  const bg: Record<string, string> = {
    emerald: 'bg-emerald-900/15 border-emerald-800/30',
    blue: 'bg-blue-900/15 border-blue-800/30',
    violet: 'bg-violet-900/15 border-violet-800/30',
  };
  const iconColor: Record<string, string> = {
    emerald: 'text-emerald-400',
    blue: 'text-blue-400',
    violet: 'text-violet-400',
  };

  return (
    <div className={`p-3 rounded-lg border ${bg[color]}`}>
      <Icon className={`w-4 h-4 ${iconColor[color]} mb-1.5`} />
      <p className="text-xs font-semibold text-white">{title}</p>
      <p className="text-[10px] text-slate-muted mt-1 leading-relaxed">{desc}</p>
    </div>
  );
}
