import type { RomHeader, HardwareProfile } from '../types';

/** Read a string from a buffer at the given offset/length, stripping nulls */
function readString(view: DataView, offset: number, length: number): string {
  const bytes: number[] = [];
  for (let i = 0; i < length; i++) {
    const b = view.getUint8(offset + i);
    if (b === 0) break;
    bytes.push(b);
  }
  return String.fromCharCode(...bytes).trim();
}

/** Read bytes as hex string */
function readHex(view: DataView, offset: number, length: number): string {
  const parts: string[] = [];
  for (let i = 0; i < length; i++) {
    parts.push(view.getUint8(offset + i).toString(16).padStart(2, '0').toUpperCase());
  }
  return parts.join(' ');
}

/** Detect file type from extension */
function getExtension(filename: string): string {
  const dot = filename.lastIndexOf('.');
  return dot >= 0 ? filename.substring(dot).toLowerCase() : '';
}

/** Detect archive type by magic bytes */
function detectArchive(view: DataView): string | null {
  if (view.byteLength < 4) return null;
  const b0 = view.getUint8(0), b1 = view.getUint8(1);

  // ZIP: PK (0x50 0x4B)
  if (b0 === 0x50 && b1 === 0x4B) return 'zip';
  // 7z: 7z (0x37 0x7A)
  if (b0 === 0x37 && b1 === 0x7A) return '7z';
  // RAR: Rar! (0x52 0x61 0x72 0x21)
  if (b0 === 0x52 && b1 === 0x61 && view.getUint8(2) === 0x72 && view.getUint8(3) === 0x21) return 'rar';

  return null;
}

/** Detect patch type by magic bytes */
function detectPatch(view: DataView): string | null {
  if (view.byteLength < 5) return null;
  const magic = readString(view, 0, 5);
  if (magic === 'PATCH') return 'ips';
  if (magic.startsWith('BPS1')) return 'bps';
  if (magic.startsWith('UPS1')) return 'ups';
  // xdelta: 0xD6 0xC3 0xC4 (VCDIFF)
  if (view.getUint8(0) === 0xD6 && view.getUint8(1) === 0xC3 && view.getUint8(2) === 0xC4) return 'xdelta';
  return null;
}

/** Parse GBA ROM header */
function parseGBA(view: DataView, fileSize: number): RomHeader {
  const title = readString(view, 0xA0, 12);
  const gameCode = readString(view, 0xAC, 4);
  const entryPoint = readHex(view, 0x00, 4);
  const nintendoLogo = readHex(view, 0x04, 4);

  return {
    title: title || 'Unknown GBA ROM',
    gameCode,
    fileSize,
    format: '.gba',
    hardware: 'gba',
    raw: {
      entryPoint,
      nintendoLogoStart: nintendoLogo,
      internalTitle: title,
      gameCode,
      headerOffset: '0xA0',
    },
  };
}

/** Parse GB/GBC ROM header */
function parseGB(view: DataView, fileSize: number, ext: string): RomHeader {
  const title = readString(view, 0x0134, 16);
  const cgbFlag = view.getUint8(0x0143);
  const isGBC = cgbFlag === 0x80 || cgbFlag === 0xC0;
  const hardware: HardwareProfile = (ext === '.gbc' || isGBC) ? 'gbc' : 'gb';

  return {
    title: title || 'Unknown GB ROM',
    gameCode: '',
    fileSize,
    format: ext,
    hardware,
    cgbFlag,
    raw: {
      internalTitle: title,
      cgbFlag: `0x${cgbFlag.toString(16).toUpperCase()} (${cgbFlag === 0x80 ? 'GBC Enhanced' : cgbFlag === 0xC0 ? 'GBC Only' : 'DMG'})`,
      cartridgeType: `0x${view.getUint8(0x0147).toString(16).toUpperCase()}`,
      romSize: `0x${view.getUint8(0x0148).toString(16).toUpperCase()}`,
      ramSize: `0x${view.getUint8(0x0149).toString(16).toUpperCase()}`,
      headerOffset: '0x0134',
    },
  };
}

/** Parse NDS ROM header */
function parseNDS(view: DataView, fileSize: number): RomHeader {
  const title = readString(view, 0x00, 12);
  const gameCode = readString(view, 0x0C, 4);

  return {
    title: title || 'Unknown NDS ROM',
    gameCode,
    fileSize,
    format: '.nds',
    hardware: 'nds',
    raw: {
      internalTitle: title,
      gameCode,
      makerCode: readString(view, 0x10, 2),
      unitCode: `0x${view.getUint8(0x12).toString(16).toUpperCase()}`,
      headerOffset: '0x00',
    },
  };
}

