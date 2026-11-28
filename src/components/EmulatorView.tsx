import { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import { Nostalgist } from 'nostalgist';
import {
  Monitor, Smartphone, Grid3X3, ScanLine, Zap, Volume2, VolumeX,
  Save, Disc, Upload, Play, Pause, RotateCcw, Camera, Maximize2,
  Minimize2, Code2, Plus, Trash2, Download, X, FolderOpen, Tv, Gamepad2, Keyboard, HandMetal, Cpu, Menu as MenuIcon
} from 'lucide-react';
import { useAppStore } from '../store';
import { HARDWARE_PROFILES } from '../data';
import { parseRomHeader, formatFileSize } from '../utils/rom-parser';
import { resolveCoreForRom, isWasmPlayableExtension, CORE_LABELS } from '../utils/emu-core';
import { saveRomSram, getRomSram } from '../utils/rom-library';
import { downloadBuffer } from '../utils/ips-patcher';
import { KeybindsPanel } from './KeybindsPanel';
import { VirtualController } from './play/VirtualController';
import { GameMenu } from './play/GameMenu';
import type { KeyAction, EmulatorCoreId } from '../types';

// Standard Gamepad API mapping (https://w3c.github.io/gamepad/#remapping) -> emulator button
const GAMEPAD_BUTTON_MAP: Record<number, KeyAction> = {
  0: 'a', 1: 'b', 4: 'l', 5: 'r', 8: 'select', 9: 'start',
  12: 'up', 13: 'down', 14: 'left', 15: 'right',
};
const GAMEPAD_AXIS_DEADZONE = 0.5;

export function EmulatorView() {
  const wasmCanvasRef = useRef<HTMLCanvasElement>(null);
  const viewportWrapRef = useRef<HTMLDivElement>(null);
  const nostalgistRef = useRef<Nostalgist | null>(null);

  const {
    emulator, cycleSpeed, toggleMute, toggleLcdGrid, toggleScanlines,
    toggleBezel, toggleTvMode, setPlaying, setNdsCore, toggleTouchScreen,
    activeHardware, setActiveHardware,
    libraryRoms, importRomToLibrary, bootFromLibrary, removeFromLibrary, refreshLibrary,
    loadedRom, setLoadedRom, pendingSram, setPendingSram,
    addSaveSlot, wasmStates, setWasmState,
    cheats, addCheat, toggleCheat, removeCheat,
    keyBindings, showKeybindsPanel, setShowKeybindsPanel,
    biosCoresConfigured, refreshBiosCores, uploadBiosFiles, loadBiosFilesForCore,
  } = useAppStore();

  const hw = HARDWARE_PROFILES.find((h) => h.id === activeHardware)!;

  const [wasmLoading, setWasmLoading] = useState(false);
  const [wasmReady, setWasmReady] = useState(false);
  const [wasmError, setWasmError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showCheats, setShowCheats] = useState(false);
  const [showPad, setShowPad] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(pointer: coarse)').matches : false,
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [padOpacity, setPadOpacity] = useState(0.75);
  const [haptics, setHaptics] = useState(true);
  const pausedByMenu = useRef(false);
  const [gamepadName, setGamepadName] = useState<string | null>(null);
  const [newCheatCode, setNewCheatCode] = useState('');
  const [newCheatDesc, setNewCheatDesc] = useState('');
  const [showBiosPanel, setShowBiosPanel] = useState(false);
  const [biosUploading, setBiosUploading] = useState(false);

  // Build reverse lookup: keyboard key → emulator button name (for game buttons only)
  const GAME_BUTTONS: KeyAction[] = ['up', 'down', 'left', 'right', 'a', 'b', 'l', 'r', 'start', 'select'];
  const keyToButton = useMemo(() => {
    const map = new Map<string, string>();
    for (const action of GAME_BUTTONS) {
      map.set(keyBindings[action].toLowerCase(), action);
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyBindings]);

  // PC keyboard → emulator input + shortcut handling
  useEffect(() => {
    // Don't capture keys while the keybinds panel is listening for remaps
    if (showKeybindsPanel) return;

    const heldKeys = new Set<string>();

    const onKeyDown = (e: KeyboardEvent) => {
      // Ignore keys when typing in input/textarea
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = e.key.toLowerCase();

      // Esc opens/closes the in-game menu
      if (e.key === 'Escape') { e.preventDefault(); setMenuOpen((o) => !o); return; }

      if (heldKeys.has(key)) return; // repeat guard
      heldKeys.add(key);

      // Game buttons → pressDown via Nostalgist
      const btn = keyToButton.get(key);
      if (btn && wasmReady && nostalgistRef.current) {
        e.preventDefault();
        nostalgistRef.current.pressDown(btn);
        return;
      }

      // Shortcut keys
      if (e.key === keyBindings.fastForward) { e.preventDefault(); handleCycleSpeed(); }
      else if (e.key === keyBindings.saveState) { e.preventDefault(); handleSaveSlot(1); }
      else if (e.key === keyBindings.loadState) { e.preventDefault(); handleLoadSlot(1); }
      else if (e.key === keyBindings.screenshot) { e.preventDefault(); handleScreenshot(); }
      else if (e.key.toLowerCase() === keyBindings.pauseResume.toLowerCase()) { e.preventDefault(); handlePauseResume(); }
      else if (e.key.toLowerCase() === keyBindings.mute.toLowerCase()) { e.preventDefault(); handleToggleMute(); }
      else if (e.key === keyBindings.reset) { e.preventDefault(); handleRestart(); }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = e.key.toLowerCase();
      heldKeys.delete(key);

      const btn = keyToButton.get(key);
      if (btn && wasmReady && nostalgistRef.current) {
        e.preventDefault();
        nostalgistRef.current.pressUp(btn);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyToButton, keyBindings, wasmReady, showKeybindsPanel]);

  // Pause while the in-game menu is open; resume afterwards (unless the player paused manually)
  useEffect(() => {
    const n = nostalgistRef.current;
    if (!wasmReady || !n) return;
    if (menuOpen) {
      if (useAppStore.getState().emulator.isPlaying) {
        n.pause();
        setPlaying(false);
        pausedByMenu.current = true;
      }
    } else if (pausedByMenu.current) {
      n.resume();
      setPlaying(true);
      pausedByMenu.current = false;
    }
  }, [menuOpen, wasmReady, setPlaying]);

  // Switching apps/tabs opens the menu (and so pauses) instead of letting the game run unattended
  useEffect(() => {
    const onHide = () => { if (document.hidden && useAppStore.getState().loadedRom) setMenuOpen(true); };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  // Close the menu whenever the ROM is ejected
  useEffect(() => { if (!loadedRom) setMenuOpen(false); }, [loadedRom]);

  useEffect(() => {
    refreshBiosCores();
  }, [refreshBiosCores]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? null : t)), 2800);
  }, []);

  const handleBiosUpload = async (core: EmulatorCoreId | null, files: FileList | null) => {
    if (!core || !files || files.length === 0) return;
    setBiosUploading(true);
    try {
      await uploadBiosFiles(core, Array.from(files));
      showToast(`Saved ${files.length} BIOS/firmware file(s) for ${CORE_LABELS[core].name}`);
    } finally {
      setBiosUploading(false);
    }
  };

  // Gamepad polling — USB/Bluetooth controllers were detected but never actually read.
  // The Gamepad API has no "connected" event per button, so we poll every frame while a ROM is live.
  useEffect(() => {
    if (!wasmReady) return;
    let rafId: number;
    const heldButtons = new Set<KeyAction>();
    const heldAxisDirs = new Set<KeyAction>();

    const poll = () => {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = pads[0];
      if (pad && nostalgistRef.current) {
        for (const [idxStr, action] of Object.entries(GAMEPAD_BUTTON_MAP)) {
          const idx = Number(idxStr);
          const pressed = pad.buttons[idx]?.pressed ?? false;
          if (pressed && !heldButtons.has(action)) {
            heldButtons.add(action);
            nostalgistRef.current.pressDown(action);
          } else if (!pressed && heldButtons.has(action)) {
            heldButtons.delete(action);
            nostalgistRef.current.pressUp(action);
          }
        }

        // Left stick as a D-pad fallback for controllers that don't report the d-pad as buttons 12-15
        const [x = 0, y = 0] = pad.axes;
        const axisState: Record<KeyAction, boolean> = {
          left: x < -GAMEPAD_AXIS_DEADZONE,
          right: x > GAMEPAD_AXIS_DEADZONE,
          up: y < -GAMEPAD_AXIS_DEADZONE,
          down: y > GAMEPAD_AXIS_DEADZONE,
        } as Record<KeyAction, boolean>;
        (['left', 'right', 'up', 'down'] as KeyAction[]).forEach((dir) => {
          const active = axisState[dir];
          if (active && !heldAxisDirs.has(dir)) {
            heldAxisDirs.add(dir);
            if (!heldButtons.has(dir)) nostalgistRef.current!.pressDown(dir);
          } else if (!active && heldAxisDirs.has(dir)) {
            heldAxisDirs.delete(dir);
            if (!heldButtons.has(dir)) nostalgistRef.current!.pressUp(dir);
          }
        });
      }
      rafId = requestAnimationFrame(poll);
    };

    rafId = requestAnimationFrame(poll);
    return () => {
      cancelAnimationFrame(rafId);
      if (nostalgistRef.current) {
        [...heldButtons, ...heldAxisDirs].forEach((a) => {
          try { nostalgistRef.current!.pressUp(a); } catch { /* ignore */ }
        });
      }
    };
  }, [wasmReady]);

  const isRealRomPlayable = Boolean(loadedRom && isWasmPlayableExtension(loadedRom.file.name));
  const activeCoreId = useMemo(
    () => resolveCoreForRom(activeHardware, loadedRom?.file.name, emulator.selectedNdsCore),
    [activeHardware, loadedRom, emulator.selectedNdsCore],
  );

  // Sync auto-SRAM helper
  const syncSramToDb = useCallback(async () => {
    if (!nostalgistRef.current || !loadedRom?.id) return;
    try {
      const blob = await nostalgistRef.current.saveSRAM();
      if (blob && blob.size > 0) {
        const buf = await blob.arrayBuffer();
        await saveRomSram(loadedRom.id, buf);
      }
    } catch {
      /* ignore if core doesn't support SRAM yet */
    }
  }, [loadedRom?.id]);

  // Launch Nostalgist WASM Core when a ROM is loaded
  useEffect(() => {
    let cancelled = false;
    let sramInterval: number | undefined;

    async function bootWasm() {
      if (nostalgistRef.current) {
        try { nostalgistRef.current.exit({ removeCanvas: false }); } catch { /* ignore */ }
        nostalgistRef.current = null;
      }
      setWasmReady(false);
      setWasmError(null);

      if (!loadedRom || !isWasmPlayableExtension(loadedRom.file.name) || !wasmCanvasRef.current) {
        return;
      }

      const core = resolveCoreForRom(
        loadedRom.header?.hardware || activeHardware,
        loadedRom.file.name,
        emulator.selectedNdsCore,
      );
      if (!core) return;

      setWasmLoading(true);
      try {
        const romFile = loadedRom.patchedBuffer
          ? new File([loadedRom.patchedBuffer], loadedRom.file.name, { type: 'application/octet-stream' })
          : loadedRom.file;

        let sramToLoad = pendingSram || undefined;
        if (!sramToLoad && loadedRom.id) {
          sramToLoad = (await getRomSram(loadedRom.id)) || undefined;
        }

        const biosFiles = await loadBiosFilesForCore(core);

        const instance = await Nostalgist.launch({
          core,
          rom: romFile,
          sram: sramToLoad,
          bios: biosFiles.length > 0 ? biosFiles : undefined,
          element: wasmCanvasRef.current,
          size: { width: 720, height: core === 'melonds' || core === 'desmume2015' ? 630 : 480 },
          retroarchConfig: {
            audio_mute_enable: emulator.muted,
            fastforward_ratio: emulator.speed === 1 ? 0 : emulator.speed,
          },
        });

        if (cancelled) {
          try { instance.exit({ removeCanvas: false }); } catch { /* ignore */ }
          return;
        }

        nostalgistRef.current = instance;
        setWasmReady(true);
        setPlaying(true);
        showToast(`${CORE_LABELS[core].name} booted: ${loadedRom.file.name}`);

        // Auto-save SRAM to IndexedDB every 15 seconds
        if (loadedRom.id) {
          sramInterval = window.setInterval(async () => {
            if (!nostalgistRef.current || !loadedRom.id) return;
            try {
              const blob = await nostalgistRef.current.saveSRAM();
              if (blob && blob.size > 0) {
                await saveRomSram(loadedRom.id, await blob.arrayBuffer());
              }
            } catch { /* ignore */ }
          }, 15000);
        }
      } catch (err) {
        if (!cancelled) {
          setWasmError(`Core failed to boot: ${(err as Error).message}`);
        }
      } finally {
        if (!cancelled) setWasmLoading(false);
      }
    }

    bootWasm();

    return () => {
      cancelled = true;
      if (sramInterval) window.clearInterval(sramInterval);
      if (nostalgistRef.current) {
        try { nostalgistRef.current.exit({ removeCanvas: false }); } catch { /* ignore */ }
        nostalgistRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadedRom, emulator.selectedNdsCore]);

  // Gamepad detection
  useEffect(() => {
    const syncPads = () => {
      const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
      setGamepadName(pads.length > 0 ? pads[0]!.id.split('(')[0].trim() : null);
    };
    syncPads();
    window.addEventListener('gamepadconnected', syncPads);
    window.addEventListener('gamepaddisconnected', syncPads);
    return () => {
      window.removeEventListener('gamepadconnected', syncPads);
      window.removeEventListener('gamepaddisconnected', syncPads);
    };
  }, []);

  // Import one or many ROMs into persistent IndexedDB library (and boot first if none running)
  const handleFilesSelected = useCallback(async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;

    let firstBootRom: { id: string; file: File; buffer: ArrayBuffer; header: ReturnType<typeof parseRomHeader> } | null = null;
    let importedCount = 0;

    for (const file of list) {
      const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
      if (ext === '.sav' || ext === '.srm') {
        setPendingSram(file);
        showToast(`Battery save ${file.name} queued — boot your matching ROM!`);
        continue;
      }
      if (!isWasmPlayableExtension(file.name)) {
        showToast(`Skipped ${file.name} (supported: .gba, .gb, .gbc, .nds)`);
        continue;
      }

      const buffer = await file.arrayBuffer();
      const header = parseRomHeader(buffer, file.name);
      const meta = await importRomToLibrary(file, buffer, header);
      importedCount++;

      if (!firstBootRom) {
        firstBootRom = { id: meta.id, file, buffer, header };
      }
    }

    if (firstBootRom && (!loadedRom || list.length === 1)) {
      if (firstBootRom.header?.hardware) {
        setActiveHardware(firstBootRom.header.hardware);
      }
      setLoadedRom({
        id: firstBootRom.id,
        file: firstBootRom.file,
        buffer: firstBootRom.buffer,
        header: firstBootRom.header,
      });
    } else if (importedCount > 0) {
      showToast(`Added ${importedCount} ROM(s) to Quick Play Library`);
    }
  }, [importRomToLibrary, loadedRom, setActiveHardware, setLoadedRom, setPendingSram, showToast]);

  const handleEject = async () => {
    await syncSramToDb();
    await refreshLibrary();
    setLoadedRom(null);
  };

  const handlePauseResume = () => {
    if (!wasmReady || !nostalgistRef.current) return;
    if (emulator.isPlaying) { nostalgistRef.current.pause(); setPlaying(false); }
    else { nostalgistRef.current.resume(); setPlaying(true); }
  };

  const handleRestart = () => {
    if (!wasmReady || !nostalgistRef.current) return;
    nostalgistRef.current.restart();
    showToast('Core restarted');
  };

  const handleCycleSpeed = () => {
    cycleSpeed();
    if (wasmReady && nostalgistRef.current) {
      nostalgistRef.current.sendCommand('FAST_FORWARD');
    }
  };

  const handleToggleMute = () => {
    toggleMute();
    if (wasmReady && nostalgistRef.current) {
      nostalgistRef.current.sendCommand('MUTE');
    }
  };

  const handleSaveSlot = async (slotIndex: number) => {
    if (!wasmReady || !nostalgistRef.current) return;
    try {
      const { state, thumbnail } = await nostalgistRef.current.saveState();
      const thumbnailUrl = thumbnail ? URL.createObjectURL(thumbnail) : undefined;
      setWasmState(slotIndex, {
        slotIndex,
        romTitle: loadedRom?.header?.title || loadedRom?.file.name || 'ROM',
        timestamp: Date.now(),
        stateBlob: state,
        thumbnailUrl,
      });
      await syncSramToDb();
      showToast(`Saved State Slot ${slotIndex}`);
    } catch (e) {
      showToast(`Save state failed: ${(e as Error).message}`);
    }
  };

  const handleLoadSlot = async (slotIndex: number) => {
    const saved = wasmStates[slotIndex];
    if (wasmReady && nostalgistRef.current && saved) {
      try {
        await nostalgistRef.current.loadState(saved.stateBlob);
        showToast(`Loaded State Slot ${slotIndex}`);
      } catch (e) {
        showToast(`Load state failed: ${(e as Error).message}`);
      }
    }
  };

  const handleExportSram = async () => {
    if (!wasmReady || !nostalgistRef.current) return;
    try {
      const blob = await nostalgistRef.current.saveSRAM();
      const buf = await blob.arrayBuffer();
      if (loadedRom?.id) {
        await saveRomSram(loadedRom.id, buf);
      }
      const baseName = (loadedRom?.file.name || 'pokemon').replace(/\.[^.]+$/, '');
      downloadBuffer(buf, `${baseName}.sav`);
      addSaveSlot({
        id: `${Date.now()}-sram`,
        romTitle: loadedRom?.header?.title || baseName,
        timestamp: Date.now(),
        data: buf,
        type: 'battery',
        format: '.sav',
      });
      showToast(`Exported ${baseName}.sav (${formatFileSize(buf.byteLength)})`);
    } catch (e) {
      showToast(`SRAM export failed: ${(e as Error).message}`);
    }
  };

  const handleScreenshot = async () => {
    if (!wasmReady || !nostalgistRef.current) return;
    const blob = await nostalgistRef.current.screenshot();
    const buf = await blob.arrayBuffer();
    downloadBuffer(buf, `pokedeck_${Date.now()}.png`);
    showToast('Screenshot saved!');
  };

  const handleApplyCheats = () => {
    const enabled = cheats.filter((c) => c.enabled);
    if (wasmReady && nostalgistRef.current) {
      const ok = nostalgistRef.current.setCheats(
        enabled.map((c) => ({ code: c.code, description: c.description })),
      );
      showToast(ok ? `Applied ${enabled.length} cheat(s) to core` : 'Core does not support cheats');
    } else {
      showToast('Cheats queued — boot a ROM to apply');
    }
  };

  const toggleFullscreen = () => {
    if (!viewportWrapRef.current) return;
    if (!document.fullscreenElement) {
      viewportWrapRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const handleButtonDown = (btn: string) => {
    if (wasmReady && nostalgistRef.current) {
      nostalgistRef.current.pressDown(btn);
    }
  };

  const handleButtonUp = (btn: string) => {
    if (wasmReady && nostalgistRef.current) {
      nostalgistRef.current.pressUp(btn);
    }
  };

  // ─── Immersive player (MyBoy / MyGBA style): big screen, touch pad, one-tap menu ───
  if (isRealRomPlayable) {
    const ratio = activeHardware === 'nds' ? 8 / 7 : 3 / 2;
    const romTitle = loadedRom?.header?.title || loadedRom?.file.name || 'Game';

    return (
      <div
        ref={viewportWrapRef}
        className="fixed inset-0 z-40 flex flex-col bg-black text-white select-none"
        style={{
          paddingTop: 'env(safe-area-inset-top)',
          paddingLeft: 'env(safe-area-inset-left)',
          paddingRight: 'env(safe-area-inset-right)',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        {/* Screen area: the canvas keeps its exact aspect ratio so DS touch input stays accurate */}
        <div
          className="relative flex-1 min-h-0 flex items-center justify-center touch-none"
          style={{ containerType: 'size' }}
        >
          <div
            className="relative bg-black overflow-hidden"
            style={{ width: `min(100cqw, calc(100cqh * ${ratio}))`, aspectRatio: String(ratio) }}
          >
            <canvas ref={wasmCanvasRef} className="block w-full h-full" />

            {wasmLoading && (
              <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center gap-2 z-20 p-4 text-center">
                <div className="w-8 h-8 border-2 border-gba-indigo border-t-white rounded-full animate-spin" />
                <p className="text-sm font-medium text-white">Starting game…</p>
                <p className="text-[11px] text-slate-muted">The first launch downloads the emulator core</p>
              </div>
            )}

            {wasmError && (
              <div className="absolute inset-0 bg-black/95 flex flex-col items-center justify-center p-6 text-center z-20">
                <p className="text-sm font-semibold text-red-400 mb-1">Couldn't start the game</p>
                <p className="text-xs text-slate-muted mb-4">{wasmError}</p>
                <button
                  onClick={() => setLoadedRom(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-mid text-xs font-semibold text-white border border-slate-border"
                >
                  Back to library
                </button>
              </div>
            )}

            {emulator.lcdGrid && <div className="absolute inset-0 lcd-grid z-10 pointer-events-none" />}
            {emulator.scanlines && <div className="absolute inset-0 scanlines z-10 pointer-events-none" />}
          </div>

          {/* Menu button */}
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open game menu (Esc)"
            className="absolute top-2 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-4 py-2.5 rounded-full bg-black/55 border border-white/25 text-xs font-semibold backdrop-blur-sm opacity-70 hover:opacity-100 active:scale-95 transition-opacity"
          >
            <MenuIcon className="w-4 h-4" />
            Menu
            {!emulator.isPlaying && <span className="text-amber-300 font-mono">PAUSED</span>}
          </button>

          {gamepadName && (
            <div className="absolute top-2 right-2 z-30 hidden sm:flex items-center gap-1 px-2 py-1 rounded-full bg-black/55 border border-white/20 text-[10px] text-white/80 pointer-events-none">
              <Gamepad2 className="w-3 h-3" /> {gamepadName}
            </div>
          )}

          {toast && (
            <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 max-w-[90%] px-4 py-2 rounded-xl bg-black/75 border border-white/20 text-xs font-medium text-white pointer-events-none">
              {toast}
            </div>
          )}
        </div>

        {/* Touch controls: below the screen in portrait, floating over it in landscape */}
        {showPad && (
          <div className="shrink-0 h-[clamp(260px,42dvh,380px)] landscape:absolute landscape:inset-0 landscape:h-auto landscape:pointer-events-none z-20 touch-none">
            <VirtualController
              onDown={handleButtonDown}
              onUp={handleButtonUp}
              opacity={padOpacity}
              haptics={haptics}
              speed={emulator.speed}
              onToggleSpeed={handleCycleSpeed}
            />
          </div>
        )}

        <GameMenu
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          title={romTitle}
          wasmReady={wasmReady}
          activeCoreId={activeCoreId}
          isFullscreen={isFullscreen}
          showPad={showPad}
          setShowPad={setShowPad}
          padOpacity={padOpacity}
          setPadOpacity={setPadOpacity}
          haptics={haptics}
          setHaptics={setHaptics}
          onSaveSlot={handleSaveSlot}
          onLoadSlot={handleLoadSlot}
          onScreenshot={handleScreenshot}
          onReset={handleRestart}
          onToggleSpeed={handleCycleSpeed}
          onToggleMute={handleToggleMute}
          onFullscreen={toggleFullscreen}
          onExportSram={handleExportSram}
          onApplyCheats={handleApplyCheats}
          onQuit={async () => { setMenuOpen(false); await handleEject(); }}
        />
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-4">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-xl font-bold text-white tracking-tight truncate">
              {loadedRom ? (loadedRom.header?.title || loadedRom.file.name) : 'Quick Play & Emulator'}
            </h2>
            {wasmReady && activeCoreId && (
              <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-emerald-accent/15 text-emerald-accent border border-emerald-accent/30">
                {CORE_LABELS[activeCoreId].name}
              </span>
            )}
            {gamepadName && (
              <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-gba-indigo/15 text-gba-indigo border border-gba-indigo/30 flex items-center gap-1">
                <Gamepad2 className="w-3 h-3" />
                {gamepadName}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-muted mt-1">
            {wasmReady && activeCoreId
              ? `${CORE_LABELS[activeCoreId].desc} · ${formatFileSize(loadedRom!.file.size)} · Auto-SRAM active`
              : `${hw.fullName} (${hw.generations}) · Import your .gba, .gb, .gbc, or .nds ROMs once to save them permanently`}
          </p>
        </div>

        {/* Primary ROM Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => document.getElementById('emu-rom-picker')?.click()}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-gba-indigo text-white hover:bg-gba-indigo/90 transition-colors"
          >
            <FolderOpen className="w-4 h-4" />
            Import ROM(s)
          </button>
          <input
            id="emu-rom-picker"
            type="file"
            multiple
            accept=".gba,.agb,.gb,.gbc,.nds,.sav,.srm"
            onChange={(e) => { if (e.target.files) handleFilesSelected(e.target.files); e.target.value = ''; }}
            className="hidden"
          />
          {loadedRom && (
            <button
              onClick={handleEject}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-dark border border-slate-border text-red-400 hover:bg-red-950/40 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              Eject
            </button>
          )}
        </div>
      </div>

      {/* Grouped Command Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-xl bg-slate-dark border border-slate-border">
        <div className="flex flex-wrap items-center gap-1">
          <CtrlBtn icon={emulator.isPlaying ? Pause : Play} label={emulator.isPlaying ? 'Pause' : 'Play'} active={!emulator.isPlaying} onClick={handlePauseResume} />
          <CtrlBtn icon={RotateCcw} label="Reset" active={false} onClick={handleRestart} />
          <CtrlBtn icon={Zap} label={`${emulator.speed}x`} active={emulator.speed > 1} onClick={handleCycleSpeed} />
          <CtrlBtn icon={emulator.muted ? VolumeX : Volume2} label={emulator.muted ? 'Muted' : 'Audio'} active={!emulator.muted} onClick={handleToggleMute} />
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <CtrlBtn icon={Code2} label={`Cheats${cheats.length ? ` (${cheats.filter((c) => c.enabled).length})` : ''}`} active={showCheats} onClick={() => setShowCheats(!showCheats)} />
          <CtrlBtn icon={Camera} label="Snap" active={false} onClick={handleScreenshot} />
          <CtrlBtn icon={emulator.bezelMode ? Smartphone : Monitor} label={emulator.bezelMode ? 'Bezel' : 'Clean'} active={emulator.bezelMode} onClick={toggleBezel} />
          <CtrlBtn icon={Grid3X3} label="LCD" active={emulator.lcdGrid} onClick={toggleLcdGrid} />
          <CtrlBtn icon={ScanLine} label="Scanlines" active={emulator.scanlines} onClick={toggleScanlines} />
          <CtrlBtn icon={Smartphone} label="Pad" active={showPad && !emulator.tvMode} onClick={() => setShowPad((p) => !p)} />
          <CtrlBtn icon={Tv} label="TV" active={emulator.tvMode} onClick={toggleTvMode} />
          <CtrlBtn icon={Keyboard} label="Keys" active={showKeybindsPanel} onClick={() => setShowKeybindsPanel(!showKeybindsPanel)} />
          {activeHardware === 'nds' && (
            <CtrlBtn icon={HandMetal} label="Touch" active={emulator.touchScreenVisible} onClick={toggleTouchScreen} />
          )}
          {(activeHardware === 'nds') && (
            <CtrlBtn
              icon={Cpu}
              label={`BIOS${activeCoreId && biosCoresConfigured.includes(activeCoreId) ? ' ✓' : ''}`}
              active={showBiosPanel}
              onClick={() => setShowBiosPanel((v) => !v)}
            />
          )}
          <CtrlBtn icon={isFullscreen ? Minimize2 : Maximize2} label="Full" active={isFullscreen} onClick={toggleFullscreen} />
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-950/60 border border-emerald-700/40 text-xs font-medium text-emerald-300 flex items-center justify-between">
          <span>{toast}</span>
          <button onClick={() => setToast(null)} className="text-emerald-400 hover:text-white"><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {/* Cheats Drawer */}
      {showCheats && (
        <div className="p-4 rounded-xl bg-slate-dark border border-slate-border">
          <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Code2 className="w-4 h-4 text-gba-violet" />
              Cheat Engine (GameShark / Action Replay / Raw)
            </h3>
            <div className="flex items-center gap-2">
              <button
                onClick={handleApplyCheats}
                className="px-3 py-1.5 rounded-lg bg-emerald-accent/15 text-emerald-accent border border-emerald-accent/30 text-xs font-medium hover:bg-emerald-accent/25"
              >
                Apply Enabled Cheats
              </button>
              <button onClick={() => setShowCheats(false)} className="text-slate-muted hover:text-white p-1">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 mb-3">
            <input
              type="text"
              value={newCheatDesc}
              onChange={(e) => setNewCheatDesc(e.target.value)}
              placeholder="Description (e.g. Rare Candy)"
              className="px-3 py-2 rounded-lg bg-obsidian border border-slate-border text-xs text-white focus:outline-none focus:border-gba-indigo flex-1"
            />
            <input
              type="text"
              value={newCheatCode}
              onChange={(e) => setNewCheatCode(e.target.value)}
              placeholder="Code (e.g. 82025840 0044)"
              className="px-3 py-2 rounded-lg bg-obsidian border border-slate-border text-xs font-mono text-white focus:outline-none focus:border-gba-indigo flex-1"
            />
            <button
              onClick={() => {
                if (!newCheatCode.trim()) return;
                addCheat(newCheatCode, newCheatDesc);
                setNewCheatCode('');
                setNewCheatDesc('');
              }}
              className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-gba-indigo text-white text-xs font-medium hover:bg-gba-indigo/90"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>

          {cheats.length === 0 ? (
            <p className="text-xs text-slate-muted">No cheats added yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {cheats.map((c) => (
                <div key={c.id} className="flex items-center justify-between p-2.5 rounded-lg bg-obsidian border border-slate-border">
                  <label className="flex items-center gap-2.5 cursor-pointer min-w-0">
                    <input type="checkbox" checked={c.enabled} onChange={() => toggleCheat(c.id)} className="accent-gba-indigo" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-white truncate">{c.description}</p>
                      <p className="text-[11px] font-mono text-slate-muted truncate">{c.code}</p>
                    </div>
                  </label>
                  <button onClick={() => removeCheat(c.id)} className="text-slate-muted hover:text-red-400 p-1">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Keybinds Panel */}
      {showKeybindsPanel && <KeybindsPanel />}

      {/* BIOS / Firmware Panel — melonDS/DeSmuME need real bios7.bin, bios9.bin, firmware.bin for full compatibility */}
      {showBiosPanel && (
        <div className="p-4 rounded-xl bg-slate-dark border border-slate-border">
          <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Cpu className="w-4 h-4 text-gba-indigo" />
              BIOS / Firmware — {activeCoreId ? CORE_LABELS[activeCoreId].name : 'Select a core'}
            </h3>
            <button onClick={() => setShowBiosPanel(false)} className="text-slate-muted hover:text-white p-1">
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-slate-muted mb-3">
            melonDS and DeSmuME need your own <span className="font-mono text-slate-300">bios7.bin</span>,{' '}
            <span className="font-mono text-slate-300">bios9.bin</span>, and{' '}
            <span className="font-mono text-slate-300">firmware.bin</span> dumped from real hardware for full
            compatibility. Most games boot without them, but some will fail or behave incorrectly. PokéDeck never
            ships or downloads BIOS files — upload your own, stored only in your browser.
          </p>
          <div className="flex items-center gap-3 flex-wrap">
            <button
              onClick={() => document.getElementById('bios-picker')?.click()}
              disabled={!activeCoreId || biosUploading}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-gba-indigo text-white hover:bg-gba-indigo/90 disabled:opacity-40 transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              {biosUploading ? 'Saving...' : 'Upload BIOS/Firmware Files'}
            </button>
            <input
              id="bios-picker"
              type="file"
              multiple
              accept=".bin,.rom,.img"
              onChange={(e) => { handleBiosUpload(activeCoreId, e.target.files); e.target.value = ''; }}
              className="hidden"
            />
            {activeCoreId && biosCoresConfigured.includes(activeCoreId) && (
              <span className="text-[11px] font-mono text-emerald-accent">✓ BIOS files saved for this core</span>
            )}
          </div>
        </div>
      )}

      {/* Main Stage + Right Dock */}
      <div className={`grid grid-cols-1 gap-5 items-start ${showPad && !emulator.tvMode && isRealRomPlayable ? 'xl:grid-cols-[minmax(0,1fr)_272px]' : ''}`}>
        {/* Stage */}
        <div
          ref={viewportWrapRef}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            if (e.dataTransfer.files.length > 0) handleFilesSelected(e.dataTransfer.files);
          }}
          className={`w-full rounded-2xl transition-colors ${dragOver ? 'ring-2 ring-gba-indigo bg-gba-indigo/10' : ''}`}
        >
          {isRealRomPlayable ? (
            /* Live WASM Emulator Shell */
            <div
              className={`w-full transition-all ${
                emulator.bezelMode
                  ? activeHardware === 'switch'
                    ? 'px-6 sm:px-10 py-4 rounded-3xl'
                    : 'p-3 sm:p-4 rounded-2xl'
                  : 'p-1 rounded-xl'
              }`}
              style={
                emulator.bezelMode
                  ? { backgroundColor: '#151c28', border: `1px solid ${hw.color}55` }
                  : { backgroundColor: '#0a0e14', border: '1px solid #263144' }
              }
            >
              {emulator.bezelMode && (
                <div className="flex items-center justify-between mb-3 px-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[11px] font-mono font-semibold text-slate-200 uppercase tracking-wider">
                      {hw.name}
                    </span>
                    <span className="text-[11px] font-mono text-slate-muted truncate">
                      {activeCoreId ? CORE_LABELS[activeCoreId].name : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {activeHardware === 'nds' && (
                      <select
                        value={emulator.selectedNdsCore}
                        onChange={(e) => setNdsCore(e.target.value as 'melonds' | 'desmume2015')}
                        className="bg-obsidian border border-slate-border rounded px-1.5 py-0.5 text-[10px] font-mono text-slate-muted"
                      >
                        <option value="melonds">melonDS</option>
                        <option value="desmume2015">DeSmuME</option>
                      </select>
                    )}
                    <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 rounded-full bg-emerald-accent animate-pulse-soft" />
                      <span className="text-[10px] font-mono text-emerald-accent">LIVE</span>
                    </div>
                  </div>
                </div>
              )}

              <div
                className={`relative w-full bg-black rounded-lg overflow-hidden border border-black flex items-center justify-center ${
                  activeHardware === 'nds' ? 'aspect-[8/7]' : 'aspect-[3/2]'
                }`}
              >
                <canvas ref={wasmCanvasRef} className="block w-full h-full object-contain" />

                {wasmLoading && (
                  <div className="absolute inset-0 bg-obsidian/90 flex flex-col items-center justify-center gap-2 z-20 p-4 text-center">
                    <div className="w-7 h-7 border-2 border-gba-indigo border-t-white rounded-full animate-spin" />
                    <p className="text-xs font-medium text-white">Booting RetroArch WASM Core...</p>
                    <p className="text-[11px] text-slate-muted">Downloading core binary on first launch</p>
                  </div>
                )}

                {wasmError && (
                  <div className="absolute inset-0 bg-obsidian/95 flex flex-col items-center justify-center p-6 text-center z-20">
                    <p className="text-sm font-semibold text-red-400 mb-1">Core Launch Error</p>
                    <p className="text-xs text-slate-muted mb-3">{wasmError}</p>
                    <button
                      onClick={() => setLoadedRom(null)}
                      className="px-3 py-1.5 rounded-lg bg-slate-mid text-xs font-medium text-white border border-slate-border"
                    >
                      Back to Library
                    </button>
                  </div>
                )}

                {emulator.lcdGrid && <div className="absolute inset-0 lcd-grid z-10 pointer-events-none" />}
                {emulator.scanlines && <div className="absolute inset-0 scanlines z-10 pointer-events-none" />}

                {activeHardware === 'nds' && emulator.touchScreenVisible && wasmReady && (
                  <div className="absolute bottom-1.5 right-1.5 z-10 flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/60 border border-emerald-accent/40 pointer-events-none">
                    <HandMetal className="w-3 h-3 text-emerald-accent" />
                    <span className="text-[9px] font-mono text-emerald-accent">Touch Active</span>
                  </div>
                )}
              </div>

              {emulator.bezelMode && (
                <div className="mt-3 flex items-center justify-between px-1 text-[11px] font-mono text-slate-muted">
                  <span className="truncate">{loadedRom?.file.name}</span>
                  <span className="shrink-0">{emulator.speed}x · {emulator.isPlaying ? '60 FPS' : 'PAUSED'}</span>
                </div>
              )}
            </div>
          ) : (
            /* Persistent Quick Play ROM Library */
            <div className="space-y-4">
              {/* Dropzone */}
              <div
                onClick={() => document.getElementById('emu-rom-picker')?.click()}
                className="p-8 sm:p-10 rounded-2xl border-2 border-dashed border-slate-border hover:border-gba-indigo/60 bg-slate-dark/60 text-center cursor-pointer transition-colors"
              >
                <Upload className="w-8 h-8 mx-auto mb-3 text-slate-muted" />
                <p className="text-sm font-semibold text-white mb-1">
                  Drop your Pokémon ROMs here to add & play
                </p>
                <p className="text-xs text-slate-muted">
                  Supports <span className="font-mono text-slate-300">.gba</span> (FireRed, Emerald),{' '}
                  <span className="font-mono text-slate-300">.nds</span> (Diamond, Pearl, Platinum),{' '}
                  <span className="font-mono text-slate-300">.gb / .gbc</span> — saved locally in your browser.
                </p>
              </div>

              {/* Saved Cartridges Grid */}
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-dark border border-slate-border">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Disc className="w-4 h-4 text-gba-indigo" />
                    My ROM Library ({libraryRoms.length})
                  </h3>
                  <span className="text-[11px] text-slate-muted">Stored locally · Auto-SRAM enabled</span>
                </div>

                {libraryRoms.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-muted">
                    Your library is empty. Import your legal <span className="font-mono">.gba</span>, <span className="font-mono">.gb</span>, <span className="font-mono">.gbc</span>, or <span className="font-mono">.nds</span> files above and they will stay pinned here for instant 1-click play.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {libraryRoms.map((rom) => {
                      const rhw = HARDWARE_PROFILES.find((h) => h.id === rom.hardware);
                      return (
                        <div
                          key={rom.id}
                          className="p-3.5 rounded-xl bg-obsidian border border-slate-border hover:border-slate-muted transition-colors flex flex-col justify-between gap-3"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <span
                                className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded uppercase"
                                style={{ backgroundColor: (rhw?.color || '#6366f1') + '22', color: rhw?.color || '#6366f1' }}
                              >
                                {rom.hardware}
                              </span>
                              <div className="flex items-center gap-2">
                                {rom.hasSram && (
                                  <span className="text-[10px] font-mono text-emerald-accent">.sav</span>
                                )}
                                <span className="text-[10px] font-mono text-slate-muted">
                                  {formatFileSize(rom.fileSize)}
                                </span>
                              </div>
                            </div>
                            <p className="text-sm font-semibold text-white truncate">{rom.title}</p>
                            <p className="text-[11px] font-mono text-slate-muted truncate mt-0.5">
                              {rom.gameCode ? `${rom.gameCode} · ` : ''}{rom.fileName}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => bootFromLibrary(rom.id)}
                              className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-gba-indigo hover:bg-gba-indigo/90 text-white text-xs font-semibold transition-colors"
                            >
                              <Play className="w-3.5 h-3.5" />
                              Play
                            </button>
                            <button
                              onClick={() => removeFromLibrary(rom.id)}
                              aria-label={`Remove ${rom.title}`}
                              className="p-2 rounded-lg bg-slate-dark border border-slate-border text-slate-muted hover:text-red-400 hover:border-red-800/50 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Dock: Virtual Pad + Save States (when ROM is running) */}
        {showPad && !emulator.tvMode && isRealRomPlayable && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-1 gap-4">
            {/* Virtual Controller */}
            <div className="p-4 rounded-2xl bg-slate-dark border border-slate-border select-none touch-none">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-white">Handheld Controls</span>
                <span className="text-[11px] font-mono text-slate-muted">
                  {keyBindings.a.length === 1 ? keyBindings.a.toUpperCase() : keyBindings.a} · {keyBindings.b.length === 1 ? keyBindings.b.toUpperCase() : keyBindings.b}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="relative w-28 h-28 shrink-0">
                  <DPadBtn dir="up" onDown={() => handleButtonDown('up')} onUp={() => handleButtonUp('up')} />
                  <DPadBtn dir="down" onDown={() => handleButtonDown('down')} onUp={() => handleButtonUp('down')} />
                  <DPadBtn dir="left" onDown={() => handleButtonDown('left')} onUp={() => handleButtonUp('left')} />
                  <DPadBtn dir="right" onDown={() => handleButtonDown('right')} onUp={() => handleButtonUp('right')} />
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-7 h-7 bg-slate-mid rounded-sm border border-slate-border" />
                  </div>
                </div>

                <div className="flex flex-col items-end gap-4">
                  <div className="flex gap-2">
                    <button
                      onPointerDown={() => handleButtonDown('l')}
                      onPointerUp={() => handleButtonUp('l')}
                      onPointerLeave={() => handleButtonUp('l')}
                      className="px-3.5 py-1.5 rounded-md bg-slate-mid border border-slate-border text-xs font-mono text-slate-muted hover:text-white active:scale-95 transition-transform"
                    >
                      L
                    </button>
                    <button
                      onPointerDown={() => handleButtonDown('r')}
                      onPointerUp={() => handleButtonUp('r')}
                      onPointerLeave={() => handleButtonUp('r')}
                      className="px-3.5 py-1.5 rounded-md bg-slate-mid border border-slate-border text-xs font-mono text-slate-muted hover:text-white active:scale-95 transition-transform"
                    >
                      R
                    </button>
                  </div>

                  <div className="flex gap-3 items-end">
                    <button
                      onPointerDown={() => handleButtonDown('b')}
                      onPointerUp={() => handleButtonUp('b')}
                      onPointerLeave={() => handleButtonUp('b')}
                      className="w-11 h-11 rounded-full bg-red-600 hover:bg-red-500 text-white font-bold text-sm active:scale-95 transition-transform border border-red-400/40"
                    >
                      B
                    </button>
                    <button
                      onPointerDown={() => handleButtonDown('a')}
                      onPointerUp={() => handleButtonUp('a')}
                      onPointerLeave={() => handleButtonUp('a')}
                      className="w-11 h-11 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm active:scale-95 transition-transform border border-emerald-400/40 -mt-3"
                    >
                      A
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-center gap-3">
                <button
                  onPointerDown={() => handleButtonDown('select')}
                  onPointerUp={() => handleButtonUp('select')}
                  onPointerLeave={() => handleButtonUp('select')}
                  className="px-4 py-1 rounded-full bg-slate-mid border border-slate-border text-[10px] font-mono text-slate-muted hover:text-white active:scale-95"
                >
                  SELECT
                </button>
                <button
                  onPointerDown={() => handleButtonDown('start')}
                  onPointerUp={() => handleButtonUp('start')}
                  onPointerLeave={() => handleButtonUp('start')}
                  className="px-4 py-1 rounded-full bg-slate-mid border border-slate-border text-[10px] font-mono text-slate-muted hover:text-white active:scale-95"
                >
                  START
                </button>
              </div>
            </div>

            {/* Save States & SRAM */}
            <div className="p-4 rounded-2xl bg-slate-dark border border-slate-border">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-white">Save States & SRAM</span>
                {wasmReady && (
                  <button
                    onClick={handleExportSram}
                    className="flex items-center gap-1 text-[11px] font-mono px-2.5 py-1 rounded-md bg-emerald-accent/15 text-emerald-accent border border-emerald-accent/30 hover:bg-emerald-accent/25"
                  >
                    <Download className="w-3 h-3" /> .sav
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {[1, 2, 3, 4].map((slotIdx) => {
                  const st = wasmStates[slotIdx];
                  return (
                    <div key={slotIdx} className="p-2.5 rounded-xl bg-obsidian border border-slate-border">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[11px] font-mono font-semibold text-white">Slot {slotIdx}</span>
                        {st && <span className="text-[10px] font-mono text-emerald-accent">Saved</span>}
                      </div>
                      {st?.thumbnailUrl && (
                        <img src={st.thumbnailUrl} alt={`Slot ${slotIdx}`} className="w-full h-12 object-cover rounded mb-1.5 border border-slate-border" />
                      )}
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => handleSaveSlot(slotIdx)}
                          className="flex-1 py-1 rounded-md bg-slate-mid hover:bg-slate-border text-[11px] font-medium text-white flex items-center justify-center gap-1"
                        >
                          <Save className="w-3 h-3" /> Save
                        </button>
                        <button
                          onClick={() => handleLoadSlot(slotIdx)}
                          disabled={!st || !wasmReady}
                          className="flex-1 py-1 rounded-md bg-gba-indigo/20 hover:bg-gba-indigo/30 disabled:opacity-30 text-[11px] font-medium text-gba-indigo"
                        >
                          Load
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Sub-components ───

function CtrlBtn({ icon: Icon, label, active, onClick }: { icon: typeof Monitor; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
        active
          ? 'bg-slate-mid text-white border border-slate-border'
          : 'text-slate-muted hover:text-white hover:bg-slate-mid/50 border border-transparent'
      }`}
    >
      <Icon className="w-3.5 h-3.5" />
      <span>{label}</span>
    </button>
  );
}

function DPadBtn({ dir, onDown, onUp }: { dir: 'up' | 'down' | 'left' | 'right'; onDown: () => void; onUp: () => void }) {
  const positions: Record<string, string> = {
    up: 'top-0 left-1/2 -translate-x-1/2',
    down: 'bottom-0 left-1/2 -translate-x-1/2',
    left: 'left-0 top-1/2 -translate-y-1/2',
    right: 'right-0 top-1/2 -translate-y-1/2',
  };
  const isVertical = dir === 'up' || dir === 'down';

  return (
    <button
      onPointerDown={onDown}
      onPointerUp={onUp}
      onPointerLeave={onUp}
      aria-label={`D-Pad ${dir}`}
      className={`absolute ${positions[dir]} ${isVertical ? 'w-9 h-10' : 'w-10 h-9'} bg-slate-mid rounded border border-slate-border hover:bg-slate-border active:bg-slate-muted/30 transition-colors flex items-center justify-center`}
    >
      <span className="text-slate-muted text-xs">
        {dir === 'up' ? '▲' : dir === 'down' ? '▼' : dir === 'left' ? '◄' : '►'}
      </span>
    </button>
  );
}
