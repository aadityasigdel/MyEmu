// ─── Hardware & ROM Types ───

export type HardwareProfile = 'gb' | 'gbc' | 'gba' | 'nds' | '3ds' | 'switch';

export type EmulatorCoreId = 'mgba' | 'gambatte' | 'melonds' | 'desmume2015';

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
  defaultCore?: EmulatorCoreId;
}

export interface PresetGame {
  id: string;
  title: string;
  shortTitle: string;
  generation: number;
  hardware: HardwareProfile;
  gameCode: string;
  format: string;
  region: string;
  year: number;
  accentColor: string;
  starterName: string;
  starterColor: string;
  wildPool: { name: string; color: string; hp: number }[];
  biome: 'kanto' | 'hoenn' | 'sinnoh' | 'snow' | 'johto' | 'dmg' | 'kalos' | 'paldea';
  locationName: string;
  tagline: string;
  popular?: boolean;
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
  id?: string;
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

export interface WasmSaveState {
  slotIndex: number;
  romTitle: string;
  timestamp: number;
  stateBlob: Blob;
  thumbnailUrl?: string;
}

export interface CheatCode {
  id: string;
  code: string;
  description: string;
  enabled: boolean;
}

// ─── Emulator State ───

export interface EmulatorState {
  speed: 1 | 2 | 4 | 8;
  muted: boolean;
  lcdGrid: boolean;
  scanlines: boolean;
  bezelMode: boolean;
  isPlaying: boolean;
  touchScreenVisible: boolean;
  tvMode: boolean;
  selectedNdsCore: 'melonds' | 'desmume2015';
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

// ─── Keybinds ───

/** Emulator button actions that can be remapped */
export type KeyAction =
  | 'up' | 'down' | 'left' | 'right'
  | 'a' | 'b' | 'l' | 'r'
  | 'start' | 'select'
  | 'fastForward' | 'saveState' | 'loadState'
  | 'screenshot' | 'pauseResume' | 'mute' | 'reset';

export type KeyBindings = Record<KeyAction, string>;

export const DEFAULT_KEYBINDINGS: KeyBindings = {
  up: 'ArrowUp',
  down: 'ArrowDown',
  left: 'ArrowLeft',
  right: 'ArrowRight',
  a: 'z',
  b: 'x',
  l: 'a',
  r: 's',
  start: 'Enter',
  select: 'Shift',
  fastForward: ' ',
  saveState: 'F5',
  loadState: 'F8',
  screenshot: 'F12',
  pauseResume: 'p',
  mute: 'm',
  reset: 'F9',
};

export const KEY_ACTION_LABELS: Record<KeyAction, string> = {
  up: 'D-Pad Up',
  down: 'D-Pad Down',
  left: 'D-Pad Left',
  right: 'D-Pad Right',
  a: 'A Button',
  b: 'B Button',
  l: 'L Shoulder',
  r: 'R Shoulder',
  start: 'Start',
  select: 'Select',
  fastForward: 'Fast Forward',
  saveState: 'Quick Save',
  loadState: 'Quick Load',
  screenshot: 'Screenshot',
  pauseResume: 'Pause / Resume',
  mute: 'Mute / Unmute',
  reset: 'Reset',
};

/** Category groupings for display */
export const KEY_ACTION_GROUPS: { label: string; actions: KeyAction[] }[] = [
  { label: 'D-Pad', actions: ['up', 'down', 'left', 'right'] },
  { label: 'Buttons', actions: ['a', 'b', 'l', 'r', 'start', 'select'] },
  { label: 'Shortcuts', actions: ['fastForward', 'saveState', 'loadState', 'screenshot', 'pauseResume', 'mute', 'reset'] },
];

// ─── Tab Navigation ───

export type TabId = 'emulator' | 'rom-loader' | 'patcher' | 'save-manager' | 'reference';
