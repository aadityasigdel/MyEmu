import { useState, useEffect, useCallback } from 'react';
import { Keyboard, RotateCcw, X } from 'lucide-react';
import { useAppStore } from '../store';
import type { KeyAction } from '../types';
import { KEY_ACTION_LABELS, KEY_ACTION_GROUPS } from '../types';

/** Human-readable label for a keyboard key */
function prettyKey(key: string): string {
  const map: Record<string, string> = {
    ' ': 'Space',
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
    Enter: 'Enter',
    Shift: 'Shift',
    Control: 'Ctrl',
    Alt: 'Alt',
    Tab: 'Tab',
    Escape: 'Esc',
    Backspace: '⌫',
    Delete: 'Del',
    CapsLock: 'Caps',
  };
  return map[key] ?? (key.length === 1 ? key.toUpperCase() : key);
}

export function KeybindsPanel() {
  const { keyBindings, setKeyBinding, resetKeyBindings, setShowKeybindsPanel } = useAppStore();
  const [listening, setListening] = useState<KeyAction | null>(null);

  const handleKeyCapture = useCallback(
    (e: KeyboardEvent) => {
      if (!listening) return;
      e.preventDefault();
      e.stopPropagation();
      setKeyBinding(listening, e.key);
      setListening(null);
    },
    [listening, setKeyBinding],
  );

  useEffect(() => {
    if (listening) {
      window.addEventListener('keydown', handleKeyCapture, { capture: true });
      return () => window.removeEventListener('keydown', handleKeyCapture, { capture: true });
    }
  }, [listening, handleKeyCapture]);

  return (
    <div className="p-4 rounded-xl bg-slate-dark border border-slate-border">
      <div className="flex items-center justify-between mb-4 gap-2 flex-wrap">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Keyboard className="w-4 h-4 text-gba-indigo" />
          PC Keyboard Bindings
        </h3>
        <div className="flex items-center gap-2">
          <button
            onClick={resetKeyBindings}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-mid border border-slate-border text-xs font-medium text-slate-muted hover:text-white transition-colors"
          >
            <RotateCcw className="w-3 h-3" /> Reset Defaults
          </button>
          <button
            onClick={() => setShowKeybindsPanel(false)}
            className="text-slate-muted hover:text-white p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {KEY_ACTION_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="text-[11px] font-medium text-slate-muted mb-2 uppercase tracking-wider">
              {group.label}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
              {group.actions.map((action) => {
                const isListening = listening === action;
                return (
                  <div
                    key={action}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg border transition-colors ${
                      isListening
                        ? 'bg-gba-indigo/15 border-gba-indigo/50'
                        : 'bg-obsidian border-slate-border'
                    }`}
                  >
                    <span className="text-xs font-medium text-white">
                      {KEY_ACTION_LABELS[action]}
                    </span>
                    <button
                      onClick={() => setListening(isListening ? null : action)}
                      className={`min-w-[52px] px-2.5 py-1 rounded-md text-xs font-mono font-semibold text-center transition-colors ${
                        isListening
                          ? 'bg-gba-indigo text-white animate-pulse'
                          : 'bg-slate-mid border border-slate-border text-slate-200 hover:border-gba-indigo/60 hover:text-white'
                      }`}
                    >
                      {isListening ? '...' : prettyKey(keyBindings[action])}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {listening && (
        <p className="mt-3 text-xs text-gba-indigo text-center animate-pulse">
          Press any key to bind to <span className="font-semibold">{KEY_ACTION_LABELS[listening]}</span> — or click again to cancel
        </p>
      )}
    </div>
  );
}