/** Parse 3DS/CCI ROM header */
function parse3DS(view: DataView, fileSize: number): RomHeader {
  // Check for NCSD magic at 0x100
  const ncsdMagic = readString(view, 0x100, 4);
  const isNcsd = ncsdMagic === 'NCSD';

  // Check encryption indicators
  const mediaFlags = view.byteLength > 0x18F ? readHex(view, 0x188, 8) : 'N/A';

  return {
    title: isNcsd ? 'NCSD Cartridge Image' : 'Unknown 3DS File',
    gameCode: '',
    fileSize,
    format: '.3ds',
    hardware: '3ds',
    encrypted: true, // Most raw dumps are encrypted
    raw: {
      ncsdMagic: isNcsd ? 'NCSD ✓' : `Not NCSD (${readHex(view, 0x100, 4)})`,
      mediaFlags,
      headerOffset: '0x100',
      note: 'Most 3DS cartridge dumps are encrypted. Decryption required for Citra/Azahar.',
    },
  };
}

/** Parse CIA file */
function parseCIA(view: DataView, fileSize: number): RomHeader {
  // CIA has a header with certificate chain size, ticket size, TMD size, etc.
  const headerSize = view.byteLength >= 4 ? view.getUint32(0, true) : 0;

  let ciaType: 'update' | 'dlc' | 'title' = 'title';
  // Heuristic: small CIAs are often updates/DLC
  if (fileSize < 10 * 1024 * 1024) ciaType = 'update';

  return {
    title: 'CIA Archive',
    gameCode: '',
    fileSize,
    format: '.cia',
    hardware: '3ds',
    isCia: true,
    ciaType,
    raw: {
      headerSize: `${headerSize} bytes`,
      type: ciaType === 'update' ? 'Update/DLC' : 'Title Install',
      note: 'CIA files are installable archives (eShop/updates/DLC), not cartridge images.',
    },
  };
}

/** Main ROM parser */
export function parseRomHeader(buffer: ArrayBuffer, filename: string): RomHeader | null {
  const view = new DataView(buffer);
  const ext = getExtension(filename);
  const fileSize = buffer.byteLength;

  // Check for archives first
  const archiveType = detectArchive(view);
  if (archiveType || ['.zip', '.7z', '.rar'].includes(ext)) {
    return {
      title: `${(archiveType || ext.replace('.', '')).toUpperCase()} Archive`,
      gameCode: '',
      fileSize,
      format: ext,
      hardware: 'gba', // placeholder
      isArchive: true,
      raw: {
        type: archiveType || ext,
        magic: readHex(view, 0, Math.min(4, view.byteLength)),
        note: 'Archive detected. Extract the ROM file before loading.',
      },
    };
  }

  // Check for patches
  const patchType = detectPatch(view);
  if (patchType || ['.ips', '.bps', '.ups', '.xdelta'].includes(ext)) {
    return {
      title: `${(patchType || ext.replace('.', '')).toUpperCase()} Patch File`,
      gameCode: '',
      fileSize,
      format: ext,
      hardware: 'gba', // placeholder
      isPatch: true,
      raw: {
        type: patchType || ext,
        magic: readHex(view, 0, Math.min(5, view.byteLength)),
        note: 'Patch file detected. Use the Patcher tool to apply it to a base ROM.',
      },
    };
  }

  // Parse by extension
  switch (ext) {
    case '.gba':
    case '.agb':
    case '.bin':
      return parseGBA(view, fileSize);
    case '.gb':
    case '.gbc':
      return parseGB(view, fileSize, ext);
    case '.nds':
      return parseNDS(view, fileSize);
    case '.3ds':
    case '.cci':
      return parse3DS(view, fileSize);
    case '.cia':
      return parseCIA(view, fileSize);
    case '.sav':
    case '.srm':
      return {
        title: 'Save File',
        gameCode: '',
        fileSize,
        format: ext,
        hardware: 'gba',
        raw: {
          format: ext,
          size: `${fileSize} bytes`,
          note: 'Battery save / SRAM file. Use Save Manager to inspect.',
        },
      };
    default:
      return null;
  }
}

/** Format file size for display */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
