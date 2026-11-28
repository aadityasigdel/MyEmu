import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode, CSSProperties } from 'react';

export type PadButton =
  | 'up' | 'down' | 'left' | 'right'
  | 'a' | 'b' | 'l' | 'r' | 'start' | 'select';

interface VirtualControllerProps {
  onDown: (btn: PadButton) => void;
  onUp: (btn: PadButton) => void;
  /** 0.2 - 1 */
  opacity: number;
  haptics: boolean;
  speed: number;
  onToggleSpeed: () => void;
}

function buzz(enabled: boolean, ms = 10) {
  if (enabled && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try { navigator.vibrate(ms); } catch { /* ignore */ }
  }
}

/** A button that stays pressed until the finger lifts, even if the finger slides off it. */
function HoldButton({
  btn, onDown, onUp, haptics, className, style, label, children,
}: {
  btn: PadButton;
  onDown: (b: PadButton) => void;
  onUp: (b: PadButton) => void;
  haptics: boolean;
  className: string;
  style?: CSSProperties;
  label: string;
  children: ReactNode;
}) {
  const [pressed, setPressed] = useState(false);
  const downRef = useRef(false);

  const start = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    if (downRef.current) return;
    downRef.current = true;
    setPressed(true);
    buzz(haptics);
    onDown(btn);
  };
  const end = () => {
    if (!downRef.current) return;
    downRef.current = false;
    setPressed(false);
    onUp(btn);
  };

  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={start}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onContextMenu={(e) => e.preventDefault()}
      style={style}
      className={`touch-none select-none outline-none transition-transform ${
        pressed ? 'scale-90 brightness-150' : ''
      } ${className}`}
    >
      {children}
    </button>
  );
}

/**
 * One touch zone for the whole D-pad (like MyBoy / MyGBA): slide your thumb around
 * without lifting. Diagonals only trigger in the 45-degree band, so plain
 * up/down/left/right stays easy to hit.
 */
