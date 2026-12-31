import { useEffect } from 'react';
import { X } from 'lucide-react';
import { getAngleBoardLabel, KEYBOARD_ANGLE_PRESETS } from '../data/profiles';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  tiltDeg: number;
  onTiltChange: (deg: number) => void;
  showSpacebar: boolean;
  onToggleShowSpacebar: () => void;
}

export function SettingsModal({
  open,
  onClose,
  tiltDeg,
  onTiltChange,
  showSpacebar,
  onToggleShowSpacebar,
}: SettingsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const boardDesc = getAngleBoardLabel(tiltDeg);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[3px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] rounded-2xl bg-[#121620] border border-white/[0.12] shadow-[0_24px_64px_rgba(0,0,0,0.65)] overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <h2 id="settings-modal-title" className="text-[14px] font-semibold text-[#f1f4fa]">
            Keyboard &amp; Display Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#8e98ad] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5 max-h-[78vh] overflow-y-auto studio-scroll">
          {/* 1. Keyboard Typing Angle */}
          <section className="space-y-3">
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <h3 className="text-[12.5px] font-semibold text-[#e6ecf7]">Keyboard Typing Angle</h3>
                <p className="text-[11px] text-[#808ba3]">{boardDesc}</p>
              </div>
              <span className="font-mono tabular-nums text-[14px] font-semibold text-[#5da9ff]">
                {tiltDeg > 0 ? `+${tiltDeg.toFixed(1)}°` : `${tiltDeg.toFixed(1)}°`}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {KEYBOARD_ANGLE_PRESETS.map((preset) => {
                const active = Math.abs(preset.angle - tiltDeg) < 0.06;
                return (
                  <button
                    key={preset.angle}
                    type="button"
                    onClick={() => onTiltChange(preset.angle)}
                    title={preset.boards}
                    className={`py-2 px-2.5 rounded-lg text-left border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#5da9ff]/15 border-[#5da9ff]/50 text-[#96caff]'
                        : 'bg-[#0c0f16] border-white/[0.07] text-[#a7b1c4] hover:text-white hover:border-white/[0.16]'
                    }`}
                  >
                    <div className="font-mono tabular-nums text-[12px] font-semibold">
                      {preset.label}
                    </div>
                    <div className="text-[10px] text-[#7c879f] truncate mt-0.5">
                      {preset.boards.split('(')[0].trim()}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5 pt-1">
              <input
                type="range"
                min={-6}
                max={12}
                step={0.2}
                value={tiltDeg}
                onChange={(e) => onTiltChange(parseFloat(e.target.value))}
                aria-label="Keyboard typing angle slider"
                className="studio-range"
              />
              <div className="flex items-center justify-between text-[10.5px] font-mono tabular-nums text-[#78829a]">
                <span>−6.0°</span>
                <span>0.0°</span>
                <span>+6.0°</span>
                <span>+12.0°</span>
              </div>
            </div>
          </section>

          {/* 2. Layout Preferences */}
          <section className="pt-4 border-t border-white/[0.08] space-y-3">
            <h3 className="text-[12.5px] font-semibold text-[#e6ecf7]">Layout Preferences</h3>

            <button
              type="button"
              role="switch"
              aria-checked={showSpacebar}
              onClick={onToggleShowSpacebar}
              className="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0c0f16] border border-white/[0.07] hover:border-white/[0.14] text-left transition-colors cursor-pointer"
            >
              <div>
                <div className="text-[12px] font-medium text-[#edf1f9]">Show Spacebar Row</div>
                <div className="text-[11px] text-[#7a849c]">
                  Include the convex bottom thumb spacebar row in comparisons
                </div>
              </div>
              <span
                className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                  showSpacebar ? 'bg-[#5da9ff]' : 'bg-white/[0.14]'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${
                    showSpacebar ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>
          </section>

          {/* 3. Quiet Shortcuts Reference */}
          <section className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#7c869d]">
            <span><strong className="font-mono text-[#b5bfd4]">1–4</strong> Views</span>
            <span><strong className="font-mono text-[#b5bfd4]">T</strong> Topo</span>
            <span><strong className="font-mono text-[#b5bfd4]">L</strong> Lines</span>
            <span><strong className="font-mono text-[#b5bfd4]">C</strong> Cutaway</span>
            <span><strong className="font-mono text-[#b5bfd4]">R</strong> Recenter</span>
          </section>
        </div>
      </div>
    </div>
  );
}
