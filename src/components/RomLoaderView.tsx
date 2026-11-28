import { useState, useCallback } from 'react';
import { FileSearch, Upload, AlertTriangle, CheckCircle, Info, Archive, Wrench, Sparkles, Play } from 'lucide-react';
import { useAppStore } from '../store';
import { parseRomHeader, formatFileSize } from '../utils/rom-parser';
import { isWasmPlayableExtension } from '../utils/emu-core';
import { HARDWARE_PROFILES } from '../data';
import type { RomHeader } from '../types';

const ACCEPTED_EXTENSIONS = '.gba,.gb,.gbc,.nds,.3ds,.cci,.cia,.sav,.srm,.ips,.bps,.ups,.xdelta,.zip,.7z,.rar,.agb,.bin';

function createSyntheticRom(kind: 'firered' | 'emerald' | 'platinum' | '3ds'): { buffer: ArrayBuffer; filename: string } {
  if (kind === 'firered' || kind === 'emerald') {
    const buf = new Uint8Array(256);
    const title = kind === 'firered' ? 'POKEMON FIRE' : 'POKEMON EMER';
    const code = kind === 'firered' ? 'BPRE' : 'BPEE';
    for (let i = 0; i < title.length; i++) buf[0xA0 + i] = title.charCodeAt(i);
    for (let i = 0; i < code.length; i++) buf[0xAC + i] = code.charCodeAt(i);
    return { buffer: buf.buffer, filename: `${kind === 'firered' ? 'Pokemon_FireRed' : 'Pokemon_Emerald'}.gba` };
  }
  if (kind === 'platinum') {
    const buf = new Uint8Array(256);
    const title = 'POKEMON PL';
    const code = 'CPUE';
    for (let i = 0; i < title.length; i++) buf[i] = title.charCodeAt(i);
    for (let i = 0; i < code.length; i++) buf[0x0C + i] = code.charCodeAt(i);
    buf[0x10] = 0x30; buf[0x11] = 0x31;
    return { buffer: buf.buffer, filename: 'Pokemon_Platinum.nds' };
  }
  // 3DS NCSD sample header
  const buf = new Uint8Array(512);
  'NCSD'.split('').forEach((ch, i) => { buf[0x100 + i] = ch.charCodeAt(0); });
  return { buffer: buf.buffer, filename: 'Pokemon_X_Sample.3ds' };
}

