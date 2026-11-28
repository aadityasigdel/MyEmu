import {
  Gamepad2, FileSearch, Wrench, Save, BookOpen, Cpu, Disc
} from 'lucide-react';
import { useAppStore } from '../store';
import { HARDWARE_PROFILES, PRESET_GAMES } from '../data';
import type { TabId } from '../types';

const TABS: { id: TabId; label: string; icon: typeof Gamepad2 }[] = [
  { id: 'emulator', label: 'Emulator', icon: Gamepad2 },
  { id: 'rom-loader', label: 'ROM Loader', icon: FileSearch },
  { id: 'patcher', label: 'Patcher', icon: Wrench },
  { id: 'save-manager', label: 'Saves', icon: Save },
  { id: 'reference', label: 'Reference', icon: BookOpen },
];

export function Sidebar() {
  const {
    activeTab, setActiveTab, activeHardware, setActiveHardware,
    activePresetId, selectPresetGame, saveSlots,
  } = useAppStore();

  const activePreset = PRESET_GAMES.find((g) => g.id === activePresetId) || PRESET_GAMES[0];
  const popularPresets = PRESET_GAMES.filter((g) => g.popular);

  return (
    <aside className="flex flex-col w-64 bg-slate-dark border-r border-slate-border h-full shrink-0">
      {/* Logo */}
      <div className="p-4 border-b border-slate-border">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-gba-indigo to-gba-violet flex items-center justify-center shadow-lg shadow-gba-indigo/20">
            <Cpu className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-white tracking-wide">PokéDeck</h1>
            <p className="text-[10px] text-slate-muted font-mono tracking-widest uppercase">Multi-Emu</p>
          </div>
        </div>
      </div>

      {/* Hardware Selector */}
      <div className="p-3 border-b border-slate-border">
        <p className="text-[10px] text-slate-muted font-mono uppercase tracking-wider mb-2 px-1">Hardware</p>
        <div className="grid grid-cols-3 gap-1.5">
          {HARDWARE_PROFILES.map((hw) => (
            <button
              key={hw.id}
              onClick={() => setActiveHardware(hw.id)}
              className={`px-2 py-1.5 rounded-lg text-[11px] font-mono font-semibold transition-all ${
                activeHardware === hw.id
                  ? 'text-white shadow-lg'
                  : 'text-slate-muted hover:text-white bg-slate-mid/50 hover:bg-slate-mid'
              }`}
              style={
                activeHardware === hw.id
                  ? { backgroundColor: hw.color + '28', color: hw.color, borderBottom: `2px solid ${hw.color}` }
                  : {}
              }
            >
              {hw.name}
            </button>
          ))}
        </div>
      </div>

      {/* Nav Tabs */}
      <nav className="p-2 space-y-0.5">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm transition-all ${
              activeTab === id
                ? 'bg-slate-mid text-white font-medium shadow-sm'
                : 'text-slate-muted hover:text-white hover:bg-slate-mid/50'
            }`}
          >
            <span className="flex items-center gap-3">
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </span>
            {id === 'save-manager' && saveSlots.length > 0 && (
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-emerald-accent/20 text-emerald-accent">
                {saveSlots.length}
              </span>
            )}
          </button>
        ))}
      </nav>

      {/* Quick Launch Popular Games */}
      <div className="flex-1 px-3 py-2 border-t border-slate-border overflow-y-auto">
        <p className="text-[10px] text-slate-muted font-mono uppercase tracking-wider mb-2 px-1 flex items-center gap-1.5">
          <Disc className="w-3 h-3" />
          Quick Launch
        </p>
        <div className="space-y-1">
          {popularPresets.map((g) => {
            const isSelected = g.id === activePresetId;
            return (
              <button
                key={g.id}
                onClick={() => {
                  selectPresetGame(g.id);
                  setActiveTab('emulator');
                }}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition-all ${
                  isSelected
                    ? 'bg-slate-mid text-white border border-slate-border'
                    : 'text-slate-muted hover:text-white hover:bg-slate-mid/40'
                }`}
              >
                <span className="text-xs font-medium truncate">{g.shortTitle}</span>
                <span
                  className="text-[9px] font-mono px-1.5 py-0.5 rounded uppercase shrink-0"
                  style={{ backgroundColor: g.accentColor + '22', color: g.accentColor }}
                >
                  {g.hardware}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Status bar */}
      <div className="p-3 border-t border-slate-border bg-obsidian/40">
        <div className="flex items-center gap-2 text-[10px] font-mono text-slate-muted">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-accent animate-pulse-soft shrink-0" />
          <span className="truncate">
            {activePreset.shortTitle} · {HARDWARE_PROFILES.find((h) => h.id === activeHardware)?.name}
          </span>
        </div>
      </div>
    </aside>
  );
}
