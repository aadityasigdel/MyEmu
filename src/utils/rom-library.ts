import type { HardwareProfile, RomHeader, EmulatorCoreId } from '../types';

const DB_NAME = 'pokedeck_library_db';
const DB_VERSION = 2;
const STORE_ROMS = 'roms';
const STORE_SRAM = 'sram';
const STORE_BIOS = 'bios';

export interface StoredRomRecord {
  id: string;
  title: string;
  fileName: string;
  gameCode: string;
  hardware: HardwareProfile;
  format: string;
  fileSize: number;
  addedAt: number;
  lastPlayedAt: number;
  buffer: ArrayBuffer;
}

export interface LibraryRomMeta {
  id: string;
  title: string;
  fileName: string;
  gameCode: string;
  hardware: HardwareProfile;
  format: string;
  fileSize: number;
  addedAt: number;
  lastPlayedAt: number;
  hasSram?: boolean;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_ROMS)) {
        db.createObjectStore(STORE_ROMS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_SRAM)) {
        db.createObjectStore(STORE_SRAM, { keyPath: 'romId' });
      }
      if (!db.objectStoreNames.contains(STORE_BIOS)) {
        db.createObjectStore(STORE_BIOS, { keyPath: 'core' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function makeRomId(fileName: string, fileSize: number): string {
  return `${fileName.toLowerCase()}::${fileSize}`;
}

export async function saveRomToLibrary(
  file: File,
  buffer: ArrayBuffer,
  header: RomHeader | null,
): Promise<LibraryRomMeta> {
  const db = await openDb();
  const id = makeRomId(file.name, file.size);
  const now = Date.now();
  const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();

  const record: StoredRomRecord = {
    id,
    title: header?.title || file.name.replace(/\.[^.]+$/, ''),
    fileName: file.name,
    gameCode: header?.gameCode || '',
    hardware: header?.hardware || (ext === '.nds' ? 'nds' : ext === '.gbc' ? 'gbc' : ext === '.gb' ? 'gb' : 'gba'),
    format: header?.format || ext,
    fileSize: file.size,
    addedAt: now,
    lastPlayedAt: now,
    buffer,
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_ROMS, 'readwrite');
    tx.objectStore(STORE_ROMS).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  const sram = await getRomSram(id);
  const { buffer: _b, ...meta } = record;
  return { ...meta, hasSram: Boolean(sram) };
}

export async function listLibraryRoms(): Promise<LibraryRomMeta[]> {
  const db = await openDb();

  const [roms, sramKeys] = await Promise.all([
    new Promise<StoredRomRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_ROMS, 'readonly');
      const req = tx.objectStore(STORE_ROMS).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    }),
    new Promise<Set<string>>((resolve, reject) => {
      const tx = db.transaction(STORE_SRAM, 'readonly');
      const req = tx.objectStore(STORE_SRAM).getAllKeys();
      req.onsuccess = () => resolve(new Set((req.result || []).map(String)));
      req.onerror = () => reject(req.error);
    }),
  ]);

  return roms
    .map(({ buffer: _b, ...meta }) => ({
      ...meta,
      hasSram: sramKeys.has(meta.id),
    }))
    .sort((a, b) => b.lastPlayedAt - a.lastPlayedAt);
}

export async function getLibraryRomFile(id: string): Promise<{ file: File; record: StoredRomRecord } | null> {
  const db = await openDb();
  const record = await new Promise<StoredRomRecord | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE_ROMS, 'readonly');
    const req = tx.objectStore(STORE_ROMS).get(id);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

  if (!record) return null;

  // Update lastPlayedAt
  const updated = { ...record, lastPlayedAt: Date.now() };
  const tx = db.transaction(STORE_ROMS, 'readwrite');
  tx.objectStore(STORE_ROMS).put(updated);

  const file = new File([record.buffer], record.fileName, { type: 'application/octet-stream' });
  return { file, record: updated };
}

export async function deleteLibraryRom(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_ROMS, STORE_SRAM], 'readwrite');
    tx.objectStore(STORE_ROMS).delete(id);
    tx.objectStore(STORE_SRAM).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveRomSram(romId: string, buffer: ArrayBuffer): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_SRAM, 'readwrite');
    tx.objectStore(STORE_SRAM).put({ romId, updatedAt: Date.now(), buffer });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getRomSram(romId: string): Promise<File | null> {
  const db = await openDb();
  const entry = await new Promise<{ romId: string; buffer: ArrayBuffer } | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE_SRAM, 'readonly');
    const req = tx.objectStore(STORE_SRAM).get(romId);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

  if (!entry) return null;
  return new File([entry.buffer], 'save.srm', { type: 'application/octet-stream' });
}

// ─── BIOS / Firmware files (melonDS needs bios7.bin + bios9.bin + firmware.bin, DeSmuME needs bios7/bios9) ───

interface StoredBiosRecord {
  core: EmulatorCoreId;
  files: { name: string; buffer: ArrayBuffer }[];
  updatedAt: number;
}

/** Save one or more BIOS/firmware files for a given core, replacing any previous set. */
export async function saveBiosFiles(core: EmulatorCoreId, files: File[]): Promise<void> {
  const db = await openDb();
  const stored = await Promise.all(
    files.map(async (f) => ({ name: f.name, buffer: await f.arrayBuffer() })),
  );
  const record: StoredBiosRecord = { core, files: stored, updatedAt: Date.now() };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BIOS, 'readwrite');
    tx.objectStore(STORE_BIOS).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/** Retrieve the BIOS/firmware files stored for a core, as real File objects ready for Nostalgist.launch({ bios }). */
export async function getBiosFiles(core: EmulatorCoreId): Promise<File[]> {
  const db = await openDb();
  const record = await new Promise<StoredBiosRecord | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE_BIOS, 'readonly');
    const req = tx.objectStore(STORE_BIOS).get(core);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  if (!record) return [];
  return record.files.map((f) => new File([f.buffer], f.name, { type: 'application/octet-stream' }));
}

/** List which cores currently have BIOS/firmware files configured (for a UI badge). */
export async function listBiosCores(): Promise<EmulatorCoreId[]> {
  const db = await openDb();
  const keys = await new Promise<IDBValidKey[]>((resolve, reject) => {
    const tx = db.transaction(STORE_BIOS, 'readonly');
    const req = tx.objectStore(STORE_BIOS).getAllKeys();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
  return keys as EmulatorCoreId[];
}