function DPad({
  onDown, onUp, haptics,
}: { onDown: VirtualControllerProps['onDown']; onUp: VirtualControllerProps['onUp']; haptics: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const held = useRef<Set<PadButton>>(new Set());
  const [active, setActive] = useState<Set<PadButton>>(new Set());

  const apply = (next: Set<PadButton>) => {
    let changed = false;
    held.current.forEach((b) => { if (!next.has(b)) { onUp(b); changed = true; } });
    next.forEach((b) => { if (!held.current.has(b)) { onDown(b); changed = true; } });
    if (changed) {
      if (next.size > 0) buzz(haptics, 6);
      held.current = next;
      setActive(new Set(next));
    }
  };

  const update = (clientX: number, clientY: number) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = (clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const dy = (clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    const ax = Math.abs(dx);
    const ay = Math.abs(dy);
    const next = new Set<PadButton>();
    const DEAD = 0.22;
    const RATIO = 0.55;
    if (ax >= DEAD && ax >= ay * RATIO) next.add(dx < 0 ? 'left' : 'right');
    if (ay >= DEAD && ay >= ax * RATIO) next.add(dy < 0 ? 'up' : 'down');
    apply(next);
  };

  const release = () => apply(new Set());

  const arm = (on: boolean) => (on ? 'bg-white/45' : 'bg-white/15');

  return (
    <div
      ref={ref}
      role="group"
      aria-label="Directional pad"
      className="relative touch-none select-none"
      style={{ width: 'clamp(140px, min(46vw, 40dvh), 230px)', aspectRatio: '1 / 1' }}
      onPointerDown={(e) => {
        e.preventDefault();
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
        update(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) update(e.clientX, e.clientY);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* base disc to give a big, forgiving touch target */}
      <div className="absolute inset-0 rounded-full bg-black/25 border border-white/15" />
      {/* plus-shaped arms */}
      <div className={`absolute left-[34%] right-[34%] top-[4%] h-[38%] rounded-t-lg border border-white/25 ${arm(active.has('up'))}`} />
      <div className={`absolute left-[34%] right-[34%] bottom-[4%] h-[38%] rounded-b-lg border border-white/25 ${arm(active.has('down'))}`} />
      <div className={`absolute top-[34%] bottom-[34%] left-[4%] w-[38%] rounded-l-lg border border-white/25 ${arm(active.has('left'))}`} />
      <div className={`absolute top-[34%] bottom-[34%] right-[4%] w-[38%] rounded-r-lg border border-white/25 ${arm(active.has('right'))}`} />
      <div className="absolute left-[34%] right-[34%] top-[34%] bottom-[34%] bg-white/20 border border-white/25" />
      {/* arrow glyphs */}
      <span className="absolute left-1/2 top-[12%] -translate-x-1/2 text-white/80 text-base pointer-events-none">▲</span>
      <span className="absolute left-1/2 bottom-[12%] -translate-x-1/2 text-white/80 text-base pointer-events-none">▼</span>
      <span className="absolute top-1/2 left-[12%] -translate-y-1/2 text-white/80 text-base pointer-events-none">◄</span>
      <span className="absolute top-1/2 right-[12%] -translate-y-1/2 text-white/80 text-base pointer-events-none">►</span>
    </div>
  );
}

export function VirtualController({
  onDown, onUp, opacity, haptics, speed, onToggleSpeed,
}: VirtualControllerProps) {
  const face = 'clamp(64px, min(21vw, 17dvh), 100px)';
  const pill = 'bg-white/20 border border-white/30 text-white/90 font-bold backdrop-blur-sm';

  return (
    <div className="relative w-full h-full" style={{ opacity }}>
      {/* Shoulders */}
      <div className="absolute top-1 left-3 pointer-events-auto">
        <HoldButton btn="l" label="L shoulder" onDown={onDown} onUp={onUp} haptics={haptics}
          className={`${pill} px-10 py-4 rounded-xl text-base`}>L</HoldButton>
      </div>
      <div className="absolute top-1 right-3 pointer-events-auto">
        <HoldButton btn="r" label="R shoulder" onDown={onDown} onUp={onUp} haptics={haptics}
          className={`${pill} px-10 py-4 rounded-xl text-base`}>R</HoldButton>
      </div>

      {/* Fast-forward toggle */}
      <div className="absolute top-1 left-1/2 -translate-x-1/2 pointer-events-auto">
        <button
          type="button"
          onClick={onToggleSpeed}
          aria-label="Toggle fast forward"
          className={`px-4 py-3 rounded-xl text-xs font-mono border backdrop-blur-sm touch-none ${
            speed > 1 ? 'bg-emerald-500/40 border-emerald-300/60 text-white' : 'bg-white/15 border-white/25 text-white/80'
          }`}
        >
          ▶▶ {speed}x
        </button>
      </div>

      {/* D-pad */}
      <div className="absolute left-3 top-1/2 -translate-y-[45%] pointer-events-auto">
        <DPad onDown={onDown} onUp={onUp} haptics={haptics} />
      </div>

      {/* A / B */}
      <div className="absolute right-3 top-1/2 -translate-y-[45%] pointer-events-auto"
        style={{ width: `calc(${face} * 2.05)`, height: `calc(${face} * 2.05)` }}>
        <HoldButton btn="b" label="B button" onDown={onDown} onUp={onUp} haptics={haptics}
          style={{ width: face, height: face }}
          className="absolute left-0 bottom-0 rounded-full bg-red-600/70 border border-red-300/60 text-white font-bold text-xl">B</HoldButton>
        <HoldButton btn="a" label="A button" onDown={onDown} onUp={onUp} haptics={haptics}
          style={{ width: face, height: face }}
          className="absolute right-0 top-0 rounded-full bg-emerald-600/70 border border-emerald-300/60 text-white font-bold text-xl">A</HoldButton>
      </div>

      {/* Select / Start */}
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-4 pointer-events-auto">
        <HoldButton btn="select" label="Select" onDown={onDown} onUp={onUp} haptics={haptics}
          className={`${pill} px-6 py-3.5 rounded-full text-xs tracking-wider`}>SELECT</HoldButton>
        <HoldButton btn="start" label="Start" onDown={onDown} onUp={onUp} haptics={haptics}
          className={`${pill} px-6 py-3.5 rounded-full text-xs tracking-wider`}>START</HoldButton>
      </div>
    </div>
  );
}
