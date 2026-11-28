import { useRef, useEffect, useState, useCallback } from 'react';
import {
  Monitor, Smartphone, Grid3X3, ScanLine, Zap, Volume2, VolumeX,
  Save, Play, Pause, SkipForward, Music
} from 'lucide-react';
import { useAppStore } from '../store';
import { HARDWARE_PROFILES } from '../data';
import { audioEngine } from '../utils/audio-engine';

// ─── Game Demo Engine ───

interface GameState {
  playerX: number;
  playerY: number;
  playerDir: 0 | 1 | 2 | 3; // up right down left
  map: number[][];
  inBattle: boolean;
  battleHp: { player: number; enemy: number };
  menuOpen: boolean;
  menuIndex: number;
  message: string;
  encounterCooldown: number;
}

const TILE_SIZE = 16;
const MAP_W = 15;
const MAP_H = 10;
const SCALE = 2;

// 0=grass, 1=path, 2=tree, 3=water, 4=house, 5=tall grass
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

const TILE_COLORS: Record<number, string> = {
  0: '#5a8f29', // grass
  1: '#c4a24e', // path
  2: '#2d5016', // tree
  3: '#3366aa', // water
  4: '#8B4513', // house
  5: '#4a7a1f', // tall grass
};

function initGameState(): GameState {
  return {
    playerX: 7, playerY: 4, playerDir: 2,
    map: DEMO_MAP,
    inBattle: false,
    battleHp: { player: 100, enemy: 80 },
    menuOpen: false, menuIndex: 0,
    message: '',
    encounterCooldown: 0,
  };
}

