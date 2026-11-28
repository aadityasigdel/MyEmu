import type { HardwareInfo, PokemonGame, FormatInfo } from './types';

export const HARDWARE_PROFILES: HardwareInfo[] = [
  {
    id: 'gb', name: 'GB', fullName: 'Game Boy',
    extensions: ['.gb'], color: '#9bbc0f', glowClass: 'glow-gb',
    generations: 'Gen 1', screenWidth: 160, screenHeight: 144,
  },
  {
    id: 'gbc', name: 'GBC', fullName: 'Game Boy Color',
    extensions: ['.gbc', '.gb'], color: '#9bbc0f', glowClass: 'glow-gb',
    generations: 'Gen 1–2', screenWidth: 160, screenHeight: 144,
  },
  {
    id: 'gba', name: 'GBA', fullName: 'Game Boy Advance',
    extensions: ['.gba', '.agb', '.bin'], color: '#5c5cff', glowClass: 'glow-gba',
    generations: 'Gen 3', screenWidth: 240, screenHeight: 160,
  },
  {
    id: 'nds', name: 'NDS', fullName: 'Nintendo DS',
    extensions: ['.nds'], color: '#2563eb', glowClass: 'glow-nds',
    generations: 'Gen 4–5', screenWidth: 256, screenHeight: 192, dualScreen: true,
  },
  {
    id: '3ds', name: '3DS', fullName: 'Nintendo 3DS',
    extensions: ['.3ds', '.cci', '.cia'], color: '#dc2626', glowClass: 'glow-3ds',
    generations: 'Gen 6–7', screenWidth: 400, screenHeight: 240, dualScreen: true,
  },
  {
    id: 'switch', name: 'Switch', fullName: 'Nintendo Switch',
    extensions: ['.nsp', '.xci'], color: '#e60012', glowClass: 'glow-switch',
    generations: 'Gen 8–9', screenWidth: 1280, screenHeight: 720,
  },
];

