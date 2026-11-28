import { useState, useEffect } from 'react';
import { Menu, Cpu } from 'lucide-react';
import { useAppStore } from './store';
import { HARDWARE_PROFILES } from './data';
import { Sidebar } from './components/Sidebar';
import { EmulatorView } from './components/EmulatorView';
import { RomLoaderView } from './components/RomLoaderView';
import { PatcherView } from './components/PatcherView';
import { SaveManagerView } from './components/SaveManagerView';
import { ReferenceView } from './components/ReferenceView';
import { importDefaultRoms } from './utils/default-roms';

export default function App() {
  const { activeTab, activeHardware, loadedRom, emulator, refreshLibrary } = useAppStore();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await refreshLibrary();
      // Import default ROMs (public/roms/manifest.json) and auto-boot the first "autoplay" one.
      const { autoplayId, imported } = await importDefaultRoms();
      if (cancelled) return;
      if (imported > 0) await refreshLibrary();
      if (autoplayId && !useAppStore.getState().loadedRom) {
        await useAppStore.getState().bootFromLibrary(autoplayId);
      }
    })();
    return () => { cancelled = true; };
  }, [refreshLibrary]);

  const hw = HARDWARE_PROFILES.find((h) => h.id === activeHardware)!;
  const currentTitle = loadedRom?.header?.title || loadedRom?.file.name || 'No ROM Loaded';

  return (
    <div className={`flex flex-col lg:flex-row h-dvh w-screen overflow-hidden bg-obsidian text-slate-100 ${emulator.tvMode ? 'tv-mode p-2 sm:p-4' : ''}`}>
      {/* Mobile / Tablet Top Header */}
      <header className="lg:hidden flex items-center justify-between px-4 h-14 bg-slate-dark border-b border-slate-border shrink-0 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open navigation"
            className="p-2 -ml-2 rounded-lg text-slate-muted hover:text-white hover:bg-slate-mid transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-gba-indigo flex items-center justify-center shrink-0">
              <Cpu className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-sm text-white truncate">PokéDeck</span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-slate-muted truncate max-w-[120px]">{currentTitle}</span>
          <span
            className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md"
            style={{ backgroundColor: hw.color + '22', color: hw.color }}
          >
            {hw.name}
          </span>
        </div>
      </header>

      {/* Sidebar (Desktop fixed rail + Mobile slide-over) */}
      <Sidebar mobileOpen={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 overflow-y-auto">
        {activeTab === 'emulator' && <EmulatorView />}
        {activeTab === 'rom-loader' && <RomLoaderView />}
        {activeTab === 'patcher' && <PatcherView />}
        {activeTab === 'save-manager' && <SaveManagerView />}
        {activeTab === 'reference' && <ReferenceView />}
      </main>
    </div>
  );
}