export function RomLoaderView() {
  const { setLoadedRom, loadedRom, setActiveTab, activeHardware, setActiveHardware, importRomToLibrary } = useAppStore();
  const [dragOver, setDragOver] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [header, setHeader] = useState<RomHeader | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hw = HARDWARE_PROFILES.find((h) => h.id === activeHardware)!;

  const handleFile = useCallback(async (file: File) => {
    setParsing(true);
    setError(null);
    setHeader(null);

    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseRomHeader(buffer, file.name);

      if (!parsed) {
        setError(`Unrecognized file format: ${file.name}`);
        setParsing(false);
        return;
      }

      setHeader(parsed);
      let id: string | undefined;
      if (isWasmPlayableExtension(file.name) && file.size > 1024) {
        const meta = await importRomToLibrary(file, buffer, parsed);
        id = meta.id;
      }
      setLoadedRom({ id, file, buffer, header: parsed });
      if (parsed.hardware) setActiveHardware(parsed.hardware);
    } catch (e) {
      setError(`Failed to parse file: ${(e as Error).message}`);
    }

    setParsing(false);
  }, [setLoadedRom, setActiveHardware, importRomToLibrary]);

  const loadSample = useCallback((kind: 'firered' | 'emerald' | 'platinum' | '3ds') => {
    const { buffer, filename } = createSyntheticRom(kind);
    const file = new File([buffer], filename, { type: 'application/octet-stream' });
    const parsed = parseRomHeader(buffer, filename);
    setError(null);
    setHeader(parsed);
    setLoadedRom({ file, buffer, header: parsed });
  }, [setLoadedRom]);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const onSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  }, [handleFile]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-1 tracking-tight">
        <FileSearch className="w-5 h-5" style={{ color: hw.color }} />
        ROM Loader & Header Inspector
      </h2>
      <p className="text-xs text-slate-muted mb-5">
        Drop or select a local ROM, save, patch, or archive file — or inspect a sample header below
      </p>

      {/* Sample Header Quick-Test */}
      <div className="flex flex-wrap items-center gap-2 mb-5">
        <span className="text-[11px] font-mono text-slate-muted flex items-center gap-1.5 mr-1">
          <Sparkles className="w-3.5 h-3.5 text-amber-accent" />
          Inspect Sample Header:
        </span>
        {[
          { id: 'firered', label: 'FireRed (.gba)' },
          { id: 'emerald', label: 'Emerald (.gba)' },
          { id: 'platinum', label: 'Platinum (.nds)' },
          { id: '3ds', label: 'NCSD (.3ds)' },
        ].map((s) => (
          <button
            key={s.id}
            onClick={() => loadSample(s.id as 'firered' | 'emerald' | 'platinum' | '3ds')}
            className="px-2.5 py-1 rounded-lg bg-slate-dark border border-slate-border text-[11px] font-mono text-slate-muted hover:text-white hover:border-slate-muted transition-colors"
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Drop Zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={`relative border-2 border-dashed rounded-2xl p-12 text-center transition-all cursor-pointer ${
          dragOver
            ? 'border-gba-indigo bg-gba-indigo/10'
            : 'border-slate-border hover:border-slate-muted bg-slate-dark/50'
        }`}
        onClick={() => document.getElementById('rom-input')?.click()}
      >
        <Upload className="w-10 h-10 mx-auto mb-3 text-slate-muted" />
        <p className="text-sm text-white font-medium mb-1">
          Drop a file here or click to browse
        </p>
        <p className="text-[11px] font-mono text-slate-muted">
          .gba · .gb · .gbc · .nds · .3ds · .cci · .cia · .sav · .srm · .ips · .bps · .ups · .xdelta · .zip · .7z · .rar
        </p>
        <input
          id="rom-input"
          type="file"
          accept={ACCEPTED_EXTENSIONS}
          onChange={onSelect}
          className="hidden"
        />
      </div>

      {parsing && (
        <div className="mt-6 flex items-center gap-2 text-sm text-slate-muted">
          <div className="w-4 h-4 border-2 border-slate-muted border-t-white rounded-full animate-spin" />
          Parsing file headers...
        </div>
      )}

      {error && (
        <div className="mt-6 p-4 rounded-xl bg-red-900/20 border border-red-800/50 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm text-red-300 font-medium">{error}</p>
            <p className="text-xs text-red-400/70 mt-1">Try a different file or check the format.</p>
          </div>
        </div>
      )}

      {header && (
        <div className="mt-6 space-y-4 animate-slide-in">
          <div className="flex items-center gap-3 flex-wrap">
            {header.isArchive ? (
              <Badge color="amber" icon={Archive} text="Archive Detected" />
            ) : header.isPatch ? (
              <Badge color="violet" icon={Wrench} text="Patch File" />
            ) : header.encrypted ? (
              <Badge color="red" icon={AlertTriangle} text="Encrypted" />
            ) : header.isCia ? (
              <Badge color="blue" icon={Info} text={`CIA · ${header.ciaType?.toUpperCase()}`} />
            ) : (
              <Badge color="green" icon={CheckCircle} text="Valid ROM" />
            )}
            <span className="text-xs font-mono text-slate-muted">
              {header.format} · {formatFileSize(header.fileSize)}
            </span>
          </div>

          <div className="p-5 rounded-2xl bg-slate-dark border border-slate-border">
            <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-white">{header.title}</h3>
                {header.gameCode && (
                  <span className="font-mono text-sm px-2.5 py-0.5 rounded-lg bg-slate-mid text-white border border-slate-border">
                    {header.gameCode}
                  </span>
                )}
              </div>
              {loadedRom && isWasmPlayableExtension(loadedRom.file.name) && loadedRom.file.size > 1024 && (
                <button
                  onClick={() => setActiveTab('emulator')}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 text-white text-xs font-mono font-bold shadow-lg shadow-emerald-900/30 hover:opacity-95 transition-all"
                >
                  <Play className="w-3.5 h-3.5" />
                  Boot in Emulator
                </button>
              )}
            </div>

            {header.encrypted && (
              <div className="mb-3 p-3 rounded-lg bg-red-900/15 border border-red-800/30 text-xs text-red-300">
                <strong>⚠ Encrypted ROM:</strong> Most 3DS cartridge dumps are encrypted. Decrypt using{' '}
                <span className="font-mono">GodMode9</span> or batch decryption tools before loading into Citra or Azahar.
              </div>
            )}

            {header.isArchive && (
              <div className="mb-3 p-3 rounded-lg bg-amber-900/15 border border-amber-800/30 text-xs text-amber-300">
                <strong>📦 Archive detected.</strong> Extract the ROM file from this archive before loading it.
              </div>
            )}

            {header.isPatch && (
              <div className="mb-3 p-3 rounded-lg bg-violet-900/15 border border-violet-800/30 text-xs text-violet-300">
                <strong>🔧 Patch file detected.</strong> Use the{' '}
                <button onClick={() => setActiveTab('patcher')} className="underline hover:text-white">
                  Patcher tool
                </button>{' '}
                to apply this patch to a base ROM.
              </div>
            )}

            {header.isCia && (
              <div className="mb-3 p-3 rounded-lg bg-blue-900/15 border border-blue-800/30 text-xs text-blue-300">
                <strong>ℹ CIA Archive:</strong> Installable archive ({header.ciaType}), not a standalone cartridge ROM.
              </div>
            )}

            <div className="space-y-1.5">
              <p className="text-[10px] font-mono text-slate-muted uppercase tracking-wider">Header Data</p>
              {Object.entries(header.raw).map(([key, value]) => (
                <div key={key} className="flex items-baseline gap-3 font-mono text-xs">
                  <span className="text-slate-muted w-36 shrink-0 text-right">{key}:</span>
                  <span className="text-white break-all">{String(value)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Badge({ color, icon: Icon, text }: { color: string; icon: typeof CheckCircle; text: string }) {
  const colors: Record<string, string> = {
    green: 'bg-emerald-900/30 text-emerald-400 border-emerald-700/50',
    red: 'bg-red-900/30 text-red-400 border-red-700/50',
    amber: 'bg-amber-900/30 text-amber-400 border-amber-700/50',
    blue: 'bg-blue-900/30 text-blue-400 border-blue-700/50',
    violet: 'bg-violet-900/30 text-violet-400 border-violet-700/50',
  };

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${colors[color]}`}>
      <Icon className="w-3.5 h-3.5" />
      {text}
    </span>
  );
}
