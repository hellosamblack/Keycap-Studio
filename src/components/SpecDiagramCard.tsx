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
      <div className="p-2.5 bg-ix-bg border-y border-ix-line space-y-2 select-none">
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="font-semibold text-ix-ink">Height Reference Diagram</span>
          <span className="font-mono tabular-nums text-ix-ink-muted">
            Row {ROW_LABELS[focusRow]}
          </span>
        </div>

        <div className="">
          <svg viewBox="0 0 320 112" className="w-full h-auto block" role="img" aria-label="Keycap height measurement definitions">

            {/* Switch Plate Baseline (0 mm) */}
            <line x1="14" y1="96" x2="306" y2="96" stroke="var(--ix-control-border)" strokeWidth="1.3" />
            <text x="16" y="107" fill="var(--ix-ink-muted)" fontSize="8" fontFamily="var(--ix-font-mono)">0 mm plate</text>

            {/* Ghosted tallest row (Peak) silhouette behind active keycap */}
            <path
              d="M 104 96 L 122 18 Q 160 28 198 30 L 216 96"
              fill="none"
              stroke="var(--ix-control-border)"
              strokeWidth="1.1"
              strokeDasharray="3 2.5"
            />
            <line x1="122" y1="18" x2="274" y2="18" stroke="var(--ix-accent)" strokeWidth="0.9" strokeDasharray="2.5 2.5" opacity="0.75" />
            <line x1="266" y1="18" x2="266" y2="96" stroke="var(--ix-accent)" strokeWidth="1.3" />
            <text x="272" y="56" fill="var(--ix-ink)" fontSize="8.5" fontFamily="var(--ix-font-mono)">Peak</text>

            {/* Active row keycap side profile (Back on left, Front on right) */}
            <path
              d="M 104 96 L 122 36 Q 160 50 198 52 L 216 96 Z"
              fill="var(--ix-surface-2)"
              stroke="var(--ix-ink)"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />

            {/* Rear Height (left rim) */}
            <line x1="88" y1="36" x2="122" y2="36" stroke="var(--ix-accent)" strokeWidth="0.9" strokeDasharray="2 2" />
            <line x1="92" y1="36" x2="92" y2="96" stroke="var(--ix-accent)" strokeWidth="1.4" />
            <text x="54" y="68" fill="var(--ix-ink)" fontSize="8.5" fontFamily="var(--ix-font-mono)">Rear H</text>

            {/* Center Height */}
            <line x1="160" y1="44" x2="160" y2="96" stroke="var(--ix-accent)" strokeWidth="1.5" />
            <circle cx="160" cy="44" r="2.2" fill="var(--ix-accent)" />
            <text x="160" y="76" fill="var(--ix-ink)" fontSize="8.5" textAnchor="middle" fontFamily="var(--ix-font-mono)">Ctr H</text>

            {/* Front Height (right rim) */}
            <line x1="198" y1="52" x2="238" y2="52" stroke="var(--ix-accent)" strokeWidth="0.9" strokeDasharray="2 2" />
            <line x1="232" y1="52" x2="232" y2="96" stroke="var(--ix-accent)" strokeWidth="1.4" />
            <text x="237" y="76" fill="var(--ix-ink)" fontSize="8.5" fontFamily="var(--ix-font-mono)">Frt H</text>

            {/* ΔH (Rear - Front) bracket */}
            <line x1="122" y1="52" x2="198" y2="52" stroke="var(--ix-accent)" strokeWidth="0.9" strokeDasharray="2.5 2.5" opacity="0.8" />
            <line x1="112" y1="36" x2="112" y2="52" stroke="var(--ix-accent)" strokeWidth="1.8" />
            <text x="118" y="30" fill="var(--ix-ink)" fontSize="8.5" fontFamily="var(--ix-font-mono)">ΔH = R−F</text>
          </svg>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm leading-snug text-ix-ink-muted">
          <div><span className="font-mono text-ix-ink">Ctr H</span> {focusRow === 5 ? 'Center of arch' : 'Center rim plane'}</div>
          <div><span className="font-mono text-ix-ink">Contact</span> Center surface height</div>
          <div><span className="font-mono text-ix-ink">Peak</span> Highest rim crest (F–Z)</div>
          <div><span className="font-mono text-ix-ink">Rear</span> / <span className="font-mono text-ix-ink">Front</span> Rim edges</div>
          <div><span className="font-mono text-ix-ink">ΔH</span> Rear minus front drop</div>
        </div>
        <div className="text-sm text-ix-ink-muted pt-0.5 border-t border-ix-line">
          Currently measuring <span className="text-ix-ink font-semibold">{ROW_NAMES[focusRow]}</span> {focusRow === 5 ? '(Peak is the top of the arch).' : '(Peak stays constant across typing rows).'}
        </div>
      </div>
    );
  }

  if (group === 'shape') {
    return (
      <div className="p-2.5 bg-ix-bg border-y border-ix-line space-y-2 select-none">
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="font-semibold text-ix-ink">Shape &amp; Dish Reference</span>
          <span className="font-mono text-ix-ink-muted">Coronal · Top</span>
        </div>

        <div className="grid grid-cols-[1.35fr_1fr] gap-2">
          {/* Front Cutaway: TopW, Dish Depth, Wall Thickness */}
          <div className="">
            <div className="text-sm font-mono text-ix-ink-muted mb-0.5">Front Cross-Section</div>
            <svg viewBox="0 0 200 104" className="w-full h-auto block" role="img" aria-label="Top width, dish depth, and wall thickness definitions">

              {/* Outer + Inner wall shell */}
              <path
                d="M 28 92 L 50 28 Q 100 50 150 28 L 172 92 L 154 92 L 138 44 Q 100 62 62 44 L 46 92 Z"
                fill="var(--ix-surface-2)"
                stroke="var(--ix-ink)"
                strokeWidth="1.3"
                strokeLinejoin="round"
              />

              {/* Top Width arrow */}
              <line x1="50" y1="16" x2="150" y2="16" stroke="var(--ix-accent)" strokeWidth="1.4" />
              <line x1="50" y1="13" x2="50" y2="26" stroke="var(--ix-accent)" strokeWidth="1" strokeDasharray="2 2" />
              <line x1="150" y1="13" x2="150" y2="26" stroke="var(--ix-accent)" strokeWidth="1" strokeDasharray="2 2" />
              <text x="100" y="12" fill="var(--ix-ink)" fontSize="8.5" textAnchor="middle" fontFamily="var(--ix-font-mono)">TopW</text>

              {/* Dish Depth arrow */}
              <line x1="50" y1="28" x2="150" y2="28" stroke="var(--ix-accent)" strokeWidth="1" strokeDasharray="3 2" />
              <line x1="100" y1="28" x2="100" y2="39" stroke="var(--ix-accent)" strokeWidth="1.8" />
              <text x="106" y="37" fill="var(--ix-ink)" fontSize="8.5" fontFamily="var(--ix-font-mono)">Dish</text>

              {/* Wall Thickness bracket */}
              <line x1="150" y1="74" x2="166" y2="74" stroke="var(--ix-accent)" strokeWidth="1.8" />
              <text x="171" y="77" fill="var(--ix-ink)" fontSize="8.5" fontFamily="var(--ix-font-mono)">Wall</text>
            </svg>
          </div>

          {/* Dish Types Mini Guide */}
          <div className=" flex flex-col justify-between text-sm">
            <div className="text-sm font-mono text-ix-ink-muted">Dish Types</div>
            <div className="space-y-1.5 my-1">
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-full border border-ix-accent bg-ix-surface-2 shrink-0" />
                <span className="text-ix-ink leading-tight">
                  <strong className="text-ix-ink">Spherical</strong> · cup bowl
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded border border-ix-accent bg-ix-surface-2 shrink-0" />
                <span className="text-ix-ink leading-tight">
                  <strong className="text-ix-ink">Cylindrical</strong> · U trough
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded border border-ix-line bg-ix-surface-2 shrink-0" />
                <span className="text-ix-ink leading-tight">
                  <strong className="text-ix-ink">Flat</strong> · minimal scoop
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-sm leading-snug text-ix-ink-muted">
          <div><span className="font-mono text-ix-ink">Dish</span> Scoop depth</div>
          <div><span className="font-mono text-ix-ink">TopW</span> Top surface</div>
          <div><span className="font-mono text-ix-ink">Wall</span> Plastic gauge</div>
        </div>
      </div>
    );
  }

  // Catalog Info Card
  return (
    <div className="p-2.5 bg-ix-bg border-y border-ix-line space-y-2 select-none">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="font-semibold text-ix-ink">Catalog &amp; Row Sculpt Guide</span>
        <span className="font-mono text-ix-ink-muted">Market · Rows</span>
      </div>

      <div className="grid grid-cols-3 gap-1.5 text-sm">
        <div className="p-1.5 rounded bg-ix-bg border border-ix-line">
          <div className="font-semibold text-ix-ink">Common</div>
          <div className="text-ix-ink-muted text-sm leading-snug mt-0.5">
            Widely stocked on Amazon, AliExpress &amp; retail
          </div>
        </div>
        <div className="p-1.5 rounded bg-ix-bg border border-ix-line">
          <div className="font-semibold text-ix-accent-text">Direct</div>
          <div className="text-ix-ink-muted text-sm leading-snug mt-0.5">
            Brand-direct stores (Drop, Keychron, Akko, CannonKeys)
          </div>
        </div>
        <div className="p-1.5 rounded bg-ix-bg border border-ix-line">
          <div className="font-semibold text-ix-ink">Specialty</div>
          <div className="text-ix-ink-muted text-sm leading-snug mt-0.5">
            Boutique vendors, Signature Plastics &amp; group buys
          </div>
        </div>
      </div>

      <div className="text-sm text-ix-ink-muted leading-relaxed pt-0.5 border-t border-ix-line">
        <span className="text-ix-ink font-semibold">Row Sculpt</span> (e.g.{' '}
        <span className="font-mono text-ix-accent-text">1-1-2-3-4-4</span>) lists each row&apos;s mold profile from F-row down to bottom row.{' '}
        <span className="text-ix-ink font-semibold">Uniform</span> kits share one height &amp; 0° angle across every row for flexible layouts.
      </div>
    </div>
  );
}
