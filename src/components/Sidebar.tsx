import {
  Gamepad2, FileSearch, Wrench, Save, BookOpen, Cpu, Disc, X
} from 'lucide-react';
import { useAppStore } from '../store';
import { HARDWARE_PROFILES } from '../data';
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
    libraryRoms, bootFromLibrary, saveSlots, loadedRom,
  } = useAppStore();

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

      {/* Persistent Quick Play Library */}
      <div className="flex-1 px-3 py-3 border-t border-slate-border overflow-y-auto">
        <p className="text-[11px] font-medium text-slate-muted mb-2 px-1 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Disc className="w-3.5 h-3.5" />
            Quick Play
          </span>
          <span className="font-mono text-[10px]">{libraryRoms.length}</span>
        </p>
        {libraryRoms.length === 0 ? (
          <p className="text-[11px] text-slate-muted/70 px-1 leading-relaxed">
            Import your .gba, .gb, .gbc, or .nds ROMs in the Emulator to pin them here.
          </p>
        ) : (
          <div className="space-y-1">
            {libraryRoms.map((rom) => {
              const isPlaying = loadedRom?.id === rom.id;
              const hw = HARDWARE_PROFILES.find((h) => h.id === rom.hardware);
              return (
                <button
                  key={rom.id}
                  onClick={() => {
                    bootFromLibrary(rom.id);
                    onClose?.();
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition-colors ${
                    isPlaying
                      ? 'bg-slate-mid text-white'
                      : 'text-slate-muted hover:text-white hover:bg-slate-mid/40'
                  }`}
                >
                  <span className="text-xs font-medium truncate pr-2">{rom.title}</span>
                  <span
                    className="text-[10px] font-mono px-1.5 py-0.5 rounded uppercase shrink-0"
                    style={{ backgroundColor: (hw?.color || '#6366f1') + '22', color: hw?.color || '#6366f1' }}
                  >
                    {rom.hardware}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer Status */}
      <div className="px-3.5 py-3 border-t border-slate-border bg-obsidian/40">
        <div className="flex items-center gap-2 text-xs text-slate-muted">
          <div className={`w-2 h-2 rounded-full shrink-0 ${loadedRom ? 'bg-emerald-accent animate-pulse-soft' : 'bg-slate-border'}`} />
          <span className="truncate font-medium text-slate-200">
            {loadedRom ? (loadedRom.header?.title || loadedRom.file.name) : 'Ready for ROM'}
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
      <div className="hidden lg:block h-full shrink-0">{sidebarContent}</div>
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/65 backdrop-blur-xs" onClick={onClose} />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
