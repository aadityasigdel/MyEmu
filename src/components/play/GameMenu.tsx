import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  X, Play, Save, Download, RotateCcw, Camera, Zap, Volume2, VolumeX,
  Maximize2, Minimize2, FolderOpen, Grid3X3, ScanLine, Keyboard, Code2,
  Plus, Trash2, Cpu, Upload,
} from 'lucide-react';
import { useAppStore } from '../../store';
import { CORE_LABELS } from '../../utils/emu-core';
import { KeybindsPanel } from '../KeybindsPanel';
import type { EmulatorCoreId } from '../../types';

type Section = 'game' | 'states' | 'display' | 'cheats' | 'controls';

const SECTIONS: { id: Section; label: string }[] = [
  { id: 'game', label: 'Game' },
  { id: 'states', label: 'Save States' },
  { id: 'display', label: 'Display' },
  { id: 'cheats', label: 'Cheats' },
  { id: 'controls', label: 'Controls' },
];

export interface GameMenuProps {
  open: boolean;
  onClose: () => void;
  title: string;
  wasmReady: boolean;
  activeCoreId: EmulatorCoreId | null;
  isFullscreen: boolean;
  showPad: boolean;
  setShowPad: (v: boolean) => void;
  padOpacity: number;
  setPadOpacity: (v: number) => void;
  haptics: boolean;
  setHaptics: (v: boolean) => void;
  onSaveSlot: (slot: number) => void;
  onLoadSlot: (slot: number) => void;
  onScreenshot: () => void;
  onReset: () => void;
  onToggleSpeed: () => void;
  onToggleMute: () => void;
  onFullscreen: () => void;
  onExportSram: () => void;
  onApplyCheats: () => void;
  onQuit: () => void;
}

function Tile({
  icon: Icon, label, onClick, active = false, danger = false, disabled = false,
}: {
  icon: typeof Play; label: string; onClick: () => void; active?: boolean; danger?: boolean; disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`min-h-[68px] flex flex-col items-center justify-center gap-1.5 rounded-2xl border text-xs font-semibold transition-colors disabled:opacity-35 ${
        danger
          ? 'bg-red-950/40 border-red-800/50 text-red-300 hover:bg-red-950/70'
          : active
            ? 'bg-gba-indigo/25 border-gba-indigo/60 text-white'
            : 'bg-obsidian border-slate-border text-slate-200 hover:bg-slate-mid'
      }`}
    >
      <Icon className="w-5 h-5" />
      {label}
    </button>
  );
}

function Row({
  label, hint, children,
}: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3 border-b border-slate-border/60 last:border-0">
      <div className="min-w-0">
        <p className="text-sm font-medium text-white">{label}</p>
        {hint && <p className="text-[11px] text-slate-muted mt-0.5">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${on ? 'bg-gba-indigo' : 'bg-slate-border'}`}
    >
      <span className={`absolute top-0.5 w-6 h-6 rounded-full bg-white transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  );
}

