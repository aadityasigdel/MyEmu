import { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import { Nostalgist } from 'nostalgist';
import {
  Monitor, Smartphone, Grid3X3, ScanLine, Zap, Volume2, VolumeX,
  Music, Save, Sparkles, Layers, Disc, Heart, Shield, Upload,
  Play, Pause, RotateCcw, Camera, Maximize2, Minimize2, Code2,
  Plus, Trash2, Download, Cpu, X, FolderOpen
} from 'lucide-react';
import { useAppStore } from '../store';
import { HARDWARE_PROFILES, PRESET_GAMES } from '../data';
import { audioEngine } from '../utils/audio-engine';
import { parseRomHeader, formatFileSize } from '../utils/rom-parser';
import { resolveCoreForRom, isWasmPlayableExtension, CORE_LABELS } from '../utils/emu-core';
import { downloadBuffer } from '../utils/ips-patcher';
import type { PresetGame, SaveSlot } from '../types';

// ─── Built-in Playable Fallback Demo Engine (when no external ROM is loaded) ───

interface GameState {
  playerX: number;
  playerY: number;
  playerDir: 0 | 1 | 2 | 3;
  map: number[][];
  inBattle: boolean;
  enemyName: string;
  enemyColor: string;
  enemyMaxHp: number;
  battleHp: { player: number; enemy: number };
  level: number;
  xp: number;
  caughtCount: number;
  steps: number;
  menuOpen: boolean;
  menuIndex: number;
  message: string;
  encounterCooldown: number;
  hitFlash: number;
}

const TILE_SIZE = 16;
const MAP_W = 15;
const MAP_H = 10;
const SCALE = 2;

const DEMO_MAP: number[][] = [
  [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
  [2, 1, 1, 1, 0, 0, 5, 5, 5, 0, 0, 1, 1, 1, 2],
  [2, 1, 4, 1, 0, 5, 5, 5, 5, 5, 0, 1, 4, 1, 2],
  [2, 1, 1, 1, 0, 5, 0, 0, 0, 5, 0, 1, 1, 1, 2],
  [2, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 2],
  [2, 0, 5, 5, 0, 1, 1, 1, 1, 1, 0, 5, 5, 0, 2],
  [2, 0, 5, 5, 0, 1, 0, 0, 0, 1, 0, 5, 5, 0, 2],
  [2, 0, 0, 0, 0, 1, 0, 3, 0, 1, 0, 0, 0, 0, 2],
  [2, 1, 1, 1, 1, 1, 0, 3, 0, 1, 1, 1, 1, 1, 2],
  [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
];

const BIOME_PALETTES: Record<PresetGame['biome'], Record<number, string>> = {
  kanto:  { 0: '#5a8f29', 1: '#d4b46a', 2: '#234d14', 3: '#3377cc', 4: '#9b3b2e', 5: '#427319' },
  hoenn:  { 0: '#4e9a45', 1: '#c9b37e', 2: '#1a4d2e', 3: '#1e88e5', 4: '#2e7d32', 5: '#357a38' },
  sinnoh: { 0: '#4a7c59', 1: '#b8a88a', 2: '#1f3a2e', 3: '#2563eb', 4: '#475569', 5: '#365f43' },
  snow:   { 0: '#cbd5e1', 1: '#94a3b8', 2: '#334155', 3: '#38bdf8', 4: '#475569', 5: '#94a3b8' },
  johto:  { 0: '#7c8f29', 1: '#d4a359', 2: '#4d3b14', 3: '#2b6cb0', 4: '#b45309', 5: '#5c6b19' },
  dmg:    { 0: '#8bac0f', 1: '#9bbc0f', 2: '#0f380f', 3: '#306230', 4: '#0f380f', 5: '#306230' },
  kalos:  { 0: '#529447', 1: '#d6c39c', 2: '#1e4620', 3: '#2980b9', 4: '#6366f1', 5: '#3d7a34' },
  paldea: { 0: '#659936', 1: '#cfa968', 2: '#2d4a1e', 3: '#0ea5e9', 4: '#b91c1c', 5: '#4f7a28' },
};

function initGameState(preset: PresetGame): GameState {
  const firstWild = preset.wildPool[0];
  return {
    playerX: 7, playerY: 4, playerDir: 2, map: DEMO_MAP,
    inBattle: false,
    enemyName: firstWild.name, enemyColor: firstWild.color, enemyMaxHp: firstWild.hp,
    battleHp: { player: 100, enemy: firstWild.hp },
    level: 5, xp: 0, caughtCount: 0, steps: 0,
    menuOpen: false, menuIndex: 0,
    message: `${preset.shortTitle} Demo Ready! Drop a ROM to boot real core.`,
    encounterCooldown: 0, hitFlash: 0,
  };
}

function drawDemoGame(ctx: CanvasRenderingContext2D, state: GameState, preset: PresetGame) {
  const {
    playerX, playerY, playerDir, map, inBattle,
    battleHp, menuOpen, menuIndex, message, enemyName, enemyColor, enemyMaxHp, level, hitFlash,
  } = state;
  const palette = BIOME_PALETTES[preset.biome];
  const isDmg = preset.biome === 'dmg';

  ctx.save();
  ctx.scale(SCALE, SCALE);

  if (!inBattle) {
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const tile = map[y][x];
        ctx.fillStyle = palette[tile] || '#000';
        ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);

        if (tile === 5) {
          ctx.fillStyle = isDmg ? '#0f380f' : 'rgba(0,0,0,0.22)';
          const sway = Math.sin(Date.now() / 350 + x + y) * 0.8;
          for (let i = 0; i < 3; i++) {
            const gx = x * TILE_SIZE + 3 + i * 5 + sway;
            const gy = y * TILE_SIZE + 4;
            ctx.fillRect(gx, gy, 2, 8);
            ctx.fillRect(gx - 1, gy, 1, 3);
          }
        }
        if (tile === 2) {
          ctx.fillStyle = isDmg ? '#0f380f' : '#1a2e0c';
          ctx.fillRect(x * TILE_SIZE + 5, y * TILE_SIZE + 8, 6, 8);
          ctx.fillStyle = isDmg ? '#306230' : (preset.biome === 'snow' ? '#e2e8f0' : '#2f6b1b');
          ctx.beginPath();
          ctx.arc(x * TILE_SIZE + 8, y * TILE_SIZE + 6, 6, 0, Math.PI * 2);
          ctx.fill();
        }
        if (tile === 4) {
          ctx.fillStyle = isDmg ? '#306230' : '#e2e8f0';
          ctx.fillRect(x * TILE_SIZE + 2, y * TILE_SIZE + 5, 12, 9);
          ctx.fillStyle = palette[4];
          ctx.fillRect(x * TILE_SIZE + 1, y * TILE_SIZE + 2, 14, 4);
          ctx.fillStyle = isDmg ? '#9bbc0f' : '#fbbf24';
          ctx.fillRect(x * TILE_SIZE + 4, y * TILE_SIZE + 7, 3, 3);
          ctx.fillStyle = isDmg ? '#0f380f' : '#451a03';
          ctx.fillRect(x * TILE_SIZE + 9, y * TILE_SIZE + 8, 3, 6);
        }
        if (tile === 3) {
          ctx.fillStyle = isDmg ? '#8bac0f' : 'rgba(255,255,255,0.28)';
          const t = Date.now() / 450;
          for (let i = 0; i < 3; i++) {
            const wy = y * TILE_SIZE + 4 + i * 4 + Math.sin(t + i + x) * 1.2;
            ctx.fillRect(x * TILE_SIZE + 3, wy, 10, 1);
          }
        }
      }
    }

    ctx.fillStyle = isDmg ? 'rgba(15, 56, 15, 0.85)' : 'rgba(13, 17, 23, 0.78)';
    ctx.fillRect(4, 4, 126, 12);
    ctx.fillStyle = isDmg ? '#9bbc0f' : '#f8fafc';
    ctx.font = '6px monospace';
    ctx.fillText(preset.locationName, 8, 12);

    const px = playerX * TILE_SIZE;
    const py = playerY * TILE_SIZE;
    ctx.fillStyle = isDmg ? '#0f380f' : preset.accentColor;
    ctx.fillRect(px + 4, py + 5, 8, 7);
    ctx.fillStyle = isDmg ? '#9bbc0f' : '#fde68a';
    ctx.fillRect(px + 5, py + 1, 6, 5);
    ctx.fillStyle = isDmg ? '#0f380f' : preset.accentColor;
    ctx.fillRect(px + 4, py, 8, 3);
    ctx.fillStyle = isDmg ? '#0f380f' : '#1e293b';
    const eyeOffsets = [[6, 2], [9, 5], [6, 7], [4, 5]];
    const eo = eyeOffsets[playerDir];
    ctx.fillRect(px + eo[0], py + eo[1], 2, 2);

    if (message) {
      ctx.fillStyle = isDmg ? '#0f380f' : 'rgba(13,17,23,0.92)';
      ctx.fillRect(4, MAP_H * TILE_SIZE - 26, MAP_W * TILE_SIZE - 8, 22);
      ctx.strokeStyle = isDmg ? '#9bbc0f' : preset.accentColor;
      ctx.strokeRect(4, MAP_H * TILE_SIZE - 26, MAP_W * TILE_SIZE - 8, 22);
      ctx.fillStyle = isDmg ? '#9bbc0f' : '#f8fafc';
      ctx.font = '6px monospace';
      ctx.fillText(message.slice(0, 38), 9, MAP_H * TILE_SIZE - 13);
    }

    if (menuOpen) {
      const menuX = MAP_W * TILE_SIZE - 76;
      ctx.fillStyle = isDmg ? '#0f380f' : 'rgba(13,17,23,0.95)';
      ctx.fillRect(menuX, 6, 70, 62);
      ctx.strokeStyle = isDmg ? '#9bbc0f' : preset.accentColor;
      ctx.strokeRect(menuX, 6, 70, 62);
      ctx.font = '7px monospace';
      const items = ['POKéDEX', 'HEAL', 'SAVE', 'EXIT'];
      items.forEach((item, i) => {
        ctx.fillStyle = i === menuIndex ? (isDmg ? '#9bbc0f' : '#facc15') : (isDmg ? '#8bac0f' : '#e2e8f0');
        ctx.fillText(`${i === menuIndex ? '▶' : ' '} ${item}`, menuX + 5, 20 + i * 13);
      });
    }
  } else {
    ctx.fillStyle = isDmg ? '#9bbc0f' : '#111827';
    ctx.fillRect(0, 0, MAP_W * TILE_SIZE, MAP_H * TILE_SIZE);

    ctx.fillStyle = isDmg ? '#8bac0f' : 'rgba(255,255,255,0.06)';
    ctx.beginPath(); ctx.ellipse(170, 56, 34, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(62, 112, 36, 10, 0, 0, Math.PI * 2); ctx.fill();

    const shakeX = hitFlash > 0 ? (hitFlash % 2 === 0 ? -3 : 3) : 0;
    ctx.fillStyle = isDmg ? '#0f380f' : enemyColor;
    ctx.fillRect(152 + shakeX, 18, 36, 36);
    ctx.fillStyle = isDmg ? '#9bbc0f' : '#fff';
    ctx.fillRect(160 + shakeX, 26, 6, 6);
    ctx.fillRect(174 + shakeX, 26, 6, 6);

    ctx.fillStyle = isDmg ? '#0f380f' : 'rgba(0,0,0,0.55)';
    ctx.fillRect(10, 10, 106, 28);
    ctx.fillStyle = isDmg ? '#9bbc0f' : '#fff';
    ctx.font = '7px monospace';
    ctx.fillText(`Wild ${enemyName}`, 14, 20);
    ctx.fillStyle = isDmg ? '#306230' : '#334155';
    ctx.fillRect(14, 25, 84, 5);
    const enemyRatio = battleHp.enemy / enemyMaxHp;
    ctx.fillStyle = isDmg ? '#8bac0f' : (enemyRatio > 0.5 ? '#22c55e' : enemyRatio > 0.2 ? '#eab308' : '#ef4444');
    ctx.fillRect(14, 25, enemyRatio * 84, 5);

    ctx.fillStyle = isDmg ? '#306230' : preset.starterColor;
    ctx.fillRect(40, 68, 44, 42);
    ctx.fillStyle = isDmg ? '#9bbc0f' : '#fff';
    ctx.fillRect(50, 76, 6, 6);
    ctx.fillRect(66, 76, 6, 6);

    ctx.fillStyle = isDmg ? '#0f380f' : 'rgba(0,0,0,0.55)';
    ctx.fillRect(126, 76, 106, 32);
    ctx.fillStyle = isDmg ? '#9bbc0f' : '#fff';
    ctx.fillText(`${preset.starterName} Lv${level}`, 130, 86);
    ctx.fillStyle = isDmg ? '#306230' : '#334155';
    ctx.fillRect(130, 91, 84, 5);
    const pRatio = battleHp.player / 100;
    ctx.fillStyle = isDmg ? '#8bac0f' : (pRatio > 0.5 ? '#22c55e' : pRatio > 0.2 ? '#eab308' : '#ef4444');
    ctx.fillRect(130, 91, pRatio * 84, 5);
    ctx.fillStyle = isDmg ? '#9bbc0f' : '#cbd5e1';
    ctx.font = '6px monospace';
    ctx.fillText(`${battleHp.player}/100 HP`, 130, 104);

    ctx.fillStyle = isDmg ? '#0f380f' : 'rgba(13,17,23,0.92)';
    ctx.fillRect(4, MAP_H * TILE_SIZE - 38, MAP_W * TILE_SIZE - 8, 34);
    ctx.strokeStyle = isDmg ? '#9bbc0f' : preset.accentColor;
    ctx.strokeRect(4, MAP_H * TILE_SIZE - 38, MAP_W * TILE_SIZE - 8, 34);
    ctx.font = '7px monospace';
    const bItems = ['FIGHT', 'CATCH', 'HEAL', 'RUN'];
    bItems.forEach((item, i) => {
      const bx = 14 + (i % 2) * 105;
      const by = MAP_H * TILE_SIZE - 25 + Math.floor(i / 2) * 13;
      ctx.fillStyle = i === menuIndex ? (isDmg ? '#9bbc0f' : '#facc15') : (isDmg ? '#8bac0f' : '#f8fafc');
      ctx.fillText(`${i === menuIndex ? '▶' : ' '} ${item}`, bx, by);
    });
  }

  ctx.restore();
}

// ─── Component ───

export function EmulatorView() {
  const demoCanvasRef = useRef<HTMLCanvasElement>(null);
  const wasmCanvasRef = useRef<HTMLCanvasElement>(null);
  const viewportWrapRef = useRef<HTMLDivElement>(null);
  const nostalgistRef = useRef<Nostalgist | null>(null);

  const {
    emulator, cycleSpeed, toggleMute, toggleLcdGrid, toggleScanlines,
    toggleBezel, toggleTouchScreen, setPlaying, setNdsCore,
    activeHardware, setActiveHardware, activePresetId, selectPresetGame,
    loadedRom, setLoadedRom, pendingSram, setPendingSram,
    addSaveSlot, wasmStates, setWasmState,
    cheats, addCheat, toggleCheat, removeCheat,
  } = useAppStore();

  const hw = HARDWARE_PROFILES.find((h) => h.id === activeHardware)!;
  const preset = useMemo(
    () => PRESET_GAMES.find((g) => g.id === activePresetId) || PRESET_GAMES[0],
    [activePresetId],
  );

  const [game, setGame] = useState<GameState>(() => initGameState(preset));
  const gameRef = useRef(game);
  gameRef.current = game;

  const [musicOn, setMusicOn] = useState(false);
  const [wasmLoading, setWasmLoading] = useState(false);
  const [wasmReady, setWasmReady] = useState(false);
  const [wasmError, setWasmError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showCheats, setShowCheats] = useState(false);
  const [newCheatCode, setNewCheatCode] = useState('');
  const [newCheatDesc, setNewCheatDesc] = useState('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? null : t)), 2800);
  }, []);

  const isRealRomPlayable = Boolean(loadedRom && isWasmPlayableExtension(loadedRom.file.name));
  const activeCoreId = useMemo(
    () => resolveCoreForRom(activeHardware, loadedRom?.file.name, emulator.selectedNdsCore),
    [activeHardware, loadedRom, emulator.selectedNdsCore],
  );

  // Launch Nostalgist WASM Core whenever a real playable ROM is loaded
  useEffect(() => {
    let cancelled = false;

    async function bootWasm() {
      // Clean up any previous instance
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

        const instance = await Nostalgist.launch({
          core,
          rom: romFile,
          sram: pendingSram || undefined,
          element: wasmCanvasRef.current,
          size: { width: 480, height: core === 'melonds' || core === 'desmume2015' ? 420 : 320 },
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
        showToast(`${CORE_LABELS[core].name} core booted: ${loadedRom.file.name}`);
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
      if (nostalgistRef.current) {
        try { nostalgistRef.current.exit({ removeCanvas: false }); } catch { /* ignore */ }
        nostalgistRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadedRom, emulator.selectedNdsCore]);

  // Sync mute & fast-forward commands to live WASM core
  useEffect(() => {
    const inst = nostalgistRef.current;
    if (!inst || !wasmReady) return;
    try {
      inst.sendCommand('MUTE');
      // Toggle back if mismatch — safer: only send when user clicks mute button
    } catch { /* ignore */ }
  }, [wasmReady]);

  // Reset demo when switching cartridge preset
  useEffect(() => {
    setGame(initGameState(preset));
  }, [preset]);

  const demoW = MAP_W * TILE_SIZE * SCALE;
  const demoH = MAP_H * TILE_SIZE * SCALE;

  // Handle direct ROM drop or file picker
  const handleRomDropFile = useCallback(async (file: File) => {
    const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (ext === '.sav' || ext === '.srm') {
      setPendingSram(file);
      showToast(`Battery save ${file.name} queued — load your matching ROM!`);
      return;
    }

    const buffer = await file.arrayBuffer();
    const header = parseRomHeader(buffer, file.name);
    if (header?.hardware) {
      setActiveHardware(header.hardware);
    }
    setLoadedRom({ file, buffer, header });
  }, [setActiveHardware, setLoadedRom, setPendingSram, showToast]);

  // Live WASM Actions
  const handlePauseResume = () => {
    if (wasmReady && nostalgistRef.current) {
      if (emulator.isPlaying) {
        nostalgistRef.current.pause();
        setPlaying(false);
      } else {
        nostalgistRef.current.resume();
        setPlaying(true);
      }
    } else {
      setPlaying(!emulator.isPlaying);
    }
  };

  const handleRestart = () => {
    if (wasmReady && nostalgistRef.current) {
      nostalgistRef.current.restart();
      showToast('Core restarted');
    } else {
      setGame(initGameState(preset));
      showToast('Demo reset');
    }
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
    if (wasmReady && nostalgistRef.current) {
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
        showToast(`Saved State Slot ${slotIndex}`);
      } catch (e) {
        showToast(`Save state failed: ${(e as Error).message}`);
      }
    } else {
      const stateData = {
        timestamp: Date.now(),
        romTitle: preset.title,
        presetId: preset.id,
        level: gameRef.current.level,
        caughtCount: gameRef.current.caughtCount,
        steps: gameRef.current.steps,
      };
      const buffer = new TextEncoder().encode(JSON.stringify(stateData, null, 2)).buffer;
      const slot: SaveSlot = {
        id: `${Date.now()}-${slotIndex}`,
        romTitle: `${preset.shortTitle} (Slot ${slotIndex})`,
        timestamp: Date.now(),
        data: buffer,
        type: 'state',
        format: '.json',
      };
      addSaveSlot(slot);
      audioEngine.playMenuSelect();
      showToast(`Demo State saved to Slot ${slotIndex}`);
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
    if (wasmReady && nostalgistRef.current) {
      try {
        const blob = await nostalgistRef.current.saveSRAM();
        const buf = await blob.arrayBuffer();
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
    }
  };

  const handleScreenshot = async () => {
    if (wasmReady && nostalgistRef.current) {
      const blob = await nostalgistRef.current.screenshot();
      const buf = await blob.arrayBuffer();
      downloadBuffer(buf, `pokedeck_${Date.now()}.png`);
      showToast('Screenshot saved!');
    } else if (demoCanvasRef.current) {
      demoCanvasRef.current.toBlob((blob) => {
        if (!blob) return;
        blob.arrayBuffer().then((buf) => downloadBuffer(buf, `pokedeck_demo_${Date.now()}.png`));
        showToast('Demo screenshot saved!');
      });
    }
  };

  const handleApplyCheats = () => {
    const enabled = cheats.filter((c) => c.enabled);
    if (wasmReady && nostalgistRef.current) {
      const ok = nostalgistRef.current.setCheats(
        enabled.map((c) => ({ code: c.code, description: c.description })),
      );
      showToast(ok ? `Applied ${enabled.length} cheat(s) to core` : 'Core does not support cheats');
    } else {
      showToast('Cheats queued (boot a real ROM to apply)');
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

  // Virtual controller button mapping for RetroArch + Demo
  const RETRO_BTN_MAP: Record<string, string> = {
    up: 'up', down: 'down', left: 'left', right: 'right',
    a: 'a', b: 'b', l: 'l', r: 'r', start: 'start', select: 'select',
  };

  const handleButtonDown = (btn: string) => {
    if (wasmReady && nostalgistRef.current) {
      nostalgistRef.current.pressDown(RETRO_BTN_MAP[btn] || btn);
    } else {
      const demoMap: Record<string, string> = {
        up: 'up', down: 'down', left: 'left', right: 'right',
        a: 'confirm', b: 'cancel', start: 'cancel', select: 'confirm', l: 'cancel', r: 'confirm',
      };
      handleDemoInput(demoMap[btn] || btn);
    }
  };

  const handleButtonUp = (btn: string) => {
    if (wasmReady && nostalgistRef.current) {
      nostalgistRef.current.pressUp(RETRO_BTN_MAP[btn] || btn);
    }
  };

  // Demo input handler
  const handleDemoInput = useCallback((action: string) => {
    setGame((prev) => {
      const s = { ...prev };
      if (s.inBattle) {
        if (action === 'up' || action === 'left') { s.menuIndex = Math.max(0, s.menuIndex - 1); audioEngine.playMenuMove(); }
        else if (action === 'down' || action === 'right') { s.menuIndex = Math.min(3, s.menuIndex + 1); audioEngine.playMenuMove(); }
        else if (action === 'confirm') {
          audioEngine.playMenuSelect();
          if (s.menuIndex === 0) {
            const dmg = (12 + s.level * 2 + Math.floor(Math.random() * 14)) * emulator.speed;
            s.battleHp = { ...s.battleHp, enemy: Math.max(0, s.battleHp.enemy - dmg) };
            s.hitFlash = 6;
            audioEngine.playHit();
            if (s.battleHp.enemy <= 0) {
              s.inBattle = false;
              s.xp += 35;
              if (s.xp >= 100) { s.level += 1; s.xp -= 100; audioEngine.playLevelUp(); s.message = `${preset.starterName} grew to Lv${s.level}!`; }
              else { audioEngine.playVictory(); s.message = `Wild ${s.enemyName} fainted! +35 XP`; }
              s.menuIndex = 0;
            } else {
              const eDmg = 6 + Math.floor(Math.random() * 9);
              s.battleHp = { ...s.battleHp, player: Math.max(0, s.battleHp.player - eDmg) };
              if (s.battleHp.player <= 0) { s.inBattle = false; s.battleHp = { player: 100, enemy: s.enemyMaxHp }; s.message = `${preset.starterName} fainted! Restored.`; }
            }
          } else if (s.menuIndex === 1) {
            if (Math.random() < (s.battleHp.enemy < s.enemyMaxHp * 0.5 ? 0.75 : 0.35)) {
              s.inBattle = false; s.caughtCount += 1; s.menuIndex = 0; audioEngine.playVictory();
              s.message = `Gotcha! ${s.enemyName} caught!`;
            } else {
              s.battleHp = { ...s.battleHp, player: Math.max(0, s.battleHp.player - 6) };
              audioEngine.playBlip(300, 0.12);
            }
          } else if (s.menuIndex === 2) {
            s.battleHp = { ...s.battleHp, player: Math.min(100, s.battleHp.player + 35) };
            audioEngine.playLevelUp();
          } else if (s.menuIndex === 3) {
            s.inBattle = false; s.menuIndex = 0; s.message = 'Got away safely!';
          }
        } else if (action === 'cancel') {
          s.inBattle = false; s.menuIndex = 0; s.message = 'Got away safely!'; audioEngine.playBlip(400, 0.1);
        }
        return s;
      }

      if (s.menuOpen) {
        if (action === 'up') { s.menuIndex = Math.max(0, s.menuIndex - 1); audioEngine.playMenuMove(); }
        else if (action === 'down') { s.menuIndex = Math.min(3, s.menuIndex + 1); audioEngine.playMenuMove(); }
        else if (action === 'cancel') { s.menuOpen = false; audioEngine.playBlip(400, 0.1); }
        else if (action === 'confirm') {
          audioEngine.playMenuSelect();
          if (s.menuIndex === 0) s.message = `Caught: ${s.caughtCount} · Lv${s.level}`;
          else if (s.menuIndex === 1) { s.battleHp = { ...s.battleHp, player: 100 }; s.message = `${preset.starterName} healed!`; }
          s.menuOpen = false;
        }
        return s;
      }

      let nx = s.playerX, ny = s.playerY;
      if (action === 'up') { ny--; s.playerDir = 0; }
      else if (action === 'right') { nx++; s.playerDir = 1; }
      else if (action === 'down') { ny++; s.playerDir = 2; }
      else if (action === 'left') { nx--; s.playerDir = 3; }
      else if (action === 'confirm') { s.message = `${preset.shortTitle}: Walk in tall grass!`; audioEngine.playBlip(600, 0.06); return s; }
      else if (action === 'cancel') { s.menuOpen = true; s.menuIndex = 0; audioEngine.playMenuSelect(); return s; }

      if (nx >= 0 && nx < MAP_W && ny >= 0 && ny < MAP_H) {
        const tile = s.map[ny][nx];
        if (tile !== 2 && tile !== 3) {
          s.playerX = nx; s.playerY = ny; s.steps += 1; audioEngine.playFootstep();
          if (tile === 5 && s.encounterCooldown <= 0 && Math.random() < 0.22) {
            const wild = preset.wildPool[Math.floor(Math.random() * preset.wildPool.length)];
            s.inBattle = true; s.enemyName = wild.name; s.enemyColor = wild.color; s.enemyMaxHp = wild.hp;
            s.battleHp = { player: s.battleHp.player || 100, enemy: wild.hp };
            s.menuIndex = 0; s.encounterCooldown = 4; audioEngine.playEncounter();
          }
          s.encounterCooldown = Math.max(0, s.encounterCooldown - 1);
        }
      }
      return s;
    });
  }, [emulator.speed, preset]);

  // Keyboard bindings for Demo mode (Nostalgist handles keyboard automatically when running)
  useEffect(() => {
    if (wasmReady) return;
    const onKey = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;
      const keyMap: Record<string, string> = {
        w: 'up', ArrowUp: 'up', s: 'down', ArrowDown: 'down',
        a: 'left', ArrowLeft: 'left', d: 'right', ArrowRight: 'right',
        z: 'confirm', Enter: 'confirm', x: 'cancel', Escape: 'cancel',
      };
      const action = keyMap[e.key];
      if (action) { e.preventDefault(); handleDemoInput(action); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleDemoInput, wasmReady]);

  // Demo render loop
  useEffect(() => {
    if (isRealRomPlayable) return;
    let raf: number;
    const render = () => {
      if (gameRef.current.hitFlash > 0) {
        setGame((p) => (p.hitFlash > 0 ? { ...p, hitFlash: p.hitFlash - 1 } : p));
      }
      const canvas = demoCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d')!;
        ctx.clearRect(0, 0, demoW, demoH);
        drawDemoGame(ctx, gameRef.current, preset);
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [demoW, demoH, preset, isRealRomPlayable]);

  useEffect(() => {
    audioEngine.setMuted(emulator.muted);
  }, [emulator.muted]);

  const toggleMusic = () => {
    if (musicOn) { audioEngine.stopMusic(); setMusicOn(false); }
    else { audioEngine.startMusic(); setMusicOn(true); }
  };

  const isDualScreen = Boolean(hw.dualScreen);

  return (
    <div className="p-6 animate-slide-in max-w-6xl mx-auto">
      {/* Top Header & Pro Emulator Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Cpu className="w-5 h-5" style={{ color: hw.color }} />
              {loadedRom ? (loadedRom.header?.title || loadedRom.file.name) : preset.title}
            </h2>
            {wasmReady && activeCoreId ? (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-accent/20 text-emerald-accent border border-emerald-accent/40">
                ⚡ LIVE CORE: {CORE_LABELS[activeCoreId].name}
              </span>
            ) : (
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border"
                style={{
                  backgroundColor: preset.accentColor + '22',
                  color: preset.accentColor,
                  borderColor: preset.accentColor + '44',
                }}
              >
                DEMO · {hw.name} · {preset.gameCode}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-muted font-mono mt-1">
            {wasmReady && activeCoreId
              ? `${CORE_LABELS[activeCoreId].desc} · ${formatFileSize(loadedRom!.file.size)}`
              : `${hw.fullName} · ${hw.generations} · Drop any .gba / .gb / .gbc / .nds ROM to boot real WASM core`}
          </p>
        </div>

        {/* Power Toolbar (MyBoy-style) */}
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-dark p-1.5 rounded-xl border border-slate-border">
          <button
            onClick={() => document.getElementById('emu-rom-picker')?.click()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-mono font-semibold bg-gba-indigo/20 text-gba-indigo border border-gba-indigo/40 hover:bg-gba-indigo/30 transition-all"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            Load ROM
          </button>
          <input
            id="emu-rom-picker"
            type="file"
            accept=".gba,.agb,.gb,.gbc,.nds,.sav,.srm"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleRomDropFile(f); }}
            className="hidden"
          />

          {loadedRom && (
            <button
              onClick={() => setLoadedRom(null)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-mono text-red-400 hover:bg-red-900/20 transition-colors"
              title="Eject ROM & return to Demo"
            >
              <X className="w-3.5 h-3.5" />
              Eject
            </button>
          )}

          <div className="w-px h-5 bg-slate-border mx-0.5" />

          <CtrlBtn icon={emulator.isPlaying ? Pause : Play} label={emulator.isPlaying ? 'Pause' : 'Play'} active={!emulator.isPlaying} onClick={handlePauseResume} />
          <CtrlBtn icon={RotateCcw} label="Reset" active={false} onClick={handleRestart} />
          <CtrlBtn icon={Zap} label={`${emulator.speed}x`} active={emulator.speed > 1} onClick={handleCycleSpeed} />
          <CtrlBtn icon={emulator.muted ? VolumeX : Volume2} label={emulator.muted ? 'Muted' : 'Audio'} active={!emulator.muted} onClick={handleToggleMute} />
          {!wasmReady && <CtrlBtn icon={Music} label={musicOn ? 'BGM' : 'BGM'} active={musicOn} onClick={toggleMusic} />}
          <CtrlBtn icon={Code2} label={`Cheats${cheats.length ? ` (${cheats.filter((c) => c.enabled).length})` : ''}`} active={showCheats} onClick={() => setShowCheats(!showCheats)} />
          <CtrlBtn icon={Camera} label="Snap" active={false} onClick={handleScreenshot} />
          <CtrlBtn icon={emulator.bezelMode ? Smartphone : Monitor} label={emulator.bezelMode ? 'Bezel' : 'Clean'} active={emulator.bezelMode} onClick={toggleBezel} />
          <CtrlBtn icon={Grid3X3} label="LCD" active={emulator.lcdGrid} onClick={toggleLcdGrid} />
          <CtrlBtn icon={ScanLine} label="Scan" active={emulator.scanlines} onClick={toggleScanlines} />
          {isDualScreen && !wasmReady && (
            <CtrlBtn icon={Layers} label="Touch" active={emulator.touchScreenVisible} onClick={toggleTouchScreen} />
          )}
          <CtrlBtn icon={isFullscreen ? Minimize2 : Maximize2} label="Full" active={isFullscreen} onClick={toggleFullscreen} />
        </div>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="mb-4 px-4 py-2 rounded-xl bg-emerald-900/25 border border-emerald-700/40 text-xs font-mono text-emerald-300 flex items-center justify-between animate-slide-in">
          <span>{toast}</span>
          <button onClick={() => setToast(null)} className="text-emerald-400 hover:text-white"><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {/* Default Cartridge Library Strip (visible in Demo mode or quick switch) */}
      {!loadedRom && (
        <div className="mb-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-muted flex items-center gap-1.5">
              <Disc className="w-3.5 h-3.5 text-gba-indigo" />
              Built-in Popular Editions (Or drop your own .gba / .gb / .gbc / .nds ROM onto the screen)
            </span>
            <span className="text-[10px] font-mono text-slate-muted">{PRESET_GAMES.length} Presets</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2">
            {PRESET_GAMES.map((g) => {
              const active = g.id === preset.id;
              return (
                <button
                  key={g.id}
                  onClick={() => selectPresetGame(g.id)}
                  className={`text-left p-2.5 rounded-xl border transition-all ${
                    active
                      ? 'bg-slate-mid border-white/30 shadow-lg -translate-y-0.5'
                      : 'bg-slate-dark/80 border-slate-border hover:border-slate-muted hover:bg-slate-mid/60'
                  }`}
                  style={active ? { boxShadow: `0 4px 20px ${g.accentColor}30`, borderColor: g.accentColor } : {}}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded uppercase"
                      style={{ backgroundColor: g.accentColor + '25', color: g.accentColor }}
                    >
                      {g.hardware}
                    </span>
                    {g.popular && <Sparkles className="w-2.5 h-2.5 text-amber-accent opacity-80" />}
                  </div>
                  <p className="text-xs font-semibold text-white truncate">{g.shortTitle}</p>
                  <p className="text-[9px] font-mono text-slate-muted truncate">Gen {g.generation}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Cheats Drawer */}
      {showCheats && (
        <div className="mb-5 p-4 rounded-2xl bg-slate-dark border border-slate-border animate-slide-in">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Code2 className="w-4 h-4 text-gba-violet" />
              Cheat Engine (GameShark / Action Replay / Raw)
            </h3>
            <div className="flex items-center gap-2">
              <button
                onClick={handleApplyCheats}
                className="px-3 py-1 rounded-lg bg-emerald-accent/20 text-emerald-accent border border-emerald-accent/30 text-xs font-mono hover:bg-emerald-accent/30"
              >
                Apply Enabled Cheats
              </button>
              <button onClick={() => setShowCheats(false)} className="text-slate-muted hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mb-3">
            <input
              type="text"
              value={newCheatDesc}
              onChange={(e) => setNewCheatDesc(e.target.value)}
              placeholder="Description (e.g. Rare Candy)"
              className="px-3 py-1.5 rounded-lg bg-obsidian border border-slate-border text-xs text-white focus:outline-none focus:border-gba-indigo flex-1 min-w-[160px]"
            />
            <input
              type="text"
              value={newCheatCode}
              onChange={(e) => setNewCheatCode(e.target.value)}
              placeholder="Code (e.g. 82025840 0044)"
              className="px-3 py-1.5 rounded-lg bg-obsidian border border-slate-border text-xs font-mono text-white focus:outline-none focus:border-gba-indigo flex-1 min-w-[180px]"
            />
            <button
              onClick={() => {
                if (!newCheatCode.trim()) return;
                addCheat(newCheatCode, newCheatDesc);
                setNewCheatCode('');
                setNewCheatDesc('');
              }}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gba-indigo text-white text-xs font-medium hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>

          {cheats.length === 0 ? (
            <p className="text-xs font-mono text-slate-muted">No cheats added yet. Add a GameShark/Action Replay code above.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {cheats.map((c) => (
                <div key={c.id} className="flex items-center justify-between p-2.5 rounded-lg bg-obsidian border border-slate-border">
                  <label className="flex items-center gap-2.5 cursor-pointer min-w-0">
                    <input
                      type="checkbox"
                      checked={c.enabled}
                      onChange={() => toggleCheat(c.id)}
                      className="accent-gba-indigo"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-white truncate">{c.description}</p>
                      <p className="text-[10px] font-mono text-slate-muted truncate">{c.code}</p>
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

      {/* Main Layout: Handheld Viewport + Power Side Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6 items-start">
        {/* Viewport with Drag-and-Drop ROM Boot */}
        <div
          ref={viewportWrapRef}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const f = e.dataTransfer.files[0];
            if (f) handleRomDropFile(f);
          }}
          className={`flex flex-col items-center justify-center rounded-2xl transition-all ${
            dragOver ? 'ring-2 ring-gba-indigo bg-gba-indigo/5' : ''
          }`}
        >
          <div
            className={`relative transition-all ${
              emulator.bezelMode
                ? activeHardware === 'switch'
                  ? 'px-12 py-5 rounded-3xl'
                  : 'p-5 rounded-3xl'
                : 'p-2 rounded-xl'
            }`}
            style={
              emulator.bezelMode
                ? activeHardware === 'switch'
                  ? {
                      background: 'linear-gradient(90deg, #00c3e3 0px, #00c3e3 36px, #141820 36px, #141820 calc(100% - 36px), #e60012 calc(100% - 36px), #e60012 100%)',
                      border: '2px solid #30363d',
                      boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
                    }
                  : {
                      background: 'linear-gradient(145deg, #21262d, #11161d)',
                      border: `2px solid ${hw.color}55`,
                      boxShadow: `0 16px 48px rgba(0,0,0,0.6), 0 0 32px ${hw.color}22`,
                    }
                : { background: '#0d1117', border: '1px solid #30363d' }
            }
          >
            {/* Bezel Header */}
            {emulator.bezelMode && (
              <div className="flex items-center justify-between mb-3 px-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono font-bold text-white/80 tracking-widest uppercase">
                    PokéDeck · {hw.name}
                  </span>
                  <span className="text-[9px] font-mono text-slate-muted">
                    [{wasmReady && activeCoreId ? CORE_LABELS[activeCoreId].name : preset.shortTitle}]
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {activeHardware === 'nds' && (
                    <select
                      value={emulator.selectedNdsCore}
                      onChange={(e) => setNdsCore(e.target.value as 'melonds' | 'desmume2015')}
                      className="bg-obsidian border border-slate-border rounded px-1.5 py-0.5 text-[9px] font-mono text-slate-muted"
                    >
                      <option value="melonds">melonDS</option>
                      <option value="desmume2015">DeSmuME</option>
                    </select>
                  )}
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 rounded-full animate-pulse-soft" style={{ backgroundColor: wasmReady ? '#10b981' : hw.color }} />
                    <span className="text-[9px] font-mono" style={{ color: wasmReady ? '#10b981' : hw.color }}>
                      {wasmReady ? 'CORE' : 'PWR'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Screen Container */}
            <div
              className="relative bg-black rounded-lg overflow-hidden border border-black/80 shadow-inner flex items-center justify-center"
              style={{
                width: isRealRomPlayable ? 480 : demoW,
                height: isRealRomPlayable ? (activeHardware === 'nds' ? 420 : 320) : demoH,
                maxWidth: '100%',
              }}
            >
              {/* Real WASM Canvas */}
              <canvas
                ref={wasmCanvasRef}
                className={isRealRomPlayable ? 'block w-full h-full object-contain' : 'hidden'}
              />

              {/* Fallback Demo Canvas */}
              {!isRealRomPlayable && (
                <canvas ref={demoCanvasRef} width={demoW} height={demoH} className="block" />
              )}

              {/* Loading Overlay */}
              {wasmLoading && (
                <div className="absolute inset-0 bg-obsidian/90 flex flex-col items-center justify-center gap-3 z-20">
                  <div className="w-8 h-8 border-2 border-gba-indigo border-t-white rounded-full animate-spin" />
                  <p className="text-xs font-mono text-white">Booting RetroArch WASM Core...</p>
                  <p className="text-[10px] font-mono text-slate-muted">First launch downloads core binary (~2–4 MB)</p>
                </div>
              )}

              {/* Error Overlay */}
              {wasmError && (
                <div className="absolute inset-0 bg-obsidian/95 flex flex-col items-center justify-center p-6 text-center z-20">
                  <p className="text-sm font-bold text-red-400 mb-1">Core Launch Error</p>
                  <p className="text-xs font-mono text-slate-muted mb-3">{wasmError}</p>
                  <button
                    onClick={() => setLoadedRom(null)}
                    className="px-3 py-1.5 rounded-lg bg-slate-mid text-xs font-mono text-white border border-slate-border"
                  >
                    Return to Demo
                  </button>
                </div>
              )}

              {/* Drag-Over Overlay */}
              {dragOver && (
                <div className="absolute inset-0 bg-gba-indigo/25 backdrop-blur-xs flex flex-col items-center justify-center z-30 border-2 border-dashed border-gba-indigo">
                  <Upload className="w-8 h-8 text-white mb-2" />
                  <p className="text-xs font-mono font-bold text-white">Drop ROM to Boot Core</p>
                </div>
              )}

              {emulator.lcdGrid && <div className="absolute inset-0 lcd-grid z-10" />}
              {emulator.scanlines && <div className="absolute inset-0 scanlines z-10" />}
            </div>

            {/* Demo Dual Screen Touch Panel (NDS / 3DS) */}
            {!isRealRomPlayable && isDualScreen && emulator.touchScreenVisible && (
              <div className="mt-3">
                {emulator.bezelMode && (
                  <div className="h-2.5 my-2 rounded-full bg-gradient-to-b from-black/60 via-slate-mid to-black/60 border-y border-slate-border/50 flex items-center justify-center">
                    <div className="w-12 h-0.5 rounded bg-slate-muted/30" />
                  </div>
                )}
                <div className="rounded-lg bg-slate-950 border border-slate-border p-3" style={{ width: demoW }}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-mono text-slate-muted uppercase tracking-wider">
                      {activeHardware === 'nds' ? 'Pokétch · Bottom Touch Screen' : '3DS Touch Display'}
                    </span>
                    <span className="text-[10px] font-mono text-emerald-accent">
                      Lv{game.level} · {game.caughtCount} Caught · {game.steps} Steps
                    </span>
                  </div>
                  {game.inBattle ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button onClick={() => { setGame((p) => ({ ...p, menuIndex: 0 })); handleDemoInput('confirm'); }} className="py-2 rounded-lg bg-red-600/20 border border-red-500/40 text-red-300 font-mono text-xs font-bold">⚔ FIGHT</button>
                      <button onClick={() => { setGame((p) => ({ ...p, menuIndex: 1 })); handleDemoInput('confirm'); }} className="py-2 rounded-lg bg-amber-600/20 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold">◉ CATCH</button>
                      <button onClick={() => { setGame((p) => ({ ...p, menuIndex: 2 })); handleDemoInput('confirm'); }} className="py-2 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 font-mono text-xs font-bold">♥ HEAL</button>
                      <button onClick={() => { setGame((p) => ({ ...p, menuIndex: 3 })); handleDemoInput('confirm'); }} className="py-2 rounded-lg bg-slate-mid border border-slate-border text-slate-muted font-mono text-xs font-bold">🏃 RUN</button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      <button onClick={() => handleDemoInput('cancel')} className="py-2 rounded-lg bg-slate-mid border border-slate-border text-xs font-mono text-white">Menu</button>
                      <button onClick={() => handleSaveSlot(1)} className="py-2 rounded-lg bg-slate-mid border border-slate-border text-xs font-mono text-emerald-accent">Quick Save</button>
                      <button onClick={handleRestart} className="py-2 rounded-lg bg-slate-mid border border-slate-border text-xs font-mono text-amber-accent">Reset</button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Bezel Footer */}
            {emulator.bezelMode && (
              <div className="mt-3 flex items-center justify-between px-1">
                <span className="text-[9px] font-mono text-slate-muted/60 tracking-[0.2em] uppercase">
                  {wasmReady ? `${loadedRom?.file.name}` : `${preset.starterName} · Lv${game.level}`}
                </span>
                <span className="text-[9px] font-mono text-slate-muted/60">
                  {emulator.speed}x · {emulator.isPlaying ? '60 FPS' : 'PAUSED'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Instant Save Slots + SRAM + Virtual Pad */}
        <div className="space-y-4">
          {/* Save States (Slots 1-4) & Battery SRAM */}
          <div className="p-4 rounded-2xl bg-slate-dark border border-slate-border">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-mono uppercase tracking-wider text-slate-muted">Save States & SRAM</span>
              {wasmReady && (
                <button
                  onClick={handleExportSram}
                  className="flex items-center gap-1 text-[10px] font-mono px-2 py-1 rounded bg-emerald-accent/15 text-emerald-accent border border-emerald-accent/30 hover:bg-emerald-accent/25"
                >
                  <Download className="w-3 h-3" /> .sav
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {[1, 2, 3, 4].map((slotIdx) => {
                const st = wasmStates[slotIdx];
                return (
                  <div key={slotIdx} className="p-2 rounded-xl bg-obsidian border border-slate-border">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-mono font-bold text-white">Slot {slotIdx}</span>
                      {st && <span className="text-[9px] font-mono text-emerald-accent">Saved</span>}
                    </div>
                    {st?.thumbnailUrl && (
                      <img src={st.thumbnailUrl} alt={`Slot ${slotIdx}`} className="w-full h-12 object-cover rounded mb-1.5 border border-slate-border" />
                    )}
                    <div className="flex gap-1">
                      <button
                        onClick={() => handleSaveSlot(slotIdx)}
                        className="flex-1 py-1 rounded bg-slate-mid hover:bg-slate-border text-[10px] font-mono text-white flex items-center justify-center gap-1"
                      >
                        <Save className="w-2.5 h-2.5" /> Save
                      </button>
                      <button
                        onClick={() => handleLoadSlot(slotIdx)}
                        disabled={!st || !wasmReady}
                        className="flex-1 py-1 rounded bg-gba-indigo/20 hover:bg-gba-indigo/30 disabled:opacity-30 text-[10px] font-mono text-gba-indigo"
                      >
                        Load
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {!wasmReady && (
              <div className="mt-3 pt-3 border-t border-slate-border/60">
                <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                  <span className="text-slate-muted flex items-center gap-1"><Heart className="w-3 h-3 text-red-400" /> {preset.starterName} HP</span>
                  <span className="text-white">{game.battleHp.player}/100</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-mid overflow-hidden">
                  <div
                    className="h-full transition-all duration-200"
                    style={{
                      width: `${game.battleHp.player}%`,
                      backgroundColor: game.battleHp.player > 50 ? '#10b981' : game.battleHp.player > 20 ? '#f59e0b' : '#ef4444',
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Tactile Virtual Controller (Works for BOTH Real WASM Core & Demo!) */}
          <div className="p-4 rounded-2xl bg-slate-dark border border-slate-border select-none">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-mono uppercase tracking-wider text-slate-muted">Virtual Pad</span>
              <span className="text-[10px] font-mono text-slate-muted">Arrows / Z / X</span>
            </div>

            <div className="flex items-center justify-between gap-4">
              {/* D-Pad */}
              <div className="relative w-28 h-28 shrink-0">
                <DPadBtn dir="up" onDown={() => handleButtonDown('up')} onUp={() => handleButtonUp('up')} />
                <DPadBtn dir="down" onDown={() => handleButtonDown('down')} onUp={() => handleButtonUp('down')} />
                <DPadBtn dir="left" onDown={() => handleButtonDown('left')} onUp={() => handleButtonUp('left')} />
                <DPadBtn dir="right" onDown={() => handleButtonDown('right')} onUp={() => handleButtonUp('right')} />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-7 h-7 bg-slate-mid rounded-sm border border-slate-border" />
                </div>
              </div>

              {/* L/R + A/B */}
              <div className="flex flex-col items-end gap-4">
                <div className="flex gap-2">
                  <button
                    onPointerDown={() => handleButtonDown('l')}
                    onPointerUp={() => handleButtonUp('l')}
                    onPointerLeave={() => handleButtonUp('l')}
                    className="px-3 py-1 rounded bg-slate-mid border border-slate-border text-[11px] font-mono text-slate-muted hover:text-white active:scale-95 transition-all"
                  >
                    L
                  </button>
                  <button
                    onPointerDown={() => handleButtonDown('r')}
                    onPointerUp={() => handleButtonUp('r')}
                    onPointerLeave={() => handleButtonUp('r')}
                    className="px-3 py-1 rounded bg-slate-mid border border-slate-border text-[11px] font-mono text-slate-muted hover:text-white active:scale-95 transition-all"
                  >
                    R
                  </button>
                </div>

                <div className="flex gap-3 items-end">
                  <button
                    onPointerDown={() => handleButtonDown('b')}
                    onPointerUp={() => handleButtonUp('b')}
                    onPointerLeave={() => handleButtonUp('b')}
                    className="w-11 h-11 rounded-full bg-gradient-to-br from-red-600 to-red-800 text-white font-bold text-sm shadow-lg hover:scale-105 active:scale-95 transition-transform border border-red-400/30"
                  >
                    B
                  </button>
                  <button
                    onPointerDown={() => handleButtonDown('a')}
                    onPointerUp={() => handleButtonUp('a')}
                    onPointerLeave={() => handleButtonUp('a')}
                    className="w-11 h-11 rounded-full bg-gradient-to-br from-emerald-500 to-emerald-700 text-white font-bold text-sm shadow-lg hover:scale-105 active:scale-95 transition-transform border border-emerald-400/30 -mt-3"
                  >
                    A
                  </button>
                </div>
              </div>
            </div>

            {/* Start / Select */}
            <div className="mt-4 flex items-center justify-center gap-4">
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

            <div className="mt-3 pt-3 border-t border-slate-border/60 text-[10px] font-mono text-slate-muted">
              <p className="flex items-center gap-1.5">
                <Shield className="w-3 h-3 text-gba-indigo shrink-0" />
                {wasmReady ? 'Controls routed directly to Libretro core' : 'Load a .gba/.gb/.gbc/.nds ROM for full mGBA/Gambatte/melonDS'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Sub-components ───

function CtrlBtn({ icon: Icon, label, active, onClick }: { icon: typeof Monitor; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-mono transition-all ${
        active
          ? 'bg-slate-mid text-white border border-slate-border shadow-sm'
          : 'text-slate-muted hover:text-white hover:bg-slate-mid/50'
      }`}
    >
      <Icon className="w-3.5 h-3.5" />
      {label}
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
      className={`absolute ${positions[dir]} ${isVertical ? 'w-9 h-10' : 'w-10 h-9'} bg-slate-mid rounded border border-slate-border hover:bg-slate-border active:bg-slate-muted/30 transition-colors flex items-center justify-center`}
    >
      <span className="text-slate-muted text-xs">
        {dir === 'up' ? '▲' : dir === 'down' ? '▼' : dir === 'left' ? '◄' : '►'}
      </span>
    </button>
  );
}