function drawGame(ctx: CanvasRenderingContext2D, state: GameState) {
  const { playerX, playerY, playerDir, map, inBattle, battleHp, menuOpen, menuIndex, message } = state;

  ctx.save();
  ctx.scale(SCALE, SCALE);

  if (!inBattle) {
    // Draw map
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        ctx.fillStyle = TILE_COLORS[map[y][x]] || '#000';
        ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);

        // Tall grass detail
        if (map[y][x] === 5) {
          ctx.fillStyle = '#3d6b18';
          for (let i = 0; i < 3; i++) {
            const gx = x * TILE_SIZE + 3 + i * 5;
            const gy = y * TILE_SIZE + 4;
            ctx.fillRect(gx, gy, 2, 8);
            ctx.fillRect(gx - 1, gy, 1, 3);
          }
        }

        // Tree detail
        if (map[y][x] === 2) {
          ctx.fillStyle = '#1a3a0c';
          ctx.fillRect(x * TILE_SIZE + 5, y * TILE_SIZE + 8, 6, 8);
          ctx.fillStyle = '#3d7a1e';
          ctx.beginPath();
          ctx.arc(x * TILE_SIZE + 8, y * TILE_SIZE + 6, 6, 0, Math.PI * 2);
          ctx.fill();
        }

        // House detail
        if (map[y][x] === 4) {
          ctx.fillStyle = '#A0522D';
          ctx.fillRect(x * TILE_SIZE + 2, y * TILE_SIZE + 4, 12, 10);
          ctx.fillStyle = '#D2691E';
          ctx.fillRect(x * TILE_SIZE + 1, y * TILE_SIZE + 2, 14, 4);
          ctx.fillStyle = '#FFD700';
          ctx.fillRect(x * TILE_SIZE + 5, y * TILE_SIZE + 7, 3, 3);
          ctx.fillStyle = '#654321';
          ctx.fillRect(x * TILE_SIZE + 9, y * TILE_SIZE + 8, 3, 6);
        }

        // Water animation
        if (map[y][x] === 3) {
          ctx.fillStyle = '#4488cc';
          const t = Date.now() / 500;
          for (let i = 0; i < 3; i++) {
            const wy = y * TILE_SIZE + 4 + i * 4 + Math.sin(t + i) * 1.5;
            ctx.fillRect(x * TILE_SIZE + 2, wy, 12, 1);
          }
        }
      }
    }

    // Draw player
    const px = playerX * TILE_SIZE;
    const py = playerY * TILE_SIZE;
    // Body
    ctx.fillStyle = '#e74c3c';
    ctx.fillRect(px + 4, py + 4, 8, 8);
    // Head
    ctx.fillStyle = '#fdd';
    ctx.fillRect(px + 5, py + 1, 6, 5);
    // Hat
    ctx.fillStyle = '#e74c3c';
    ctx.fillRect(px + 4, py, 8, 3);
    // Direction indicator
    ctx.fillStyle = '#222';
    const eyeOffsets = [[6, 2], [9, 5], [6, 7], [4, 5]]; // up, right, down, left
    const eo = eyeOffsets[playerDir];
    ctx.fillRect(px + eo[0], py + eo[1], 2, 2);

    // Draw message
    if (message) {
      ctx.fillStyle = 'rgba(0,0,0,0.8)';
      ctx.fillRect(4, MAP_H * TILE_SIZE - 30, MAP_W * TILE_SIZE - 8, 26);
      ctx.strokeStyle = '#fff';
      ctx.strokeRect(4, MAP_H * TILE_SIZE - 30, MAP_W * TILE_SIZE - 8, 26);
      ctx.fillStyle = '#fff';
      ctx.font = '8px monospace';
      ctx.fillText(message, 10, MAP_H * TILE_SIZE - 14);
    }

    // Menu overlay
    if (menuOpen) {
      const menuX = MAP_W * TILE_SIZE - 70;
      ctx.fillStyle = 'rgba(0,0,0,0.9)';
      ctx.fillRect(menuX, 8, 62, 60);
      ctx.strokeStyle = '#fff';
      ctx.strokeRect(menuX, 8, 62, 60);
      ctx.font = '7px monospace';
      const items = ['POKéMON', 'BAG', 'SAVE', 'EXIT'];
      items.forEach((item, i) => {
        ctx.fillStyle = i === menuIndex ? '#ffcc00' : '#fff';
        ctx.fillText(`${i === menuIndex ? '▶' : ' '} ${item}`, menuX + 4, 22 + i * 13);
      });
    }
  } else {
    // Battle screen
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, MAP_W * TILE_SIZE, MAP_H * TILE_SIZE);

    // Enemy
    ctx.fillStyle = '#9b59b6';
    ctx.fillRect(140, 15, 40, 40);
    ctx.fillStyle = '#fff';
    ctx.font = '7px monospace';
    ctx.fillText('Wild RATTATA', 100, 10);
    // Enemy HP bar
    ctx.fillStyle = '#333';
    ctx.fillRect(100, 60, 80, 6);
    ctx.fillStyle = battleHp.enemy > 30 ? '#2ecc71' : '#e74c3c';
    ctx.fillRect(100, 60, (battleHp.enemy / 80) * 80, 6);
    ctx.fillStyle = '#fff';
    ctx.fillText(`HP: ${battleHp.enemy}/80`, 100, 76);

    // Player mon
    ctx.fillStyle = '#e67e22';
    ctx.fillRect(40, 70, 50, 50);
    ctx.fillStyle = '#fff';
    ctx.fillText('PIKACHU', 20, 68);
    // Player HP bar
    ctx.fillStyle = '#333';
    ctx.fillRect(20, 125, 80, 6);
    ctx.fillStyle = battleHp.player > 30 ? '#2ecc71' : '#e74c3c';
    ctx.fillRect(20, 125, (battleHp.player / 100) * 80, 6);
    ctx.fillText(`HP: ${battleHp.player}/100`, 20, 142);

    // Battle menu
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillRect(4, MAP_H * TILE_SIZE - 36, MAP_W * TILE_SIZE - 8, 32);
    ctx.strokeStyle = '#ffcc00';
    ctx.strokeRect(4, MAP_H * TILE_SIZE - 36, MAP_W * TILE_SIZE - 8, 32);
    const bItems = ['FIGHT', 'BAG', 'POKéMON', 'RUN'];
    bItems.forEach((item, i) => {
      const bx = 10 + (i % 2) * 70;
      const by = MAP_H * TILE_SIZE - 24 + Math.floor(i / 2) * 13;
      ctx.fillStyle = i === menuIndex ? '#ffcc00' : '#fff';
      ctx.fillText(`${i === menuIndex ? '▶' : ' '} ${item}`, bx, by);
    });
  }

  ctx.restore();
}

// ─── Component ───