export function GameMenu(props: GameMenuProps) {
  const {
    open, onClose, title, wasmReady, activeCoreId, isFullscreen,
    showPad, setShowPad, padOpacity, setPadOpacity, haptics, setHaptics,
    onSaveSlot, onLoadSlot, onScreenshot, onReset, onToggleSpeed, onToggleMute,
    onFullscreen, onExportSram, onApplyCheats, onQuit,
  } = props;

  const {
    emulator, toggleLcdGrid, toggleScanlines, setNdsCore,
    wasmStates, cheats, addCheat, toggleCheat, removeCheat,
    showKeybindsPanel, setShowKeybindsPanel,
    biosCoresConfigured, uploadBiosFiles,
  } = useAppStore();

  const [section, setSection] = useState<Section>('game');
  const [cheatCode, setCheatCode] = useState('');
  const [cheatDesc, setCheatDesc] = useState('');
  const [biosBusy, setBiosBusy] = useState(false);

  // Never leave the key-capture panel open behind a closed menu
  useEffect(() => {
    if (!open && showKeybindsPanel) setShowKeybindsPanel(false);
  }, [open, showKeybindsPanel, setShowKeybindsPanel]);

  useEffect(() => {
    if (section !== 'controls' && showKeybindsPanel) setShowKeybindsPanel(false);
  }, [section, showKeybindsPanel, setShowKeybindsPanel]);

  if (!open) return null;

  const isNds = activeCoreId === 'melonds' || activeCoreId === 'desmume2015';

  const handleBios = async (files: FileList | null) => {
    if (!files || files.length === 0 || !activeCoreId) return;
    setBiosBusy(true);
    try { await uploadBiosFiles(activeCoreId, Array.from(files)); } finally { setBiosBusy(false); }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-label="Game menu"
    >
      <div className="w-full sm:max-w-2xl max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-slate-dark border border-slate-border shadow-2xl">
        {/* Header */}
        <div className="flex items-center gap-3 p-4 border-b border-slate-border shrink-0">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-mono text-slate-muted uppercase tracking-wider">Paused</p>
            <h2 className="text-base font-bold text-white truncate">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-2 px-5 py-3 rounded-xl bg-gba-indigo text-white text-sm font-semibold hover:bg-gba-indigo/90"
          >
            <Play className="w-4 h-4" /> Resume
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="p-3 rounded-xl text-slate-muted hover:text-white hover:bg-slate-mid"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section tabs */}
        <div className="flex gap-1 p-2 overflow-x-auto shrink-0 border-b border-slate-border">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSection(s.id)}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                section === s.id ? 'bg-slate-mid text-white' : 'text-slate-muted hover:text-white'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto min-h-0">
          {section === 'game' && (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              <Tile icon={RotateCcw} label="Reset" onClick={() => { onReset(); onClose(); }} disabled={!wasmReady} />
              <Tile icon={Camera} label="Screenshot" onClick={onScreenshot} disabled={!wasmReady} />
              <Tile icon={Zap} label={`Speed ${emulator.speed}x`} onClick={onToggleSpeed} active={emulator.speed > 1} disabled={!wasmReady} />
              <Tile icon={emulator.muted ? VolumeX : Volume2} label={emulator.muted ? 'Muted' : 'Sound on'} onClick={onToggleMute} active={!emulator.muted} />
              <Tile icon={isFullscreen ? Minimize2 : Maximize2} label="Fullscreen" onClick={onFullscreen} active={isFullscreen} />
              <Tile icon={Download} label="Export .sav" onClick={onExportSram} disabled={!wasmReady} />
              <Tile icon={FolderOpen} label="Quit to library" onClick={onQuit} danger />
            </div>
          )}

          {section === 'states' && (
            <div className="grid grid-cols-2 gap-3">
              {[1, 2, 3, 4].map((slot) => {
                const st = wasmStates[slot];
                return (
                  <div key={slot} className="p-3 rounded-2xl bg-obsidian border border-slate-border">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-mono font-semibold text-white">Slot {slot}</span>
                      <span className={`text-[10px] font-mono ${st ? 'text-emerald-accent' : 'text-slate-muted'}`}>
                        {st ? new Date(st.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Empty'}
                      </span>
                    </div>
                    <div className="aspect-[3/2] mb-2 rounded-lg bg-black border border-slate-border overflow-hidden flex items-center justify-center">
                      {st?.thumbnailUrl
                        ? <img src={st.thumbnailUrl} alt={`Slot ${slot} preview`} className="w-full h-full object-cover" />
                        : <Save className="w-5 h-5 text-slate-border" />}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onSaveSlot(slot)}
                        disabled={!wasmReady}
                        className="py-2.5 rounded-xl bg-slate-mid hover:bg-slate-border text-xs font-semibold text-white disabled:opacity-35"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => { onLoadSlot(slot); onClose(); }}
                        disabled={!st || !wasmReady}
                        className="py-2.5 rounded-xl bg-gba-indigo/25 hover:bg-gba-indigo/40 text-xs font-semibold text-gba-indigo disabled:opacity-35"
                      >
                        Load
                      </button>
                    </div>
                  </div>
                );
              })}
              <p className="col-span-2 text-[11px] text-slate-muted">
                Save states live in this session. Your in-game saves (battery/SRAM) are stored in the browser automatically every 15 seconds.
              </p>
            </div>
          )}

          {section === 'display' && (
            <div>
              <Row label="On-screen controls" hint="Touch pad over the game">
                <Switch on={showPad} onChange={setShowPad} label="On-screen controls" />
              </Row>
              <Row label="Control opacity" hint={`${Math.round(padOpacity * 100)}%`}>
                <input
                  type="range" min={0.2} max={1} step={0.05} value={padOpacity}
                  onChange={(e) => setPadOpacity(Number(e.target.value))}
                  aria-label="Control opacity"
                  className="w-40 accent-gba-indigo"
                />
              </Row>
              <Row label="Haptic feedback" hint="Vibrate on button press (phones)">
                <Switch on={haptics} onChange={setHaptics} label="Haptic feedback" />
              </Row>
              <Row label="LCD grid" hint="Pixel-grid handheld look">
                <button type="button" onClick={toggleLcdGrid} aria-label="Toggle LCD grid"
                  className={`p-2.5 rounded-xl border ${emulator.lcdGrid ? 'bg-gba-indigo/25 border-gba-indigo/60 text-white' : 'border-slate-border text-slate-muted'}`}>
                  <Grid3X3 className="w-4 h-4" />
                </button>
              </Row>
              <Row label="Scanlines" hint="CRT look">
                <button type="button" onClick={toggleScanlines} aria-label="Toggle scanlines"
                  className={`p-2.5 rounded-xl border ${emulator.scanlines ? 'bg-gba-indigo/25 border-gba-indigo/60 text-white' : 'border-slate-border text-slate-muted'}`}>
                  <ScanLine className="w-4 h-4" />
                </button>
              </Row>

              {isNds && (
                <>
                  <Row label="DS core" hint="Restarts the game when changed">
                    <select
                      value={emulator.selectedNdsCore}
                      onChange={(e) => setNdsCore(e.target.value as 'melonds' | 'desmume2015')}
                      className="bg-obsidian border border-slate-border rounded-lg px-3 py-2 text-xs text-white"
                    >
                      <option value="melonds">melonDS</option>
                      <option value="desmume2015">DeSmuME</option>
                    </select>
                  </Row>
                  <Row
                    label="BIOS / firmware"
                    hint={activeCoreId && biosCoresConfigured.includes(activeCoreId)
                      ? 'Saved for this core'
                      : 'Optional: your own bios7.bin, bios9.bin, firmware.bin'}
                  >
                    <>
                      <button
                        type="button"
                        onClick={() => document.getElementById('menu-bios-picker')?.click()}
                        disabled={biosBusy}
                        className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-slate-mid text-white hover:bg-slate-border disabled:opacity-40"
                      >
                        {biosBusy ? <Cpu className="w-3.5 h-3.5 animate-pulse" /> : <Upload className="w-3.5 h-3.5" />}
                        Upload
                      </button>
                      <input
                        id="menu-bios-picker" type="file" multiple accept=".bin,.rom,.img" className="hidden"
                        onChange={(e) => { handleBios(e.target.files); e.target.value = ''; }}
                      />
                    </>
                  </Row>
                </>
              )}
            </div>
          )}

          {section === 'cheats' && (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text" value={cheatDesc} onChange={(e) => setCheatDesc(e.target.value)}
                  placeholder="Name (e.g. Rare Candy)"
                  className="flex-1 px-3 py-2.5 rounded-xl bg-obsidian border border-slate-border text-xs text-white focus:outline-none focus:border-gba-indigo"
                />
                <input
                  type="text" value={cheatCode} onChange={(e) => setCheatCode(e.target.value)}
                  placeholder="Code (e.g. 82025840 0044)"
                  className="flex-1 px-3 py-2.5 rounded-xl bg-obsidian border border-slate-border text-xs font-mono text-white focus:outline-none focus:border-gba-indigo"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!cheatCode.trim()) return;
                    addCheat(cheatCode, cheatDesc);
                    setCheatCode(''); setCheatDesc('');
                  }}
                  className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gba-indigo text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>

              {cheats.length === 0 ? (
                <p className="text-xs text-slate-muted py-4 text-center">No cheats yet. GameShark, Action Replay and raw codes are supported.</p>
              ) : (
                <div className="space-y-2">
                  {cheats.map((c) => (
                    <div key={c.id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-obsidian border border-slate-border">
                      <label className="flex items-center gap-3 cursor-pointer min-w-0 flex-1">
                        <input type="checkbox" checked={c.enabled} onChange={() => toggleCheat(c.id)} className="accent-gba-indigo w-4 h-4" />
                        <span className="min-w-0">
                          <span className="block text-xs font-medium text-white truncate">{c.description}</span>
                          <span className="block text-[11px] font-mono text-slate-muted truncate">{c.code}</span>
                        </span>
                      </label>
                      <button type="button" onClick={() => removeCheat(c.id)} aria-label={`Remove ${c.description}`}
                        className="p-2 text-slate-muted hover:text-red-400">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={onApplyCheats}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-accent/15 text-emerald-accent border border-emerald-accent/30 text-sm font-semibold hover:bg-emerald-accent/25"
              >
                <Code2 className="w-4 h-4" /> Apply enabled cheats
              </button>
            </div>
          )}

          {section === 'controls' && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-obsidian border border-slate-border text-xs text-slate-muted leading-relaxed">
                <p className="text-white font-semibold mb-1">Ways to play</p>
                <p>Touch: use the on-screen pad (slide your thumb across the D-pad for diagonals).</p>
                <p>Keyboard: arrows to move, Z = A, X = B, Enter = Start, Shift = Select, Esc = this menu.</p>
                <p>Controller: plug in or pair a gamepad and press any button.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowKeybindsPanel(!showKeybindsPanel)}
                className={`w-full flex items-center justify-center gap-2 py-3 rounded-xl border text-sm font-semibold ${
                  showKeybindsPanel ? 'bg-gba-indigo/25 border-gba-indigo/60 text-white' : 'bg-slate-mid border-slate-border text-white'
                }`}
              >
                <Keyboard className="w-4 h-4" /> {showKeybindsPanel ? 'Done remapping' : 'Remap keyboard'}
              </button>
              {showKeybindsPanel && <KeybindsPanel />}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
