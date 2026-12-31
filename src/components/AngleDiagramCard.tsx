import { ROW_LABELS, ROW_NAMES } from '../data/profiles';

interface AngleDiagramCardProps {
  focusRow: number;
  tiltDeg: number;
}

export function AngleDiagramCard({ focusRow, tiltDeg }: AngleDiagramCardProps) {
  const tiltStr = tiltDeg > 0 ? `+${tiltDeg.toFixed(1)}°` : `${tiltDeg.toFixed(1)}°`;

  return (
    <div className="p-2.5 bg-ix-bg border-y border-ix-line space-y-2 select-none">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="font-semibold text-ix-ink">Angle Reference Diagram</span>
        <span className="font-mono tabular-nums text-ix-ink-muted">
          {ROW_LABELS[focusRow]} Row · Tilt {tiltStr}
        </span>
      </div>

      {/* Dual CAD Schematic: Side View (Sagittal) + Front View (Coronal) */}
      <div className="grid grid-cols-[1.55fr_1fr] gap-2">
        {/* Side View (Sagittal) */}
        <div className="">
          <div className="text-sm font-mono text-ix-ink-muted mb-0.5 flex items-center justify-between">
            <span>Side View (Back → Front)</span>
            <span className="text-ix-accent-text">varies by row</span>
          </div>
          <svg viewBox="0 0 220 116" className="w-full h-auto block" role="img" aria-label="Side view keycap angle definitions">

            {/* Flat Desk horizontal reference line */}
            <line x1="12" y1="98" x2="208" y2="98" stroke="var(--ix-control-border)" strokeWidth="1" strokeDasharray="3 3" />
            <text x="14" y="109" fill="var(--ix-ink-muted)" fontSize="8" fontFamily="var(--ix-font-mono)">Desk 0°</text>

            {/* Tilted Keyboard Plate (+6° sloping down toward front/right) */}
            <line x1="20" y1="80" x2="198" y2="98" stroke="var(--ix-control-border)" strokeWidth="1.5" />
            <text x="144" y="109" fill="var(--ix-ink-muted)" fontSize="8" fontFamily="var(--ix-font-mono)">Plate ({tiltStr})</text>

            {/* Keycap Side Profile sitting on tilted plate */}
            {/* Base back=(58,84) Base front=(156,94) Top back=(76,28) Top front=(140,46) */}
            <path
              d="M 58 84 L 76 28 Q 108 42 140 46 L 156 94 Z"
              fill="var(--ix-surface-2)"
              stroke="var(--ix-ink)"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />

            {/* Plate-parallel reference line through Top Back (76,28) parallel to plate slope (+10px y over 100px x) */}
            <line x1="68" y1="27" x2="192" y2="39.5" stroke="var(--ix-accent)" strokeWidth="1" strokeDasharray="3 2.5" opacity="0.8" />

            {/* True Desk-Horizontal reference line through Top Back (76,28) */}
            <line x1="68" y1="28" x2="192" y2="28" stroke="var(--ix-accent)" strokeWidth="1" strokeDasharray="2.5 2.5" opacity="0.75" />

            {/* Extended Top Face Slope line through (76,28) -> (140,46) -> (186,59) */}
            <line x1="76" y1="28" x2="188" y2="59.5" stroke="var(--ix-ink)" strokeWidth="1.25" />

            {/* Effective Angle Arc (Desk horizontal -> Top Face) */}
            <path d="M 164 28 A 88 88 0 0 1 160.5 51.8" fill="none" stroke="var(--ix-accent)" strokeWidth="1.6" />
            <text x="167" y="42" fill="var(--ix-ink)" fontSize="8.5" fontFamily="var(--ix-font-mono)">Eff°</text>

            {/* Top Angle Arc (Plate-parallel -> Top Face) */}
            <path d="M 128 33.2 A 52 52 0 0 1 125.6 42.0" fill="none" stroke="var(--ix-accent)" strokeWidth="1.6" />
            <text x="115" y="22" fill="var(--ix-ink)" fontSize="8.5" fontFamily="var(--ix-font-mono)">Top°</text>

            {/* Rear Wall vertical reference & Rear Wall Angle Arc */}
            <line x1="58" y1="84" x2="58" y2="32" stroke="var(--ix-accent)" strokeWidth="0.95" strokeDasharray="2.5 2.5" opacity="0.75" />
            <path d="M 58 58 A 26 26 0 0 1 66 59.3" fill="none" stroke="var(--ix-accent)" strokeWidth="1.5" />
            <text x="17" y="55" fill="var(--ix-ink)" fontSize="8.5" fontFamily="var(--ix-font-mono)">Rear°</text>

            {/* Front Wall vertical reference & Front Wall Angle Arc */}
            <line x1="156" y1="94" x2="156" y2="48" stroke="var(--ix-accent)" strokeWidth="0.95" strokeDasharray="2.5 2.5" opacity="0.75" />
            <path d="M 156 68 A 26 26 0 0 0 147.8 69.3" fill="none" stroke="var(--ix-accent)" strokeWidth="1.5" />
            <text x="160" y="76" fill="var(--ix-ink)" fontSize="8.5" fontFamily="var(--ix-font-mono)">Frt°</text>
          </svg>
        </div>

        {/* Front View (Coronal) */}
        <div className="">
          <div className="text-sm font-mono text-ix-ink-muted mb-0.5">
            Front View (L → R)
          </div>
          <svg viewBox="0 0 132 116" className="w-full h-auto block" role="img" aria-label="Front view side wall angle definition">

            {/* Base Plate */}
            <line x1="10" y1="94" x2="122" y2="94" stroke="var(--ix-control-border)" strokeWidth="1.5" />

            {/* Keycap Front Profile */}
            <path
              d="M 20 94 L 38 34 Q 66 44 94 34 L 112 94 Z"
              fill="var(--ix-surface-2)"
              stroke="var(--ix-ink)"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />

            {/* Vertical reference at right base */}
            <line x1="112" y1="94" x2="112" y2="34" stroke="var(--ix-accent)" strokeWidth="1" strokeDasharray="2.5 2.5" opacity="0.8" />

            {/* Side Wall Angle Arc */}
            <path d="M 112 64 A 30 30 0 0 0 103.4 65.3" fill="none" stroke="var(--ix-accent)" strokeWidth="1.6" />
            <text x="66" y="75" fill="var(--ix-ink)" fontSize="8.5" textAnchor="middle" fontFamily="var(--ix-font-mono)">Side°</text>
            <text x="66" y="108" fill="var(--ix-ink-muted)" fontSize="8" textAnchor="middle" fontFamily="var(--ix-font-mono)">Wall taper</text>
          </svg>
        </div>
      </div>

      {/* Crisp Color-Keyed Legend */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm leading-snug text-ix-ink-muted pt-0.5">
        <div>
          <span className="font-mono text-ix-ink">Top°</span> Keycap sculpt vs plate
        </div>
        <div>
          <span className="font-mono text-ix-ink">Eff°</span> Top° + Board Tilt vs desk
        </div>
        <div>
          <span className="font-mono text-ix-ink">Side°</span> Left/right wall draft
        </div>
        <div>
          <span className="font-mono text-ix-ink">Rear°</span> /{' '}
          <span className="font-mono text-ix-ink">Frt°</span> Wall slope
        </div>
      </div>
      <div className="text-sm text-ix-ink-muted pt-0.5 border-t border-ix-line">
        Angles and front/rear heights change with the row. Now measuring <span className="text-ix-ink font-semibold">{ROW_NAMES[focusRow]}</span>.
      </div>
    </div>
  );
}
