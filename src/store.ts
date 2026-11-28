import { create } from 'zustand';
import type {
  HardwareProfile, LoadedRom, SaveSlot, EmulatorState, TabId,
  WasmSaveState, CheatCode, RomHeader,
} from './types';
import {
  listLibraryRoms, saveRomToLibrary, getLibraryRomFile,
  deleteLibraryRom, getRomSram, type LibraryRomMeta,
} from './utils/rom-library';
import { parseRomHeader } from './utils/rom-parser';

interface AppStore {
  // Navigation
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;

  // Hardware
  activeHardware: HardwareProfile;
  setActiveHardware: (hw: HardwareProfile) => void;

  // Persistent Library (IndexedDB)
  libraryRoms: LibraryRomMeta[];
  libraryLoaded: boolean;
  refreshLibrary: () => Promise<void>;
  importRomToLibrary: (file: File, buffer: ArrayBuffer, header: RomHeader | null) => Promise<LibraryRomMeta>;
  bootFromLibrary: (id: string) => Promise<void>;
  removeFromLibrary: (id: string) => Promise<void>;

  // Active ROM & SRAM
  loadedRom: LoadedRom | null;
  setLoadedRom: (rom: LoadedRom | null) => void;
  pendingSram: File | null;
  setPendingSram: (f: File | null) => void;

  // Emulator state
  emulator: EmulatorState;
  setSpeed: (speed: 1 | 2 | 4 | 8) => void;
  cycleSpeed: () => void;
  toggleMute: () => void;
  toggleLcdGrid: () => void;
  toggleScanlines: () => void;
  toggleBezel: () => void;
  toggleTouchScreen: () => void;
  toggleTvMode: () => void;
  setPlaying: (playing: boolean) => void;
  setNdsCore: (core: 'melonds' | 'desmume2015') => void;

  // Cheats
  cheats: CheatCode[];
  addCheat: (code: string, description: string) => void;
  toggleCheat: (id: string) => void;
  removeCheat: (id: string) => void;

  // WASM Save States (Slots 1-4)
  wasmStates: Record<number, WasmSaveState>;
  setWasmState: (slotIndex: number, state: WasmSaveState) => void;

  // Save slots (Save Manager)
  saveSlots: SaveSlot[];
  addSaveSlot: (slot: SaveSlot) => void;
  removeSaveSlot: (id: string) => void;

  // Patcher
  patchFile: File | null;
  setPatchFile: (f: File | null) => void;
  baseRomFile: File | null;
  setBaseRomFile: (f: File | null) => void;
}

export const useAppStore = create<AppStore>((set, get) => ({
  activeTab: 'emulator',
  setActiveTab: (tab) => set({ activeTab: tab }),

  activeHardware: 'gba',
  setActiveHardware: (hw) => set({ activeHardware: hw }),

  libraryRoms: [],
  libraryLoaded: false,
  refreshLibrary: async () => {
    try {
      const roms = await listLibraryRoms();
      set({ libraryRoms: roms, libraryLoaded: true });
    } catch {
      set({ libraryLoaded: true });
    }
  },
  importRomToLibrary: async (file, buffer, header) => {
    const meta = await saveRomToLibrary(file, buffer, header);
    await get().refreshLibrary();
    return meta;
  },
  bootFromLibrary: async (id) => {
    const res = await getLibraryRomFile(id);
    if (!res) return;
    const header = parseRomHeader(res.record.buffer, res.record.fileName);
    const savedSram = await getRomSram(id);
    set({
      activeHardware: res.record.hardware,
      pendingSram: savedSram,
      loadedRom: {
        id,
        file: res.file,
        buffer: res.record.buffer,
        header,
      },
      activeTab: 'emulator',
    });
    await get().refreshLibrary();
  },
  removeFromLibrary: async (id) => {
    await deleteLibraryRom(id);
    if (get().loadedRom?.id === id) {
      set({ loadedRom: null });
    }
    await get().refreshLibrary();
  },

  loadedRom: null,
  setLoadedRom: (rom) => set({ loadedRom: rom }),
  pendingSram: null,
  setPendingSram: (f) => set({ pendingSram: f }),

  emulator: {
    speed: 1,
    muted: false,
    lcdGrid: false,
    scanlines: false,
    bezelMode: true,
    isPlaying: true,
    touchScreenVisible: true,
    tvMode: false,
    selectedNdsCore: 'melonds',
  },
  setSpeed: (speed) => set((s) => ({
    emulator: { ...s.emulator, speed },
  })),
  cycleSpeed: () => set((s) => {
    const order: (1 | 2 | 4 | 8)[] = [1, 2, 4, 8];
    const next = order[(order.indexOf(s.emulator.speed) + 1) % order.length];
    return { emulator: { ...s.emulator, speed: next } };
  }),
  toggleMute: () => set((s) => ({
    emulator: { ...s.emulator, muted: !s.emulator.muted },
  })),
  toggleLcdGrid: () => set((s) => ({
    emulator: { ...s.emulator, lcdGrid: !s.emulator.lcdGrid },
  })),
  toggleScanlines: () => set((s) => ({
    emulator: { ...s.emulator, scanlines: !s.emulator.scanlines },
  })),
  toggleBezel: () => set((s) => ({
    emulator: { ...s.emulator, bezelMode: !s.emulator.bezelMode },
  })),
  toggleTouchScreen: () => set((s) => ({
    emulator: { ...s.emulator, touchScreenVisible: !s.emulator.touchScreenVisible },
  })),
  toggleTvMode: () => set((s) => ({
    emulator: { ...s.emulator, tvMode: !s.emulator.tvMode },
  })),
  setPlaying: (playing) => set((s) => ({
    emulator: { ...s.emulator, isPlaying: playing },
  })),
  setNdsCore: (core) => set((s) => ({
    emulator: { ...s.emulator, selectedNdsCore: core },
  })),

  cheats: [],
  addCheat: (code, description) => set((s) => ({
    cheats: [
      ...s.cheats,
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, code: code.trim(), description: description.trim() || 'Custom Cheat', enabled: true },
    ],
  })),
  toggleCheat: (id) => set((s) => ({
    cheats: s.cheats.map((c) => (c.id === id ? { ...c, enabled: !c.enabled } : c)),
  })),
  removeCheat: (id) => set((s) => ({
    cheats: s.cheats.filter((c) => c.id !== id),
  })),

  wasmStates: {},
  setWasmState: (slotIndex, state) => set((s) => ({
    wasmStates: { ...s.wasmStates, [slotIndex]: state },
  })),

  saveSlots: [],
  addSaveSlot: (slot) => set((s) => ({
    saveSlots: [slot, ...s.saveSlots],
  })),
  removeSaveSlot: (id) => set((s) => ({
    saveSlots: s.saveSlots.filter((sl) => sl.id !== id),
  })),

  patchFile: null,
  setPatchFile: (f) => set({ patchFile: f }),
  baseRomFile: null,
  setBaseRomFile: (f) => set({ baseRomFile: f }),
}));
