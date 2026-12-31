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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ix-bg/70"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ix-float ix-dialog studio-scroll max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h2 id="settings-modal-title" style={{ marginBottom: 0 }}>
              Typing angle <span className="ix-num font-normal">{tiltDeg > 0 ? '+' : ''}{tiltDeg.toFixed(1)}°</span>
            </h2>
            <p className="text-ix-ink-muted">{boardDesc}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close settings" className="ix-btn ix-btn--icon shrink-0">
            <X />
          </button>
        </div>

        <input
          type="range"
          min={-6}
          max={12}
          step={0.2}
          value={tiltDeg}
          onChange={(e) => onTiltChange(parseFloat(e.target.value))}
          aria-label="Keyboard typing angle"
          className="w-full"
        />

        <div className="mt-3 grid sm:grid-cols-2 gap-x-6">
          {KEYBOARD_ANGLE_PRESETS.map((preset) => {
            const active = Math.abs(preset.angle - tiltDeg) < 0.06;
            return (
              <button
                key={preset.angle}
                type="button"
                aria-pressed={active}
                onClick={() => onTiltChange(preset.angle)}
                title={preset.boards}
                className={`min-h-9 flex items-baseline gap-3 py-1.5 border-b text-left cursor-pointer ${
                  active
                    ? 'border-ix-accent text-ix-ink'
                    : 'border-ix-line text-ix-ink-muted hover:text-ix-ink'
                }`}
              >
                <span className="ix-num shrink-0">{preset.label}</span>
                <span className="truncate">{preset.boards.split('(')[0].trim()}</span>
              </button>
            );
          })}
        </div>

        <label className="mt-6 flex items-center gap-3 cursor-pointer">
          <input type="checkbox" checked={showSpacebar} onChange={onToggleShowSpacebar} />
          Compare the spacebar row too
        </label>

        <p className="mt-6 pt-4 border-t border-ix-line text-sm text-ix-ink-muted">
          Keys: <span className="ix-mono">1–4</span> views, <span className="ix-mono">T</span> depth map,{' '}
          <span className="ix-mono">L</span> contour lines, <span className="ix-mono">C</span> cutaway,{' '}
          <span className="ix-mono">R</span> recenter
        </p>
      </div>
    </div>
  );
}