export const POKEMON_GAMES: PokemonGame[] = [
  // Gen 1 - GB
  { title: 'Pokémon Red', generation: 1, hardware: 'gb', format: '.gb', region: 'JP/NA/EU', year: 1996 },
  { title: 'Pokémon Blue', generation: 1, hardware: 'gb', format: '.gb', region: 'JP/NA/EU', year: 1996 },
  { title: 'Pokémon Yellow', generation: 1, hardware: 'gb', format: '.gb', region: 'JP/NA/EU', year: 1998 },
  // Gen 2 - GBC
  { title: 'Pokémon Gold', generation: 2, hardware: 'gbc', format: '.gbc', region: 'JP/NA/EU', year: 1999 },
  { title: 'Pokémon Silver', generation: 2, hardware: 'gbc', format: '.gbc', region: 'JP/NA/EU', year: 1999 },
  { title: 'Pokémon Crystal', generation: 2, hardware: 'gbc', format: '.gbc', region: 'JP/NA/EU', year: 2000 },
  // Gen 3 - GBA
  { title: 'Pokémon Ruby', generation: 3, hardware: 'gba', format: '.gba', region: 'JP/NA/EU', year: 2002 },
  { title: 'Pokémon Sapphire', generation: 3, hardware: 'gba', format: '.gba', region: 'JP/NA/EU', year: 2002 },
  { title: 'Pokémon Emerald', generation: 3, hardware: 'gba', format: '.gba', region: 'JP/NA/EU', year: 2004 },
  { title: 'Pokémon FireRed', generation: 3, hardware: 'gba', format: '.gba', region: 'JP/NA/EU', year: 2004 },
  { title: 'Pokémon LeafGreen', generation: 3, hardware: 'gba', format: '.gba', region: 'JP/NA/EU', year: 2004 },
  // Gen 4 - NDS
  { title: 'Pokémon Diamond', generation: 4, hardware: 'nds', format: '.nds', region: 'JP/NA/EU', year: 2006 },
  { title: 'Pokémon Pearl', generation: 4, hardware: 'nds', format: '.nds', region: 'JP/NA/EU', year: 2006 },
  { title: 'Pokémon Platinum', generation: 4, hardware: 'nds', format: '.nds', region: 'JP/NA/EU', year: 2008 },
  { title: 'Pokémon HeartGold', generation: 4, hardware: 'nds', format: '.nds', region: 'JP/NA/EU', year: 2009 },
  { title: 'Pokémon SoulSilver', generation: 4, hardware: 'nds', format: '.nds', region: 'JP/NA/EU', year: 2009 },
  // Gen 5 - NDS
  { title: 'Pokémon Black', generation: 5, hardware: 'nds', format: '.nds', region: 'JP/NA/EU', year: 2010 },
  { title: 'Pokémon White', generation: 5, hardware: 'nds', format: '.nds', region: 'JP/NA/EU', year: 2010 },
  { title: 'Pokémon Black 2', generation: 5, hardware: 'nds', format: '.nds', region: 'JP/NA/EU', year: 2012 },
  { title: 'Pokémon White 2', generation: 5, hardware: 'nds', format: '.nds', region: 'JP/NA/EU', year: 2012 },
  // Gen 6 - 3DS
  { title: 'Pokémon X', generation: 6, hardware: '3ds', format: '.3ds', region: 'JP/NA/EU', year: 2013, notes: 'Requires decrypted ROM for Citra/Azahar' },
  { title: 'Pokémon Y', generation: 6, hardware: '3ds', format: '.3ds', region: 'JP/NA/EU', year: 2013, notes: 'Requires decrypted ROM for Citra/Azahar' },
  { title: 'Pokémon Omega Ruby', generation: 6, hardware: '3ds', format: '.3ds', region: 'JP/NA/EU', year: 2014, notes: 'Requires decrypted ROM for Citra/Azahar' },
  { title: 'Pokémon Alpha Sapphire', generation: 6, hardware: '3ds', format: '.3ds', region: 'JP/NA/EU', year: 2014, notes: 'Requires decrypted ROM for Citra/Azahar' },
  // Gen 7 - 3DS
  { title: 'Pokémon Sun', generation: 7, hardware: '3ds', format: '.3ds', region: 'JP/NA/EU', year: 2016, notes: 'Requires decrypted ROM for Citra/Azahar' },
  { title: 'Pokémon Moon', generation: 7, hardware: '3ds', format: '.3ds', region: 'JP/NA/EU', year: 2016, notes: 'Requires decrypted ROM for Citra/Azahar' },
  { title: 'Pokémon Ultra Sun', generation: 7, hardware: '3ds', format: '.3ds', region: 'JP/NA/EU', year: 2017, notes: 'Requires decrypted ROM for Citra/Azahar' },
  { title: 'Pokémon Ultra Moon', generation: 7, hardware: '3ds', format: '.3ds', region: 'JP/NA/EU', year: 2017, notes: 'Requires decrypted ROM for Citra/Azahar' },
  // Gen 8 - Switch
  { title: 'Pokémon Sword', generation: 8, hardware: 'switch', format: '.nsp/.xci', region: 'WW', year: 2019 },
  { title: 'Pokémon Shield', generation: 8, hardware: 'switch', format: '.nsp/.xci', region: 'WW', year: 2019 },
  { title: 'Pokémon Brilliant Diamond', generation: 8, hardware: 'switch', format: '.nsp/.xci', region: 'WW', year: 2021 },
  { title: 'Pokémon Shining Pearl', generation: 8, hardware: 'switch', format: '.nsp/.xci', region: 'WW', year: 2021 },
  { title: 'Pokémon Legends: Arceus', generation: 8, hardware: 'switch', format: '.nsp/.xci', region: 'WW', year: 2022 },
  // Gen 9 - Switch
  { title: 'Pokémon Scarlet', generation: 9, hardware: 'switch', format: '.nsp/.xci', region: 'WW', year: 2022 },
  { title: 'Pokémon Violet', generation: 9, hardware: 'switch', format: '.nsp/.xci', region: 'WW', year: 2022 },
];

