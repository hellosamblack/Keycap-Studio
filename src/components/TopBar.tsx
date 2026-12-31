import { PanelLeft, RotateCcw, SlidersHorizontal } from 'lucide-react';

interface TopBarProps {
  leftOpen: boolean;
  onToggleLeft: () => void;
  tiltDeg: number;
  settingsOpen: boolean;
  onOpenSettings: () => void;
  onResetAll: () => void;
}

export function TopBar({
  leftOpen,
  onToggleLeft,
  tiltDeg,
  settingsOpen,
  onOpenSettings,
  onResetAll,
}: TopBarProps) {
  return (
    <header className="h-[48px] shrink-0 bg-[#10131a] border-b border-white/[0.08] px-3 sm:px-4 flex items-center justify-between gap-4 z-30 select-none">
      {/* Left Zone: Profile sidebar toggle + Single-element Brand Wordmark */}
      <div className="flex items-center gap-2.5 min-w-0 shrink-0">
        <button
          type="button"
          onClick={onToggleLeft}
          aria-label={leftOpen ? 'Hide profile table' : 'Show profile table'}
          title={leftOpen ? 'Hide profile table' : 'Show profile table'}
          className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
            leftOpen
              ? 'bg-white/[0.08] text-white'
              : 'text-[#8e98ad] hover:text-white hover:bg-white/[0.05]'
          }`}
        >
          <PanelLeft className="w-4 h-4" />
        </button>
        <span className="text-[14.5px] font-semibold tracking-[-0.015em] text-[#f1f4fa] whitespace-nowrap shrink-0">
          Keycap Studio
        </span>
      </div>

      {/* Right Zone: Settings modal trigger + Reset */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onResetAll}
          title="Reset profiles, angle, and view"
          className="h-8 px-2.5 rounded-lg text-[12px] font-medium text-[#8e98ad] hover:text-white hover:bg-white/[0.05] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Reset</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          title="Keyboard typing angle & display settings"
          className={`h-8 px-3 rounded-lg text-[12px] font-medium transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer border ${
            settingsOpen
              ? 'bg-[#5da9ff]/15 text-[#96caff] border-[#5da9ff]/40'
              : 'bg-[#171b26] text-[#dce2f0] border-white/[0.09] hover:border-white/[0.2] hover:text-white'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#5da9ff]" />
          <span>Settings</span>
          <span className="font-mono tabular-nums text-[11px] text-[#8d98b0]">
            {tiltDeg > 0 ? `+${tiltDeg.toFixed(1)}°` : `${tiltDeg.toFixed(1)}°`}
          </span>
        </button>
      </div>
    </header>
  );
}
