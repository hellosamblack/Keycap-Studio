import { ROW_LABELS, ROW_NAMES, SpecColumnGroup } from '../data/profiles';
import { AngleDiagramCard } from './AngleDiagramCard';

interface SpecDiagramCardProps {
  group: SpecColumnGroup;
  focusRow: number;
  tiltDeg: number;
}

export function SpecDiagramCard({ group, focusRow, tiltDeg }: SpecDiagramCardProps) {
  if (group === 'angles') {
    return <AngleDiagramCard focusRow={focusRow} tiltDeg={tiltDeg} />;
  }

  if (group === 'heights') {
    return (
      <div className="p-2.5 bg-[#0a0d14] border-y border-white/[0.08] space-y-2 select-none">
        <div className="flex items-center justify-between gap-2 text-[10px]">
          <span className="font-semibold text-[#d7dfee]">Height Reference Diagram</span>
          <span className="font-mono tabular-nums text-[#7e8ba6]">
            Row {ROW_LABELS[focusRow]}
          </span>
        </div>

        <div className="rounded-lg bg-[#0f131d] border border-white/[0.07] p-1.5">
          <svg viewBox="0 0 320 112" className="w-full h-auto block" role="img" aria-label="Keycap height measurement definitions">
            <defs>
              <pattern id="cadGridH" width="16" height="16" patternUnits="userSpaceOnUse">
                <path d="M 16 0 L 0 0 0 16" fill="none" stroke="rgba(255,255,255,0.035)" strokeWidth="0.7" />
              </pattern>
            </defs>
            <rect x="0" y="0" width="320" height="112" fill="url(#cadGridH)" />

            {/* Switch Plate Baseline (0 mm) */}
            <line x1="14" y1="96" x2="306" y2="96" stroke="rgba(255,255,255,0.34)" strokeWidth="1.3" />
            <text x="16" y="107" fill="#7c879f" fontSize="8" fontFamily="JetBrains Mono, monospace">0 mm plate</text>

            {/* Ghosted tallest row (Peak) silhouette behind active keycap */}
            <path
              d="M 104 96 L 122 18 Q 160 28 198 30 L 216 96"
              fill="none"
              stroke="rgba(171,153,252,0.35)"
              strokeWidth="1.1"
              strokeDasharray="3 2.5"
            />
            <line x1="122" y1="18" x2="274" y2="18" stroke="#ab99fc" strokeWidth="0.9" strokeDasharray="2.5 2.5" opacity="0.75" />
            <line x1="266" y1="18" x2="266" y2="96" stroke="#ab99fc" strokeWidth="1.3" />
            <text x="272" y="56" fill="#c0b2ff" fontSize="8.5" fontWeight="600" fontFamily="JetBrains Mono, monospace">Peak</text>

            {/* Active row keycap side profile (Back on left, Front on right) */}
            <path
              d="M 104 96 L 122 36 Q 160 50 198 52 L 216 96 Z"
              fill="rgba(93,169,255,0.14)"
              stroke="#d2dbee"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />

            {/* Rear Height (left rim) */}
            <line x1="88" y1="36" x2="122" y2="36" stroke="#f5a34d" strokeWidth="0.9" strokeDasharray="2 2" />
            <line x1="92" y1="36" x2="92" y2="96" stroke="#f5a34d" strokeWidth="1.4" />
            <text x="54" y="68" fill="#f5a34d" fontSize="8.5" fontWeight="600" fontFamily="JetBrains Mono, monospace">Rear H</text>

            {/* Center Height */}
            <line x1="160" y1="44" x2="160" y2="96" stroke="#5da9ff" strokeWidth="1.5" />
            <circle cx="160" cy="44" r="2.2" fill="#7ebbff" />
            <text x="160" y="76" fill="#8ac4ff" fontSize="8.5" fontWeight="600" textAnchor="middle" fontFamily="JetBrains Mono, monospace">Ctr H</text>

            {/* Front Height (right rim) */}
            <line x1="198" y1="52" x2="238" y2="52" stroke="#f27488" strokeWidth="0.9" strokeDasharray="2 2" />
            <line x1="232" y1="52" x2="232" y2="96" stroke="#f27488" strokeWidth="1.4" />
            <text x="237" y="76" fill="#f27488" fontSize="8.5" fontWeight="600" fontFamily="JetBrains Mono, monospace">Frt H</text>

            {/* ΔH (Rear - Front) bracket */}
            <line x1="122" y1="52" x2="198" y2="52" stroke="#38c49a" strokeWidth="0.9" strokeDasharray="2.5 2.5" opacity="0.8" />
            <line x1="112" y1="36" x2="112" y2="52" stroke="#38c49a" strokeWidth="1.8" />
            <text x="118" y="30" fill="#4ce0b3" fontSize="8.5" fontWeight="600" fontFamily="JetBrains Mono, monospace">ΔH = R−F</text>
          </svg>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] leading-snug text-[#9da7bc]">
          <div><span className="font-mono font-semibold text-[#7ebbff]">Ctr H</span> {focusRow === 5 ? 'Center of arch' : 'Center rim plane'}</div>
          <div><span className="font-mono font-semibold text-[#7ebbff]">Contact</span> Center surface height</div>
          <div><span className="font-mono font-semibold text-[#c0b2ff]">Peak</span> Highest rim crest (F–Z)</div>
          <div><span className="font-mono font-semibold text-[#f5a34d]">Rear</span> / <span className="font-mono font-semibold text-[#f27488]">Front</span> Rim edges</div>
          <div><span className="font-mono font-semibold text-[#4ce0b3]">ΔH</span> Rear minus front drop</div>
        </div>
        <div className="text-[9.5px] text-[#78839c] pt-0.5 border-t border-white/[0.06]">
          Currently measuring <span className="text-[#c5cfe3] font-medium">{ROW_NAMES[focusRow]}</span> {focusRow === 5 ? '(Peak is the top of the arch).' : '(Peak stays constant across typing rows).'}
        </div>
      </div>
    );
  }

  if (group === 'shape') {
    return (
      <div className="p-2.5 bg-[#0a0d14] border-y border-white/[0.08] space-y-2 select-none">
        <div className="flex items-center justify-between gap-2 text-[10px]">
          <span className="font-semibold text-[#d7dfee]">Shape &amp; Dish Reference</span>
          <span className="font-mono text-[#7e8ba6]">Coronal · Top</span>
        </div>

        <div className="grid grid-cols-[1.35fr_1fr] gap-2">
          {/* Front Cutaway: TopW, Dish Depth, Wall Thickness */}
          <div className="rounded-lg bg-[#0f131d] border border-white/[0.07] p-1.5">
            <div className="text-[9px] font-mono text-[#7a86a0] mb-0.5">Front Cross-Section</div>
            <svg viewBox="0 0 200 104" className="w-full h-auto block" role="img" aria-label="Top width, dish depth, and wall thickness definitions">
              <defs>
                <pattern id="cadGridS" width="16" height="16" patternUnits="userSpaceOnUse">
                  <path d="M 16 0 L 0 0 0 16" fill="none" stroke="rgba(255,255,255,0.035)" strokeWidth="0.7" />
                </pattern>
              </defs>
              <rect x="0" y="0" width="200" height="104" fill="url(#cadGridS)" />

              {/* Outer + Inner wall shell */}
              <path
                d="M 28 92 L 50 28 Q 100 50 150 28 L 172 92 L 154 92 L 138 44 Q 100 62 62 44 L 46 92 Z"
                fill="rgba(93,169,255,0.16)"
                stroke="#cfd8ea"
                strokeWidth="1.3"
                strokeLinejoin="round"
              />

              {/* Top Width arrow */}
              <line x1="50" y1="16" x2="150" y2="16" stroke="#5da9ff" strokeWidth="1.4" />
              <line x1="50" y1="13" x2="50" y2="26" stroke="#5da9ff" strokeWidth="1" strokeDasharray="2 2" />
              <line x1="150" y1="13" x2="150" y2="26" stroke="#5da9ff" strokeWidth="1" strokeDasharray="2 2" />
              <text x="100" y="12" fill="#7ebbff" fontSize="8.5" fontWeight="600" textAnchor="middle" fontFamily="JetBrains Mono, monospace">TopW</text>

              {/* Dish Depth arrow */}
              <line x1="50" y1="28" x2="150" y2="28" stroke="#38c49a" strokeWidth="1" strokeDasharray="3 2" />
              <line x1="100" y1="28" x2="100" y2="39" stroke="#38c49a" strokeWidth="1.8" />
              <text x="106" y="37" fill="#4ce0b3" fontSize="8.5" fontWeight="600" fontFamily="JetBrains Mono, monospace">Dish</text>

              {/* Wall Thickness bracket */}
              <line x1="150" y1="74" x2="166" y2="74" stroke="#f5a34d" strokeWidth="1.8" />
              <text x="171" y="77" fill="#f5a34d" fontSize="8.5" fontWeight="600" fontFamily="JetBrains Mono, monospace">Wall</text>
            </svg>
          </div>

          {/* Dish Types Mini Guide */}
          <div className="rounded-lg bg-[#0f131d] border border-white/[0.07] p-2 flex flex-col justify-between text-[9.5px]">
            <div className="text-[9px] font-mono text-[#7a86a0]">Dish Types</div>
            <div className="space-y-1.5 my-1">
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-full border border-[#4ce0b3]/60 bg-[radial-gradient(circle,#38c49a_0%,transparent_72%)] shrink-0" />
                <span className="text-[#cfd6e6] leading-tight">
                  <strong className="text-[#eef2fa]">Spherical</strong> · cup bowl
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-[3px] border border-[#5da9ff]/60 bg-[linear-gradient(90deg,transparent_0%,#5da9ff_50%,transparent_100%)] shrink-0" />
                <span className="text-[#cfd6e6] leading-tight">
                  <strong className="text-[#eef2fa]">Cylindrical</strong> · U trough
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-[3px] border border-white/25 bg-white/[0.06] shrink-0" />
                <span className="text-[#cfd6e6] leading-tight">
                  <strong className="text-[#eef2fa]">Flat</strong> · minimal scoop
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-[10px] leading-snug text-[#9da7bc]">
          <div><span className="font-mono font-semibold text-[#4ce0b3]">Dish</span> Scoop depth</div>
          <div><span className="font-mono font-semibold text-[#7ebbff]">TopW</span> Top surface</div>
          <div><span className="font-mono font-semibold text-[#f5a34d]">Wall</span> Plastic gauge</div>
        </div>
      </div>
    );
  }

  // Catalog Info Card
  return (
    <div className="p-2.5 bg-[#0a0d14] border-y border-white/[0.08] space-y-2 select-none">
      <div className="flex items-center justify-between gap-2 text-[10px]">
        <span className="font-semibold text-[#d7dfee]">Catalog &amp; Row Sculpt Guide</span>
        <span className="font-mono text-[#7e8ba6]">Market · Rows</span>
      </div>

      <div className="grid grid-cols-3 gap-1.5 text-[10px]">
        <div className="p-1.5 rounded-lg bg-[#0f131d] border border-white/[0.07]">
          <div className="font-semibold text-[#70dfc0]">Common</div>
          <div className="text-[#8a94ac] text-[9.5px] leading-snug mt-0.5">
            Widely stocked on Amazon, AliExpress &amp; retail
          </div>
        </div>
        <div className="p-1.5 rounded-lg bg-[#0f131d] border border-white/[0.07]">
          <div className="font-semibold text-[#7ebbff]">Direct</div>
          <div className="text-[#8a94ac] text-[9.5px] leading-snug mt-0.5">
            Brand-direct stores (Drop, Keychron, Akko, CannonKeys)
          </div>
        </div>
        <div className="p-1.5 rounded-lg bg-[#0f131d] border border-white/[0.07]">
          <div className="font-semibold text-[#f5a34d]">Specialty</div>
          <div className="text-[#8a94ac] text-[9.5px] leading-snug mt-0.5">
            Boutique vendors, Signature Plastics &amp; group buys
          </div>
        </div>
      </div>

      <div className="text-[9.5px] text-[#8d97af] leading-relaxed pt-0.5 border-t border-white/[0.06]">
        <span className="text-[#d7dfee] font-medium">Row Sculpt</span> (e.g.{' '}
        <span className="font-mono text-[#96caff]">1-1-2-3-4-4</span>) lists each row&apos;s mold profile from F-row down to bottom row.{' '}
        <span className="text-[#d7dfee] font-medium">Uniform</span> kits share one height &amp; 0° angle across every row for flexible layouts.
      </div>
    </div>
  );
}
