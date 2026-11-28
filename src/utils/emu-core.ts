import type { EmulatorCoreId, HardwareProfile } from '../types';

/** Map hardware profile or file extension to the best Libretro WASM core */
export function resolveCoreForRom(
  hardware: HardwareProfile,
  filename?: string,
  ndsCore: 'melonds' | 'desmume2015' = 'melonds',
): EmulatorCoreId | null {
  const ext = filename ? filename.slice(filename.lastIndexOf('.')).toLowerCase() : '';

  if (ext === '.gba' || ext === '.agb') return 'mgba';
  if (ext === '.gb' || ext === '.gbc') return 'gambatte';
  if (ext === '.nds') return ndsCore;

  switch (hardware) {
    case 'gba':
      return 'mgba';
    case 'gb':
    case 'gbc':
      return 'gambatte';
    case 'nds':
      return ndsCore;
    default:
      return null;
  }
}

export function isWasmPlayableExtension(filename: string): boolean {
  const ext = filename.slice(filename.lastIndexOf('.')).toLowerCase();
  return ['.gba', '.agb', '.gb', '.gbc', '.nds'].includes(ext);
}

export const CORE_LABELS: Record<EmulatorCoreId, { name: string; badge: string; desc: string }> = {
  mgba: {
    name: 'mGBA',
    badge: 'GBA · Accuracy & Speed',
    desc: 'Cycle-accurate Game Boy Advance core (MyBoy/mGBA class)',
  },
  gambatte: {
    name: 'Gambatte',
    badge: 'GB / GBC · Cycle-Accurate',
    desc: 'Precision Game Boy & Game Boy Color core',
  },
  melonds: {
    name: 'melonDS',
    badge: 'NDS · Dual-Screen',
    desc: 'High-accuracy Nintendo DS core with touch support',
  },
  desmume2015: {
    name: 'DeSmuME 2015',
    badge: 'NDS · Legacy Fast',
    desc: 'Fast Nintendo DS core for older hardware',
  },
};