export function EmulatorView() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [game, setGame] = useState<GameState>(initGameState);
  const gameRef = useRef(game);
  gameRef.current = game;

  const { emulator, toggleSpeed, toggleMute, toggleLcdGrid, toggleScanlines, toggleBezel, setPlaying, activeHardware } = useAppStore();
  const hw = HARDWARE_PROFILES.find((h) => h.id === activeHardware)!;
  const [musicOn, setMusicOn] = useState(false);

  const canvasW = MAP_W * TILE_SIZE * SCALE;
  const canvasH = MAP_H * TILE_SIZE * SCALE;

  // Handle input
  const handleInput = useCallback((action: string) => {
    setGame((prev) => {
      const s = { ...prev };

      if (s.inBattle) {
        // Battle controls
        if (action === 'up' || action === 'left') {
          s.menuIndex = Math.max(0, s.menuIndex - 1);
          audioEngine.playMenuMove();
        } else if (action === 'down' || action === 'right') {
          s.menuIndex = Math.min(3, s.menuIndex + 1);
          audioEngine.playMenuMove();
        } else if (action === 'confirm') {
          audioEngine.playMenuSelect();
          if (s.menuIndex === 0) {
            // FIGHT
            const dmg = 10 + Math.floor(Math.random() * 15);
            s.battleHp = { ...s.battleHp, enemy: Math.max(0, s.battleHp.enemy - dmg) };
            audioEngine.playHit();
            if (s.battleHp.enemy <= 0) {
              s.inBattle = false;
              s.battleHp = { player: 100, enemy: 80 };
              s.menuIndex = 0;
              s.message = 'Wild RATTATA fainted! You won!';
              audioEngine.playVictory();
              setTimeout(() => setGame((p) => ({ ...p, message: '' })), 2500);
            } else {
              // Enemy attacks back
              const eDmg = 5 + Math.floor(Math.random() * 10);
              s.battleHp = { ...s.battleHp, player: Math.max(0, s.battleHp.player - eDmg) };
              if (s.battleHp.player <= 0) {
                s.inBattle = false;
                s.battleHp = { player: 100, enemy: 80 };
                s.message = 'PIKACHU fainted... You blacked out!';
                setTimeout(() => setGame((p) => ({ ...p, message: '' })), 2500);
              }
            }
          } else if (s.menuIndex === 3) {
            // RUN
            s.inBattle = false;
            s.menuIndex = 0;
            s.message = 'Got away safely!';
            setTimeout(() => setGame((p) => ({ ...p, message: '' })), 1500);
          }
        } else if (action === 'cancel') {
          s.inBattle = false;
          s.menuIndex = 0;
          s.message = 'Got away safely!';
          audioEngine.playBlip(400, 0.1);
          setTimeout(() => setGame((p) => ({ ...p, message: '' })), 1500);
        }
        return s;
      }

      if (s.menuOpen) {
        if (action === 'up') { s.menuIndex = Math.max(0, s.menuIndex - 1); audioEngine.playMenuMove(); }
        else if (action === 'down') { s.menuIndex = Math.min(3, s.menuIndex + 1); audioEngine.playMenuMove(); }
        else if (action === 'cancel') { s.menuOpen = false; audioEngine.playBlip(400, 0.1); }
        else if (action === 'confirm') {
          audioEngine.playMenuSelect();
          if (s.menuIndex === 2) { s.message = 'Game saved!'; setTimeout(() => setGame((p) => ({ ...p, message: '' })), 1500); }
          if (s.menuIndex === 3) { s.menuOpen = false; }
          s.menuOpen = false;
        }
        return s;
      }

      // Movement
      let nx = s.playerX, ny = s.playerY;
      if (action === 'up') { ny--; s.playerDir = 0; }
      else if (action === 'right') { nx++; s.playerDir = 1; }
      else if (action === 'down') { ny++; s.playerDir = 2; }
      else if (action === 'left') { nx--; s.playerDir = 3; }
      else if (action === 'confirm') {
        s.message = 'Nothing interesting here...';
        audioEngine.playBlip(600, 0.06);
        setTimeout(() => setGame((p) => ({ ...p, message: '' })), 1500);
        return s;
      }
      else if (action === 'cancel') {
        s.menuOpen = true;
        s.menuIndex = 0;
        audioEngine.playMenuSelect();
        return s;
      }

      // Bounds & collision
      if (nx >= 0 && nx < MAP_W && ny >= 0 && ny < MAP_H) {
        const tile = s.map[ny][nx];
        if (tile !== 2 && tile !== 3) { // not tree or water
          s.playerX = nx;
          s.playerY = ny;
          audioEngine.playFootstep();

          // Tall grass encounter
          if (tile === 5 && s.encounterCooldown <= 0 && Math.random() < 0.15) {
            s.inBattle = true;
            s.battleHp = { player: 100, enemy: 80 };
            s.menuIndex = 0;
            s.encounterCooldown = 5;
            audioEngine.playEncounter();
          }
          s.encounterCooldown = Math.max(0, s.encounterCooldown - 1);
        }
      }

      return s;
    });
  }, []);

  // Keyboard handler
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const keyMap: Record<string, string> = {
        'w': 'up', 'ArrowUp': 'up',
        's': 'down', 'ArrowDown': 'down',
        'a': 'left', 'ArrowLeft': 'left',
        'd': 'right', 'ArrowRight': 'right',
        'z': 'confirm', 'Enter': 'confirm',
        'x': 'cancel', 'Escape': 'cancel',
      };
      const action = keyMap[e.key];
      if (action) {
        e.preventDefault();
        handleInput(action);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleInput]);

  // Render loop
  useEffect(() => {
    let raf: number;
    const render = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d')!;
        ctx.clearRect(0, 0, canvasW, canvasH);
        drawGame(ctx, gameRef.current);
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [canvasW, canvasH]);

  // Mute sync
  useEffect(() => {
    audioEngine.setMuted(emulator.muted);
  }, [emulator.muted]);

  const toggleMusic = () => {
    if (musicOn) { audioEngine.stopMusic(); setMusicOn(false); }
    else { audioEngine.startMusic(); setMusicOn(true); }
  };

  return (
    <div className="p-6 animate-slide-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Monitor className="w-5 h-5" style={{ color: hw.color }} />
            Emulator Viewport
          </h2>
          <p className="text-xs text-slate-muted font-mono mt-1">
            {hw.fullName} · {hw.generations} · {hw.screenWidth}×{hw.screenHeight}
          </p>
        </div>
        {/* Controls bar */}
        <div className="flex items-center gap-2">
          <CtrlBtn icon={emulator.bezelMode ? Smartphone : Monitor} label={emulator.bezelMode ? 'Bezel' : 'Clean'} active={emulator.bezelMode} onClick={toggleBezel} />
          <CtrlBtn icon={Grid3X3} label="LCD" active={emulator.lcdGrid} onClick={toggleLcdGrid} />
          <CtrlBtn icon={ScanLine} label="Scan" active={emulator.scanlines} onClick={toggleScanlines} />
          <CtrlBtn icon={Zap} label={`${emulator.speed}x`} active={emulator.speed === 2} onClick={toggleSpeed} />
          <CtrlBtn icon={emulator.muted ? VolumeX : Volume2} label={emulator.muted ? 'Muted' : 'Audio'} active={!emulator.muted} onClick={toggleMute} />
          <CtrlBtn icon={Music} label={musicOn ? 'Stop' : 'Music'} active={musicOn} onClick={toggleMusic} />
        </div>
      </div>

      {/* Viewport */}
      <div className="flex flex-col items-center">
        <div className={`relative ${emulator.bezelMode ? 'p-6 rounded-2xl' : 'p-2 rounded-lg'} transition-all`}
          style={emulator.bezelMode ? {
            background: 'linear-gradient(145deg, #2a1f4e, #1a1040)',
            border: `2px solid ${hw.color}44`,
            boxShadow: `0 0 30px ${hw.color}22, inset 0 0 60px rgba(0,0,0,0.5)`,
          } : { background: '#0d1117', border: '1px solid #30363d' }}
        >
          {/* Bezel details */}
          {emulator.bezelMode && (
            <div className="flex items-center justify-between mb-3 px-2">
              <span className="text-[9px] font-mono text-slate-muted tracking-widest uppercase">
                PokéDeck · {hw.name}
              </span>
              <div className="flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: hw.color }} />
                <span className="text-[8px] font-mono" style={{ color: hw.color }}>PWR</span>
              </div>
            </div>
          )}

          {/* Screen */}
          <div className="relative bg-black rounded overflow-hidden" style={{ width: canvasW, height: canvasH }}>
            <canvas
              ref={canvasRef}
              width={canvasW}
              height={canvasH}
              className="block"
            />
            {/* LCD Grid overlay */}
            {emulator.lcdGrid && (
              <div className="absolute inset-0 lcd-grid" />
            )}
            {/* Scanlines overlay */}
            {emulator.scanlines && (
              <div className="absolute inset-0 scanlines" />
            )}
          </div>

          {/* Bezel bottom label */}
          {emulator.bezelMode && (
            <div className="mt-3 text-center">
              <span className="text-[8px] font-mono text-slate-muted/50 tracking-[0.3em] uppercase">
                PokéDeck Field & Battle Demo
              </span>
            </div>
          )}
        </div>

        {/* On-screen controls */}
        <div className="mt-6 flex items-center gap-12">
          {/* D-Pad */}
          <div className="relative w-28 h-28">
            <DPadBtn dir="up" onClick={() => handleInput('up')} />
            <DPadBtn dir="down" onClick={() => handleInput('down')} />
            <DPadBtn dir="left" onClick={() => handleInput('left')} />
            <DPadBtn dir="right" onClick={() => handleInput('right')} />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-7 h-7 bg-slate-mid rounded-sm border border-slate-border" />
            </div>
          </div>

          {/* A/B buttons */}
          <div className="flex gap-3 items-end">
            <button onClick={() => handleInput('cancel')}
              className="w-12 h-12 rounded-full bg-gradient-to-br from-red-600 to-red-800 text-white font-bold text-sm shadow-lg hover:scale-105 active:scale-95 transition-transform border border-red-500/30">
              B
            </button>
            <button onClick={() => handleInput('confirm')}
              className="w-12 h-12 rounded-full bg-gradient-to-br from-green-600 to-green-800 text-white font-bold text-sm shadow-lg hover:scale-105 active:scale-95 transition-transform border border-green-500/30 -mt-4">
              A
            </button>
          </div>

          {/* L/R */}
          <div className="flex flex-col gap-2">
            <button onClick={() => handleInput('cancel')}
              className="px-4 py-1.5 rounded bg-slate-mid border border-slate-border text-xs font-mono text-slate-muted hover:text-white transition-colors">
              L
            </button>
            <button onClick={() => handleInput('confirm')}
              className="px-4 py-1.5 rounded bg-slate-mid border border-slate-border text-xs font-mono text-slate-muted hover:text-white transition-colors">
              R
            </button>
          </div>
        </div>

        {/* Controls help */}
        <div className="mt-4 text-center text-[10px] font-mono text-slate-muted space-y-1">
          <p>WASD / Arrow Keys to move · Z / Enter = A (Confirm) · X / Esc = B (Cancel/Menu)</p>
          <p>Walk in tall grass for wild encounters · Battle with FIGHT or RUN away</p>
        </div>
      </div>
    </div>
  );
}

