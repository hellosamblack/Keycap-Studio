import { PanelLeft, RotateCcw, SlidersHorizontal } from 'lucide-react';

interface TopBarProps {
  leftOpen: boolean;
  onToggleLeft: () => void;
  finding: string;
  tiltDeg: number;
  onOpenSettings: () => void;
  onResetAll: () => void;
}

export function TopBar({ leftOpen, onToggleLeft, finding, tiltDeg, onOpenSettings, onResetAll }: TopBarProps) {
  const toggleLabel = leftOpen ? 'Hide profile table' : 'Show profile table';
  return (
    <header className="h-[60px] shrink-0 border-b border-ix-line px-4 flex items-center justify-between gap-4 z-30 select-none">
      <div className="flex items-baseline gap-4 min-w-0">
        <h1 className="ix-title max-sm:text-lg whitespace-nowrap">Keycap Studio</h1>
        <p className="hidden md:block text-ix-ink-muted truncate">{finding}</p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleLeft}
          aria-label={toggleLabel}
          aria-expanded={leftOpen}
          title={toggleLabel}
          className="ix-btn ix-btn--icon"
        >
          <PanelLeft />
        </button>
        <button
          type="button"
          onClick={onResetAll}
          aria-label="Reset"
          title="Reset profiles, angle and view"
          className="ix-btn"
        >
          <RotateCcw />
          <span className="hidden sm:inline">Reset</span>
        </button>
        <button type="button" onClick={onOpenSettings} aria-label="Settings" className="ix-btn">
          <SlidersHorizontal />
          <span className="hidden sm:inline">Tilt</span>
          <span className="ix-num font-normal">
            {tiltDeg > 0 ? '+' : ''}
            {tiltDeg.toFixed(1)}°
          </span>
        </button>
      </div>
    </header>
  );
}
