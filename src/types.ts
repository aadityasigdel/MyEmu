// ─── Hardware & ROM Types ───

export type HardwareProfile = 'gb' | 'gbc' | 'gba' | 'nds' | '3ds' | 'switch';

export interface HardwareInfo {
  id: HardwareProfile;
  name: string;
  fullName: string;
  extensions: string[];
  color: string;
  glowClass: string;
  generations: string;
  screenWidth: number;
  screenHeight: number;
  dualScreen?: boolean;
}

export interface RomHeader {
  title: string;
  gameCode: string;
  fileSize: number;
  format: string;
  hardware: HardwareProfile;
  encrypted?: boolean;
  isArchive?: boolean;
  isPatch?: boolean;
  isCia?: boolean;
  ciaType?: 'update' | 'dlc' | 'title';
  cgbFlag?: number;
  raw: Record<string, string | number>;
}

export interface LoadedRom {
  file: File;
  buffer: ArrayBuffer;
  header: RomHeader | null;
  patchedBuffer?: ArrayBuffer;
}

// ─── Save & State Types ───

export interface SaveSlot {
  id: string;
  romTitle: string;
  timestamp: number;
  data: ArrayBuffer;
  type: 'battery' | 'state';
  format: '.sav' | '.srm' | '.json';
}

// ─── Emulator State ───

export interface EmulatorState {
  speed: 1 | 2;
  muted: boolean;
  lcdGrid: boolean;
  scanlines: boolean;
  bezelMode: boolean;
  isPlaying: boolean;
}

// ─── Reference Data ───

export interface PokemonGame {
  title: string;
  generation: number;
  hardware: HardwareProfile;
  format: string;
  region: string;
  year: number;
  notes?: string;
}

export interface FormatInfo {
  extension: string;
  category: 'rom' | 'save' | 'patch' | 'archive';
  hardware: HardwareProfile[];
  description: string;
  notes: string;
}

// ─── Tab Navigation ───

export type TabId = 'emulator' | 'rom-loader' | 'patcher' | 'save-manager' | 'reference';