// ─── Sub-components ───

function CtrlBtn({ icon: Icon, label, active, onClick }: { icon: typeof Monitor; label: string; active: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-mono transition-all ${
        active ? 'bg-slate-mid text-white border border-slate-border' : 'text-slate-muted hover:text-white hover:bg-slate-mid/50'
      }`}>
      <Icon className="w-3.5 h-3.5" />
      {label}
    </button>
  );
}

function DPadBtn({ dir, onClick }: { dir: 'up' | 'down' | 'left' | 'right'; onClick: () => void }) {
  const positions: Record<string, string> = {
    up: 'top-0 left-1/2 -translate-x-1/2',
    down: 'bottom-0 left-1/2 -translate-x-1/2',
    left: 'left-0 top-1/2 -translate-y-1/2',
    right: 'right-0 top-1/2 -translate-y-1/2',
  };
  const isVertical = dir === 'up' || dir === 'down';

  return (
    <button onClick={onClick}
      className={`absolute ${positions[dir]} ${isVertical ? 'w-9 h-10' : 'w-10 h-9'} bg-slate-mid rounded border border-slate-border hover:bg-slate-border active:bg-slate-muted/30 transition-colors flex items-center justify-center`}>
      <span className="text-slate-muted text-xs">
        {dir === 'up' ? '▲' : dir === 'down' ? '▼' : dir === 'left' ? '◄' : '►'}
      </span>
    </button>
  );
}