export const FORMAT_INFO: FormatInfo[] = [
  { extension: '.gb', category: 'rom', hardware: ['gb'], description: 'Game Boy ROM image', notes: 'Original DMG Game Boy cartridge dump. 32KB–2MB typical.' },
  { extension: '.gbc', category: 'rom', hardware: ['gbc'], description: 'Game Boy Color ROM image', notes: 'GBC-enhanced or GBC-exclusive cartridge dump. Check CGB flag at 0x0143.' },
  { extension: '.gba', category: 'rom', hardware: ['gba'], description: 'Game Boy Advance ROM image', notes: 'Standard GBA cartridge dump. 4–32MB typical. Check header at 0xA0.' },
  { extension: '.agb', category: 'rom', hardware: ['gba'], description: 'GBA ROM (alternate extension)', notes: 'Same as .gba — some dumpers use this extension.' },
  { extension: '.nds', category: 'rom', hardware: ['nds'], description: 'Nintendo DS ROM image', notes: 'DS cartridge dump. 8–512MB. Title at 0x00, game code at 0x0C.' },
  { extension: '.3ds', category: 'rom', hardware: ['3ds'], description: '3DS cartridge image (NCSD)', notes: 'Cartridge dump with NCSD header at 0x100. Must be decrypted for most emulators.' },
  { extension: '.cci', category: 'rom', hardware: ['3ds'], description: '3DS cartridge image (CCI)', notes: 'Same as .3ds — CCI is the official SDK name for the NCSD format.' },
  { extension: '.cia', category: 'rom', hardware: ['3ds'], description: '3DS installable archive', notes: 'Used for eShop installs, updates, DLC, and homebrew. Not a cartridge image.' },
  { extension: '.nsp', category: 'rom', hardware: ['switch'], description: 'Switch eShop package', notes: 'Nintendo Submission Package. Encrypted; requires keys for emulation.' },
  { extension: '.xci', category: 'rom', hardware: ['switch'], description: 'Switch cartridge image', notes: 'XCI cartridge dump. May require keys depending on emulator.' },
  { extension: '.sav', category: 'save', hardware: ['gb', 'gbc', 'gba', 'nds', '3ds'], description: 'Battery save file', notes: 'SRAM/Flash save from cartridge. Size varies by save type (8KB–128KB).' },
  { extension: '.srm', category: 'save', hardware: ['gb', 'gbc', 'gba', 'nds'], description: 'Battery save file (alt)', notes: 'Same as .sav — commonly used by emulators like RetroArch.' },
  { extension: '.ips', category: 'patch', hardware: ['gb', 'gbc', 'gba', 'nds'], description: 'IPS patch file', notes: 'Simple binary patching format. PATCH header + records + EOF. Max 16MB ROM.' },
  { extension: '.bps', category: 'patch', hardware: ['gb', 'gbc', 'gba', 'nds', '3ds'], description: 'BPS patch file', notes: 'Modern patch format with CRC32 checksums. Verifies source ROM integrity.' },
  { extension: '.ups', category: 'patch', hardware: ['gb', 'gbc', 'gba', 'nds'], description: 'UPS patch file', notes: 'XOR-based patching with CRC32 validation. Successor to IPS.' },
  { extension: '.xdelta', category: 'patch', hardware: ['gba', 'nds', '3ds'], description: 'xdelta patch file', notes: 'VCDIFF-based binary delta. Used for large ROM patches (3DS/NDS).' },
  { extension: '.zip', category: 'archive', hardware: ['gb', 'gbc', 'gba', 'nds', '3ds', 'switch'], description: 'ZIP archive', notes: 'PK magic (0x50 0x4B). Extract ROM before loading.' },
  { extension: '.7z', category: 'archive', hardware: ['gb', 'gbc', 'gba', 'nds', '3ds', 'switch'], description: '7-Zip archive', notes: '7z magic (0x37 0x7A). Higher compression. Extract ROM before loading.' },
  { extension: '.rar', category: 'archive', hardware: ['gb', 'gbc', 'gba', 'nds', '3ds', 'switch'], description: 'RAR archive', notes: 'Rar! magic (0x52 0x61 0x72 0x21). Extract ROM before loading.' },
];
