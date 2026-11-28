import { parseRomHeader } from './rom-parser';
import { saveRomToLibrary, listLibraryRoms } from './rom-library';

interface DefaultRomEntry {
  file: string;
  title?: string;
  autoplay?: boolean;
}

interface DefaultRomManifest {
  roms: DefaultRomEntry[];
}

export interface DefaultRomResult {
  /** Library id of the ROM that should auto-boot, if any. */
  autoplayId: string | null;
  /** Number of ROMs newly imported this run. */
  imported: number;
}

const BASE = import.meta.env.BASE_URL; // '/' in dev, '/MyEmu/' on GitHub Pages

/**
 * Imports ROMs listed in public/roms/manifest.json into the IndexedDB library.
 *
 * Fails silently when the manifest or ROM files are missing (e.g. on the public
 * GitHub Pages site, where ROMs are intentionally not deployed).
 */
export async function importDefaultRoms(): Promise<DefaultRomResult> {
  const result: DefaultRomResult = { autoplayId: null, imported: 0 };

  let manifest: DefaultRomManifest;
  try {
    const res = await fetch(`${BASE}roms/manifest.json`, { cache: 'no-cache' });
    if (!res.ok) return result;
    manifest = (await res.json()) as DefaultRomManifest; // throws if Vite returned index.html
  } catch {
    return result;
  }
  if (!Array.isArray(manifest.roms)) return result;

  const existing = new Set((await listLibraryRoms()).map((r) => r.id));

  for (const entry of manifest.roms) {
    try {
      // Already in the library? Skip the (large) download entirely.
      const prefix = `${entry.file.toLowerCase()}::`;
      const known = [...existing].find((id) => id.startsWith(prefix));
      if (known) {
        if (entry.autoplay && !result.autoplayId) result.autoplayId = known;
        continue;
      }

      const url = `${BASE}roms/${encodeURIComponent(entry.file)}`;
      const res = await fetch(url);
      const type = res.headers.get('content-type') || '';
      // Vite dev server answers missing files with index.html (200), so check the type too.
      if (!res.ok || type.includes('text/html')) continue;

      const buffer = await res.arrayBuffer();
      const id = `${entry.file.toLowerCase()}::${buffer.byteLength}`; // must match makeRomId in rom-library.ts

      if (!existing.has(id)) {
        const file = new File([buffer], entry.file, { type: 'application/octet-stream' });
        await saveRomToLibrary(file, buffer, parseRomHeader(buffer, entry.file));
        result.imported++;
      }
      if (entry.autoplay && !result.autoplayId) result.autoplayId = id;
    } catch {
      /* skip this ROM, keep going */
    }
  }

  return result;
}
