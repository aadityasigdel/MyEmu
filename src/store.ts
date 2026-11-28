import { create } from 'zustand';
import type { HardwareProfile, LoadedRom, SaveSlot, EmulatorState, TabId } from './types';

interface AppStore {
  // Navigation
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;

  // Hardware
  activeHardware: HardwareProfile;
  setActiveHardware: (hw: HardwareProfile) => void;

  // ROM
  loadedRom: LoadedRom | null;
  setLoadedRom: (rom: LoadedRom | null) => void;

  // Emulator state
  emulator: EmulatorState;
  toggleSpeed: () => void;
  toggleMute: () => void;
  toggleLcdGrid: () => void;
  toggleScanlines: () => void;
  toggleBezel: () => void;
  setPlaying: (playing: boolean) => void;

  // Save slots
  saveSlots: SaveSlot[];
  addSaveSlot: (slot: SaveSlot) => void;
  removeSaveSlot: (id: string) => void;

  // Patcher
  patchFile: File | null;
  setPatchFile: (f: File | null) => void;
  baseRomFile: File | null;
  setBaseRomFile: (f: File | null) => void;
}

export const useAppStore = create<AppStore>((set) => ({
  activeTab: 'emulator',
  setActiveTab: (tab) => set({ activeTab: tab }),

  activeHardware: 'gba',
  setActiveHardware: (hw) => set({ activeHardware: hw }),

  loadedRom: null,
  setLoadedRom: (rom) => set({ loadedRom: rom }),

  emulator: {
    speed: 1,
    muted: false,
    lcdGrid: false,
    scanlines: false,
    bezelMode: true,
    isPlaying: false,
  },
  toggleSpeed: () => set((s) => ({
    emulator: { ...s.emulator, speed: s.emulator.speed === 1 ? 2 : 1 },
  })),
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
  setPlaying: (playing) => set((s) => ({
    emulator: { ...s.emulator, isPlaying: playing },
  })),

  saveSlots: [],
  addSaveSlot: (slot) => set((s) => ({
    saveSlots: [...s.saveSlots, slot],
  })),
  removeSaveSlot: (id) => set((s) => ({
    saveSlots: s.saveSlots.filter((sl) => sl.id !== id),
  })),

  patchFile: null,
  setPatchFile: (f) => set({ patchFile: f }),
  baseRomFile: null,
  setBaseRomFile: (f) => set({ baseRomFile: f }),
}));
