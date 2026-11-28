import {
  Gamepad2, FileSearch, Wrench, Save, BookOpen, Cpu
} from 'lucide-react';
import { useAppStore } from '../store';
import { HARDWARE_PROFILES } from '../data';
import type { TabId, HardwareProfile } from '../types';

const TABS: { id: TabId; label: string; icon: typeof Gamepad2 }[] = [
  { id: 'emulator', label: 'Emulator', icon: Gamepad2 },
  { id: 'rom-loader', label: 'ROM Loader', icon: FileSearch },
  { id: 'patcher', label: 'Patcher', icon: Wrench },
  { id: 'save-manager', label: 'Saves', icon: Save },
  { id: 'reference', label: 'Reference', icon: BookOpen },
];

export function Sidebar() {
  const { activeTab, setActiveTab, activeHardware, setActiveHardware } = useAppStore();

  return (
    <aside className="flex flex-col w-64 bg-slate-dark border-r border-slate-border h-full shrink-0">
      {/* Logo */}
      <div className="p-4 border-b border-slate-border">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-gba-indigo to-gba-violet flex items-center justify-center">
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
              className={`px-2 py-1.5 rounded text-[11px] font-mono font-semibold transition-all ${
                activeHardware === hw.id
                  ? 'text-white shadow-lg'
                  : 'text-slate-muted hover:text-white bg-slate-mid/50 hover:bg-slate-mid'
              }`}
              style={activeHardware === hw.id ? { backgroundColor: hw.color + '33', color: hw.color, borderBottom: `2px solid ${hw.color}` } : {}}
            >
              {hw.name}
            </button>
          ))}
        </div>
      </div>

      {/* Nav Tabs */}
      <nav className="flex-1 p-2 space-y-0.5 overflow-y-auto">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${
              activeTab === id
                ? 'bg-slate-mid text-white font-medium'
                : 'text-slate-muted hover:text-white hover:bg-slate-mid/50'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {label}
          </button>
        ))}
      </nav>

      {/* Status bar */}
      <div className="p-3 border-t border-slate-border">
        <div className="flex items-center gap-2 text-[10px] font-mono text-slate-muted">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-accent animate-pulse-soft" />
          <span>
            {HARDWARE_PROFILES.find((h) => h.id === activeHardware)?.fullName} · {
              HARDWARE_PROFILES.find((h) => h.id === activeHardware)?.generations
            }
          </span>
        </div>
      </div>
    </aside>
  );
}
