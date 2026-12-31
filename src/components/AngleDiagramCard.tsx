import { ROW_LABELS, ROW_NAMES } from '../data/profiles';

interface AngleDiagramCardProps {
  focusRow: number;
  tiltDeg: number;
}

export function AngleDiagramCard({ focusRow, tiltDeg }: AngleDiagramCardProps) {
  const tiltStr = tiltDeg > 0 ? `+${tiltDeg.toFixed(1)}°` : `${tiltDeg.toFixed(1)}°`;

  return (
    <div className="p-2.5 bg-[#0a0d14] border-y border-white/[0.08] space-y-2 select-none">
      <div className="flex items-center justify-between gap-2 text-[10px]">
        <span className="font-semibold text-[#d7dfee]">Angle Reference Diagram</span>
        <span className="font-mono tabular-nums text-[#7e8ba6]">
          {ROW_LABELS[focusRow]} Row · Tilt {tiltStr}
        </span>
      </div>

      {/* Dual CAD Schematic: Side View (Sagittal) + Front View (Coronal) */}
      <div className="grid grid-cols-[1.55fr_1fr] gap-2">
        {/* Side View (Sagittal) */}
        <div className="rounded-lg bg-[#0f131d] border border-white/[0.07] p-1.5">
          <div className="text-[9px] font-mono text-[#7a86a0] mb-0.5 flex items-center justify-between">
            <span>Side View (Back → Front)</span>
            <span className="text-[#5da9ff]">varies by row</span>
          </div>
          <svg viewBox="0 0 220 116" className="w-full h-auto block" role="img" aria-label="Side view keycap angle definitions">
            {/* Subtle CAD grid */}
            <defs>
              <pattern id="cadGridSide" width="16" height="16" patternUnits="userSpaceOnUse">
                <path d="M 16 0 L 0 0 0 16" fill="none" stroke="rgba(255,255,255,0.035)" strokeWidth="0.7" />
              </pattern>
            </defs>
            <rect x="0" y="0" width="220" height="116" fill="url(#cadGridSide)" />

            {/* Flat Desk horizontal reference line */}
            <line x1="12" y1="98" x2="208" y2="98" stroke="rgba(255,255,255,0.28)" strokeWidth="1" strokeDasharray="3 3" />
            <text x="14" y="109" fill="#7c879f" fontSize="8" fontFamily="JetBrains Mono, monospace">Desk 0°</text>

            {/* Tilted Keyboard Plate (+6° sloping down toward front/right) */}
            <line x1="20" y1="80" x2="198" y2="98" stroke="rgba(160,175,205,0.45)" strokeWidth="1.5" />
            <text x="144" y="109" fill="#92a0bc" fontSize="8" fontFamily="JetBrains Mono, monospace">Plate ({tiltStr})</text>

            {/* Keycap Side Profile sitting on tilted plate */}
            {/* Base back=(58,84) Base front=(156,94) Top back=(76,28) Top front=(140,46) */}
            <path
              d="M 58 84 L 76 28 Q 108 42 140 46 L 156 94 Z"
              fill="rgba(93,169,255,0.12)"
              stroke="#cfd8ea"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />

            {/* Plate-parallel reference line through Top Back (76,28) parallel to plate slope (+10px y over 100px x) */}
            <line x1="68" y1="27" x2="192" y2="39.5" stroke="#5da9ff" strokeWidth="1" strokeDasharray="3 2.5" opacity="0.8" />

            {/* True Desk-Horizontal reference line through Top Back (76,28) */}
            <line x1="68" y1="28" x2="192" y2="28" stroke="#38c49a" strokeWidth="1" strokeDasharray="2.5 2.5" opacity="0.75" />

            {/* Extended Top Face Slope line through (76,28) -> (140,46) -> (186,59) */}
            <line x1="76" y1="28" x2="188" y2="59.5" stroke="#e8eef9" strokeWidth="1.25" />

            {/* Effective Angle Arc (Desk horizontal -> Top Face) */}
            <path d="M 164 28 A 88 88 0 0 1 160.5 51.8" fill="none" stroke="#38c49a" strokeWidth="1.6" />
            <text x="167" y="42" fill="#4ce0b3" fontSize="8.5" fontWeight="600" fontFamily="JetBrains Mono, monospace">Eff°</text>

            {/* Top Angle Arc (Plate-parallel -> Top Face) */}
            <path d="M 128 33.2 A 52 52 0 0 1 125.6 42.0" fill="none" stroke="#5da9ff" strokeWidth="1.6" />
            <text x="115" y="22" fill="#7ebbff" fontSize="8.5" fontWeight="600" fontFamily="JetBrains Mono, monospace">Top°</text>

            {/* Rear Wall vertical reference & Rear Wall Angle Arc */}
            <line x1="58" y1="84" x2="58" y2="32" stroke="#f5a34d" strokeWidth="0.95" strokeDasharray="2.5 2.5" opacity="0.75" />
            <path d="M 58 58 A 26 26 0 0 1 66 59.3" fill="none" stroke="#f5a34d" strokeWidth="1.5" />
            <text x="17" y="55" fill="#f5a34d" fontSize="8.5" fontWeight="600" fontFamily="JetBrains Mono, monospace">Rear°</text>

            {/* Front Wall vertical reference & Front Wall Angle Arc */}
            <line x1="156" y1="94" x2="156" y2="48" stroke="#f27488" strokeWidth="0.95" strokeDasharray="2.5 2.5" opacity="0.75" />
            <path d="M 156 68 A 26 26 0 0 0 147.8 69.3" fill="none" stroke="#f27488" strokeWidth="1.5" />
            <text x="160" y="76" fill="#f27488" fontSize="8.5" fontWeight="600" fontFamily="JetBrains Mono, monospace">Frt°</text>
          </svg>
        </div>

        {/* Front View (Coronal) */}
        <div className="rounded-lg bg-[#0f131d] border border-white/[0.07] p-1.5">
          <div className="text-[9px] font-mono text-[#7a86a0] mb-0.5">
            Front View (L → R)
          </div>
          <svg viewBox="0 0 132 116" className="w-full h-auto block" role="img" aria-label="Front view side wall angle definition">
            <defs>
              <pattern id="cadGridFront" width="16" height="16" patternUnits="userSpaceOnUse">
                <path d="M 16 0 L 0 0 0 16" fill="none" stroke="rgba(255,255,255,0.035)" strokeWidth="0.7" />
              </pattern>
            </defs>
            <rect x="0" y="0" width="132" height="116" fill="url(#cadGridFront)" />

            {/* Base Plate */}
            <line x1="10" y1="94" x2="122" y2="94" stroke="rgba(160,175,205,0.45)" strokeWidth="1.5" />

            {/* Keycap Front Profile */}
            <path
              d="M 20 94 L 38 34 Q 66 44 94 34 L 112 94 Z"
              fill="rgba(171,153,252,0.12)"
              stroke="#cfd8ea"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />

            {/* Vertical reference at right base */}
            <line x1="112" y1="94" x2="112" y2="34" stroke="#ab99fc" strokeWidth="1" strokeDasharray="2.5 2.5" opacity="0.8" />

            {/* Side Wall Angle Arc */}
            <path d="M 112 64 A 30 30 0 0 0 103.4 65.3" fill="none" stroke="#ab99fc" strokeWidth="1.6" />
            <text x="66" y="75" fill="#c0b2ff" fontSize="8.5" fontWeight="600" textAnchor="middle" fontFamily="JetBrains Mono, monospace">Side°</text>
            <text x="66" y="108" fill="#7c879f" fontSize="8" textAnchor="middle" fontFamily="JetBrains Mono, monospace">Wall taper</text>
          </svg>
        </div>
      </div>

      {/* Crisp Color-Keyed Legend */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] leading-snug text-[#9da7bc] pt-0.5">
        <div>
          <span className="font-mono font-semibold text-[#7ebbff]">Top°</span> Keycap sculpt vs plate
        </div>
        <div>
          <span className="font-mono font-semibold text-[#4ce0b3]">Eff°</span> Top° + Board Tilt vs desk
        </div>
        <div>
          <span className="font-mono font-semibold text-[#c0b2ff]">Side°</span> Left/right wall draft
        </div>
        <div>
          <span className="font-mono font-semibold text-[#f5a34d]">Rear°</span> /{' '}
          <span className="font-mono font-semibold text-[#f27488]">Frt°</span> Wall slope
        </div>
      </div>
      <div className="text-[9.5px] text-[#78839c] pt-0.5 border-t border-white/[0.06]">
        Angles and front/rear heights update per row — currently measuring <span className="text-[#c5cfe3] font-medium">{ROW_NAMES[focusRow]}</span>.
      </div>
    </div>
  );
}
