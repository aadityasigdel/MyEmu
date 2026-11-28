import {
  Gamepad2, FileSearch, Wrench, Save, BookOpen, Cpu, Disc, X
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

interface SidebarProps {
  mobileOpen?: boolean;
  onClose?: () => void;
}

export function Sidebar({ mobileOpen = false, onClose }: SidebarProps) {
  const {
    activeTab, setActiveTab, activeHardware, setActiveHardware,
    activePresetId, selectPresetGame, saveSlots, loadedRom,
  } = useAppStore();

  const activePreset = PRESET_GAMES.find((g) => g.id === activePresetId) || PRESET_GAMES[0];
  const popularPresets = PRESET_GAMES.filter((g) => g.popular);
  const hwInfo = HARDWARE_PROFILES.find((h) => h.id === activeHardware);

  const handleNav = (id: TabId) => {
    setActiveTab(id);
    onClose?.();
  };

  const sidebarContent = (
    <aside className="flex flex-col w-64 bg-slate-dark border-r border-slate-border h-full shrink-0">
      {/* Brand Header */}
      <div className="px-4 h-16 border-b border-slate-border flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gba-indigo flex items-center justify-center">
            <Cpu className="w-4 h-4 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-white leading-tight">PokéDeck</h1>
            <p className="text-[11px] text-slate-muted leading-tight">Multi-Emu Suite</p>
          </div>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            aria-label="Close navigation"
            className="lg:hidden p-1.5 rounded-lg text-slate-muted hover:text-white hover:bg-slate-mid"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Hardware Profile Selector */}
      <div className="p-3.5 border-b border-slate-border">
        <p className="text-[11px] font-medium text-slate-muted mb-2 px-0.5">Hardware Profile</p>
        <div className="grid grid-cols-3 gap-1.5">
          {HARDWARE_PROFILES.map((hw) => {
            const active = activeHardware === hw.id;
            return (
              <button
                key={hw.id}
                onClick={() => setActiveHardware(hw.id)}
                className={`px-2 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors ${
                  active
                    ? 'text-white'
                    : 'text-slate-muted hover:text-white bg-slate-mid/40 hover:bg-slate-mid'
                }`}
                style={
                  active
                    ? { backgroundColor: hw.color + '26', color: hw.color, outline: `1px solid ${hw.color}55` }
                    : undefined
                }
              >
                {hw.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Primary Navigation */}
      <nav className="p-2.5 space-y-1">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => handleNav(id)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors ${
                active
                  ? 'bg-slate-mid text-white font-medium'
                  : 'text-slate-muted hover:text-white hover:bg-slate-mid/50'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </span>
              {id === 'save-manager' && saveSlots.length > 0 && (
                <span className="text-[11px] font-mono px-1.5 py-0.5 rounded-md bg-emerald-accent/15 text-emerald-accent">
                  {saveSlots.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Quick Launch Presets */}
      <div className="flex-1 px-3 py-3 border-t border-slate-border overflow-y-auto">
        <p className="text-[11px] font-medium text-slate-muted mb-2 px-1 flex items-center gap-1.5">
          <Disc className="w-3.5 h-3.5" />
          Quick Launch
        </p>
        <div className="space-y-1">
          {popularPresets.map((g) => {
            const isSelected = !loadedRom && g.id === activePresetId;
            return (
              <button
                key={g.id}
                onClick={() => {
                  selectPresetGame(g.id);
                  handleNav('emulator');
                }}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition-colors ${
                  isSelected
                    ? 'bg-slate-mid text-white'
                    : 'text-slate-muted hover:text-white hover:bg-slate-mid/40'
                }`}
              >
                <span className="text-xs font-medium truncate">{g.shortTitle}</span>
                <span
                  className="text-[10px] font-mono px-1.5 py-0.5 rounded uppercase shrink-0"
                  style={{ backgroundColor: g.accentColor + '22', color: g.accentColor }}
                >
                  {g.hardware}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer Status */}
      <div className="px-3.5 py-3 border-t border-slate-border bg-obsidian/40">
        <div className="flex items-center gap-2 text-xs text-slate-muted">
          <div className="w-2 h-2 rounded-full bg-emerald-accent animate-pulse-soft shrink-0" />
          <span className="truncate font-medium text-slate-200">
            {loadedRom ? (loadedRom.header?.title || loadedRom.file.name) : activePreset.shortTitle}
          </span>
          <span className="ml-auto font-mono text-[10px] text-slate-muted shrink-0">
            {hwInfo?.name}
          </span>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop rail */}
      <div className="hidden lg:block h-full shrink-0">{sidebarContent}</div>

      {/* Mobile slide-over */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            onClick={onClose}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
