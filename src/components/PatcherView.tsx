import { useState, useCallback } from 'react';
import { Wrench, Download, CheckCircle, AlertTriangle, Info, Play } from 'lucide-react';
import { applyIpsPatch, downloadBuffer, PATCH_FORMAT_INFO } from '../utils/ips-patcher';
import { formatFileSize, parseRomHeader } from '../utils/rom-parser';
import { isWasmPlayableExtension } from '../utils/emu-core';
import { HARDWARE_PROFILES } from '../data';
import { useAppStore } from '../store';

export function PatcherView() {
  const { activeHardware, setLoadedRom, setActiveHardware, setActiveTab } = useAppStore();
  const hw = HARDWARE_PROFILES.find((h) => h.id === activeHardware)!;

  const [baseRom, setBaseRom] = useState<{ file: File; buffer: ArrayBuffer } | null>(null);
  const [patchFile, setPatchFile] = useState<{ file: File; buffer: ArrayBuffer } | null>(null);
  const [result, setResult] = useState<{ success: boolean; message: string; buffer?: ArrayBuffer } | null>(null);
  const [applying, setApplying] = useState(false);

  const loadFile = useCallback(async (file: File, setter: (v: { file: File; buffer: ArrayBuffer }) => void) => {
    const buffer = await file.arrayBuffer();
    setter({ file, buffer });
    setResult(null);
  }, []);

  const applyPatch = useCallback(() => {
    if (!baseRom || !patchFile) return;
    setApplying(true);

    // Detect patch type
    const ext = patchFile.file.name.split('.').pop()?.toLowerCase();

    if (ext !== 'ips') {
      setResult({
        success: false,
        message: `${ext?.toUpperCase()} patches are not yet supported in-browser. Only IPS patching is currently available. See format details below.`,
      });
      setApplying(false);
      return;
    }

    const r = applyIpsPatch(baseRom.buffer, patchFile.buffer);
    setResult({
      success: r.success,
      message: r.message,
      buffer: r.patchedBuffer,
    });
    setApplying(false);
  }, [baseRom, patchFile]);

  const handleDownload = () => {
    if (!result?.buffer || !baseRom) return;
    const name = baseRom.file.name.replace(/\.[^.]+$/, '_patched$&');
    downloadBuffer(result.buffer, name);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-1 tracking-tight">
        <Wrench className="w-5 h-5" style={{ color: hw.color }} />
        ROM Patcher
      </h2>
      <p className="text-xs text-slate-muted mb-6">
        Apply IPS patches to ROM files in-browser. BPS, UPS, and xdelta format details below.
      </p>

      {/* File inputs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        {/* Base ROM */}
        <FileDropZone
          label="Base ROM"
          description="Load the original ROM file"
          accept=".gba,.gb,.gbc,.nds,.3ds,.cci,.bin,.agb"
          file={baseRom?.file ?? null}
          onFile={(f) => loadFile(f, setBaseRom)}
        />

        {/* Patch file */}
        <FileDropZone
          label="Patch File"
          description="Load an IPS, BPS, UPS, or xdelta patch"
          accept=".ips,.bps,.ups,.xdelta"
          file={patchFile?.file ?? null}
          onFile={(f) => loadFile(f, setPatchFile)}
        />
      </div>

      {/* Apply button */}
      <div className="flex items-center gap-4 mb-6">
        <button
          onClick={applyPatch}
          disabled={!baseRom || !patchFile || applying}
          className="px-6 py-2.5 rounded-lg bg-gradient-to-r from-gba-indigo to-gba-violet text-white font-medium text-sm disabled:opacity-30 disabled:cursor-not-allowed hover:shadow-lg hover:shadow-gba-indigo/20 transition-all"
        >
          {applying ? 'Applying...' : 'Apply Patch'}
        </button>

        {result?.success && result.buffer && (
          <>
            <button onClick={handleDownload}
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-accent/20 text-emerald-accent border border-emerald-accent/30 text-sm font-medium hover:bg-emerald-accent/30 transition-colors">
              <Download className="w-4 h-4" />
              Download Patched ROM
            </button>
            {baseRom && isWasmPlayableExtension(baseRom.file.name) && (
              <button
                onClick={() => {
                  const patchedName = baseRom.file.name.replace(/\.[^.]+$/, '_patched$&');
                  const patchedFile = new File([result.buffer!], patchedName, { type: 'application/octet-stream' });
                  const header = parseRomHeader(result.buffer!, patchedName);
                  if (header?.hardware) setActiveHardware(header.hardware);
                  setLoadedRom({ file: patchedFile, buffer: result.buffer!, header, patchedBuffer: result.buffer! });
                  setActiveTab('emulator');
                }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-gba-indigo text-white text-sm font-medium hover:opacity-90 transition-all"
              >
                <Play className="w-4 h-4" />
                Boot Patched ROM
              </button>
            )}
          </>
        )}
      </div>

      {/* Result */}
      {result && (
        <div className={`p-4 rounded-lg border mb-6 ${
          result.success
            ? 'bg-emerald-900/15 border-emerald-700/30'
            : 'bg-red-900/15 border-red-700/30'
        }`}>
          <div className="flex items-start gap-2">
            {result.success ? (
              <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
            )}
            <div>
              <p className={`text-sm font-medium ${result.success ? 'text-emerald-300' : 'text-red-300'}`}>
                {result.message}
              </p>
              {result.success && result.buffer && (
                <p className="text-xs text-slate-muted mt-1 font-mono">
                  Output size: {formatFileSize(result.buffer.byteLength)}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Patch format reference */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Info className="w-4 h-4 text-slate-muted" />
          Patch Format Reference
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {Object.entries(PATCH_FORMAT_INFO).map(([key, info]) => (
            <div key={key} className="p-3 rounded-lg bg-slate-dark border border-slate-border">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-bold text-white">{info.name}</h4>
                <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                  info.supported ? 'bg-emerald-900/30 text-emerald-400' : 'bg-slate-mid text-slate-muted'
                }`}>
                  {info.supported ? '✓ Supported' : 'Info Only'}
                </span>
              </div>
              <p className="text-[11px] text-slate-muted mb-2">{info.description}</p>
              <div className="text-[10px] font-mono text-slate-muted">
                <span className="text-slate-muted/60">Max size:</span> {info.maxSize}
              </div>
              <ul className="mt-1.5 space-y-0.5">
                {info.features.map((f, i) => (
                  <li key={i} className="text-[10px] text-slate-muted flex items-center gap-1.5">
                    <span className="text-slate-border">·</span> {f}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function FileDropZone({
  label, description, accept, file, onFile,
}: {
  label: string; description: string; accept: string; file: File | null; onFile: (f: File) => void;
}) {
  const [over, setOver] = useState(false);
  const id = `file-${label.replace(/\s/g, '')}`;

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files[0];
        if (f) onFile(f);
      }}
      onClick={() => document.getElementById(id)?.click()}
      className={`p-4 rounded-xl border-2 border-dashed cursor-pointer transition-all ${
        over ? 'border-gba-indigo bg-gba-indigo/10' : file ? 'border-emerald-accent/30 bg-emerald-900/10' : 'border-slate-border bg-slate-dark/50 hover:border-slate-muted'
      }`}
    >
      <p className="text-xs font-semibold text-white mb-0.5">{label}</p>
      {file ? (
        <div className="flex items-center gap-2 mt-1">
          <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-xs font-mono text-emerald-300 truncate">{file.name}</span>
          <span className="text-[10px] font-mono text-slate-muted">{formatFileSize(file.size)}</span>
        </div>
      ) : (
        <p className="text-[11px] text-slate-muted">{description}</p>
      )}
      <input id={id} type="file" accept={accept} onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); }} className="hidden" />
    </div>
  );
}
