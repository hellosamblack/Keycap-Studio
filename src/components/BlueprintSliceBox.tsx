import { useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { getRowCenterHeight, getSpacebarArch, KeycapProfile, ROW_NAMES } from '../data/profiles';
import { ApproxBadge } from './ApproxBadge';

interface BlueprintSliceBoxProps {
  selectedProfiles: KeycapProfile[];
  focusRow: number;
  sliceX: number;
  sliceZ: number;
  onSliceXChange: (x: number) => void;
  onSliceZChange: (z: number) => void;
  onResetSlices: () => void;
}

type DragAxis = 'x' | 'z' | 'both';

function clampRound(val: number, min: number, max: number): number {
  const clamped = Math.max(min, Math.min(max, val));
  const rounded = Math.round(clamped * 10) / 10;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function formatOffsetMM(val: number): string {
  if (Math.abs(val) < 0.05) return '0.0 mm';
  const sign = val > 0 ? '+' : '−';
  return `${sign}${Math.abs(val).toFixed(1)} mm`;
}

export function BlueprintSliceBox({
  selectedProfiles,
  focusRow,
  sliceX,
  sliceZ,
  onSliceXChange,
  onSliceZChange,
  onResetSlices,
}: BlueprintSliceBoxProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const dragAxisRef = useRef<DragAxis | null>(null);
  const [hoverAxis, setHoverAxis] = useState<DragAxis | null>(null);
  const [activeAxis, setActiveAxis] = useState<DragAxis | null>(null);

  const refProfile = selectedProfiles[0];
  if (!refProfile) return null;

  const isConvex = focusRow === 5;
  const zOff = isConvex ? 0 : refProfile.topZOff;
  const halfBW = refProfile.baseW * 0.5;
  const halfBD = refProfile.baseD * 0.5;
  const halfTW = refProfile.topW * 0.5;
  const halfTD = refProfile.topD * 0.5;

  // Safe slice bounds strictly inside the reference keycap's base footprint
  const maxX = Math.max(1, Number((halfBW - 0.3).toFixed(1)));
  const minX = -maxX;
  const minZ = Math.min(-1, Number((-halfBD + 0.3 - zOff).toFixed(1)));
  const maxZ = Math.max(1, Number((halfBD - 0.3 - zOff).toFixed(1)));

  const clampedSliceX = Math.max(minX, Math.min(maxX, sliceX));
  const clampedSliceZ = Math.max(minZ, Math.min(maxZ, sliceZ));
  const sliceZWorld = zOff + clampedSliceZ;
  const isMoved = Math.abs(clampedSliceX) >= 0.05 || Math.abs(clampedSliceZ) >= 0.05;

  // SVG viewBox spans [-11.5, +11.5] mm (23mm square)
  const VB_HALF = 11.5;

  const clientToMM = (clientX: number, clientY: number): [number, number] => {
    const svg = svgRef.current;
    if (!svg) return [0, 0];
    const rect = svg.getBoundingClientRect();
    const nx = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = ((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    return [nx * VB_HALF, ny * VB_HALF];
  };

  const detectHitAxis = (mx: number, mz: number): DragAxis | null => {
    const dx = Math.abs(mx - clampedSliceX);
    const dz = Math.abs(mz - sliceZWorld);
    if (dx <= 1.8 && dz <= 1.8) return 'both';
    if (dx <= 1.8 && dx <= dz) return 'x';
    if (dz <= 1.8) return 'z';
    return null;
  };

  const applyDragPoint = (axis: DragAxis, mx: number, mz: number, allowSnap: boolean) => {
    if (axis === 'x' || axis === 'both') {
      const snappedX = allowSnap && Math.abs(mx) < 0.32 ? 0 : mx;
      onSliceXChange(clampRound(snappedX, minX, maxX));
    }
    if (axis === 'z' || axis === 'both') {
      const relZ = mz - zOff;
      const snappedZ = allowSnap && Math.abs(relZ) < 0.32 ? 0 : relZ;
      onSliceZChange(clampRound(snappedZ, minZ, maxZ));
    }
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const [mx, mz] = clientToMM(e.clientX, e.clientY);
    const hit = detectHitAxis(mx, mz) ?? 'both';
    dragAxisRef.current = hit;
    setActiveAxis(hit);
    e.currentTarget.setPointerCapture(e.pointerId);
    applyDragPoint(hit, mx, mz, true);
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const [mx, mz] = clientToMM(e.clientX, e.clientY);
    if (dragAxisRef.current) {
      e.preventDefault();
      e.stopPropagation();
      applyDragPoint(dragAxisRef.current, mx, mz, !e.shiftKey);
      return;
    }
    setHoverAxis(detectHitAxis(mx, mz));
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragAxisRef.current) {
      dragAxisRef.current = null;
      setActiveAxis(null);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const cursorClass =
    (activeAxis ?? hoverAxis) === 'x'
      ? 'cursor-ew-resize'
      : (activeAxis ?? hoverAxis) === 'z'
      ? 'cursor-ns-resize'
      : (activeAxis ?? hoverAxis) === 'both'
      ? 'cursor-move'
      : 'cursor-crosshair';

  const gradId = `ref-top-dish-${refProfile.id}`;
  const isCyl = !isConvex && refProfile.dishType === 'cylindrical';
  const isSph = !isConvex && refProfile.dishType === 'spherical';

  // Miter ridge endpoints connecting base rounded corners to top-face rounded corners
  const bOffX = halfBW - refProfile.baseRadius * 0.35;
  const bOffZ = halfBD - refProfile.baseRadius * 0.35;
  const tOffX = halfTW - refProfile.topRadius * 0.35;
  const tOffZ = halfTD - refProfile.topRadius * 0.35;

  return (
    <div
      className="absolute top-3 left-[18px] right-[18px] z-10 h-[118px] rounded-xl bg-[#0d1018]/92 backdrop-blur-md border border-white/[0.10] shadow-[0_8px_28px_rgba(0,0,0,0.42)] px-3.5 py-2.5 flex items-center gap-4 select-none"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Left: Interactive Top-Down Plan View of the Reference Keycap */}
      <div className="relative shrink-0 w-[98px] h-[98px] rounded-lg bg-[#080a0f] border border-white/[0.08] overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`${-VB_HALF} ${-VB_HALF} ${VB_HALF * 2} ${VB_HALF * 2}`}
          className={`w-full h-full block touch-none ${cursorClass}`}
          onPointerDown={handleSvgPointerDown}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerCancel={handleSvgPointerUp}
          onPointerLeave={() => {
            if (!dragAxisRef.current) setHoverAxis(null);
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            onResetSlices();
          }}
          role="application"
          aria-label={`Top-down view of ${refProfile.name} reference keycap showing movable Side (X) and Front (Z) cross-section slice lines`}
        >
          <defs>
            {isCyl ? (
              <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={refProfile.hex} stopOpacity="0.34" />
                <stop offset="50%" stopColor={refProfile.hex} stopOpacity="0.06" />
                <stop offset="100%" stopColor={refProfile.hex} stopOpacity="0.34" />
              </linearGradient>
            ) : isSph ? (
              <radialGradient id={gradId} cx="50%" cy="50%" r="60%">
                <stop offset="0%" stopColor={refProfile.hex} stopOpacity="0.04" />
                <stop offset="70%" stopColor={refProfile.hex} stopOpacity="0.18" />
                <stop offset="100%" stopColor={refProfile.hex} stopOpacity="0.36" />
              </radialGradient>
            ) : isConvex ? (
              <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor={refProfile.hex} stopOpacity="0.10" />
                <stop offset="50%" stopColor={refProfile.hex} stopOpacity="0.38" />
                <stop offset="100%" stopColor={refProfile.hex} stopOpacity="0.10" />
              </linearGradient>
            ) : (
              <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={refProfile.hex} stopOpacity="0.24" />
                <stop offset="100%" stopColor={refProfile.hex} stopOpacity="0.14" />
              </linearGradient>
            )}
          </defs>

          {/* Subtle millimeter reference grid */}
          {[-10, -5, 0, 5, 10].map((g) => (
            <g key={g}>
              <line
                x1={g}
                y1={-VB_HALF}
                x2={g}
                y2={VB_HALF}
                stroke={g === 0 ? 'rgba(255,255,255,0.11)' : 'rgba(255,255,255,0.04)'}
                strokeWidth={0.14}
              />
              <line
                x1={-VB_HALF}
                y1={g}
                x2={VB_HALF}
                y2={g}
                stroke={g === 0 ? 'rgba(255,255,255,0.11)' : 'rgba(255,255,255,0.04)'}
                strokeWidth={0.14}
              />
            </g>
          ))}

          {/* Reference Keycap Outer Base Footprint */}
          <rect
            x={-halfBW}
            y={-halfBD}
            width={refProfile.baseW}
            height={refProfile.baseD}
            rx={refProfile.baseRadius}
            fill={refProfile.hex}
            fillOpacity={0.12}
            stroke={refProfile.hex}
            strokeOpacity={0.78}
            strokeWidth={0.32}
          />

          {/* Miter corner ridge lines (base corners -> top face corners) */}
          <g stroke={refProfile.hex} strokeOpacity={0.3} strokeWidth={0.2}>
            <line x1={-bOffX} y1={-bOffZ} x2={-tOffX} y2={zOff - tOffZ} />
            <line x1={bOffX} y1={-bOffZ} x2={tOffX} y2={zOff - tOffZ} />
            <line x1={-bOffX} y1={bOffZ} x2={-tOffX} y2={zOff + tOffZ} />
            <line x1={bOffX} y1={bOffZ} x2={tOffX} y2={zOff + tOffZ} />
          </g>

          {/* Reference Keycap Top Face & Dish Shading */}
          <rect
            x={-halfTW}
            y={zOff - halfTD}
            width={refProfile.topW}
            height={refProfile.topD}
            rx={refProfile.topRadius}
            fill={`url(#${gradId})`}
            stroke={refProfile.hex}
            strokeOpacity={0.92}
            strokeWidth={0.28}
          />

          {/* Subtle default-center marker (+) when either slice is moved away from default */}
          {isMoved && (
            <g stroke="rgba(255,255,255,0.34)" strokeWidth={0.22}>
              <line x1={-0.9} y1={zOff} x2={0.9} y2={zOff} />
              <line x1={0} y1={zOff - 0.9} x2={0} y2={zOff + 0.9} />
            </g>
          )}

          {/* Orientation edge markers (Back -Z / Front +Z / Left -X / Right +X) */}
          <g fill="rgba(168,180,204,0.52)" fontSize={1.75} fontFamily="JetBrains Mono, ui-monospace, monospace" fontWeight={600}>
            <text x={0} y={-9.85} textAnchor="middle">B</text>
            <text x={0} y={10.95} textAnchor="middle">F</text>
            <text x={-10.35} y={0.55} textAnchor="middle">L</text>
            <text x={10.35} y={0.55} textAnchor="middle">R</text>
          </g>

          {/* Draggable Side Cut Plane (Sagittal · vertical line at x = sliceX) */}
          <g>
            <line
              x1={clampedSliceX}
              y1={-10.5}
              x2={clampedSliceX}
              y2={10.5}
              stroke="#5da9ff"
              strokeWidth={activeAxis === 'x' || hoverAxis === 'x' ? 0.52 : 0.36}
              strokeDasharray="1.15 0.75"
            />
            {/* Top & bottom section-cut end tabs */}
            <polygon
              points={`${clampedSliceX},-10.7 ${clampedSliceX - 0.85},-9.5 ${clampedSliceX + 0.85},-9.5`}
              fill="#5da9ff"
            />
            <polygon
              points={`${clampedSliceX},10.7 ${clampedSliceX - 0.85},9.5 ${clampedSliceX + 0.85},9.5`}
              fill="#5da9ff"
            />
          </g>

          {/* Draggable Front Cut Plane (Coronal · horizontal line at z = zOff + sliceZ) */}
          <g>
            <line
              x1={-10.5}
              y1={sliceZWorld}
              x2={10.5}
              y2={sliceZWorld}
              stroke="#34d399"
              strokeWidth={activeAxis === 'z' || hoverAxis === 'z' ? 0.52 : 0.36}
              strokeDasharray="1.15 0.75"
            />
            {/* Left & right section-cut end tabs */}
            <polygon
              points={`-10.7,${sliceZWorld} -9.5,${sliceZWorld - 0.85} -9.5,${sliceZWorld + 0.85}`}
              fill="#34d399"
            />
            <polygon
              points={`10.7,${sliceZWorld} 9.5,${sliceZWorld - 0.85} 9.5,${sliceZWorld + 0.85}`}
              fill="#34d399"
            />
          </g>

          {/* Interactive 2D intersection reticle */}
          <circle
            cx={clampedSliceX}
            cy={sliceZWorld}
            r={activeAxis === 'both' || hoverAxis === 'both' ? 1.25 : 0.95}
            fill="#0d1018"
            stroke="#ffffff"
            strokeWidth={0.34}
          />
          <circle cx={clampedSliceX} cy={sliceZWorld} r={0.38} fill="#ffffff" />
        </svg>
      </div>

      {/* Right: Slice Coordinates, Precision Sliders & Active Profile Key */}
      <div className="flex-1 min-w-0 h-full flex flex-col justify-between py-0.5">
        {/* Header line */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0 text-[12px]">
            <span className="font-semibold text-[#eef2fa] whitespace-nowrap">Section Planes</span>
            <span className="text-[#4e586e]" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5 text-[#c8d2e6] truncate">
              <span
                className="w-2 h-2 rounded-[2px] shrink-0"
                style={{ backgroundColor: refProfile.hex }}
              />
              <span className="font-medium text-white">{refProfile.name}</span>
              <span className="text-[#7d88a2]">Ref</span>
            </span>
            <span className="hidden sm:inline text-[#4e586e]" aria-hidden="true">·</span>
            <span className="hidden sm:inline text-[#8d98b0] font-mono text-[11px] truncate">
              {ROW_NAMES[focusRow]}
            </span>
          </div>

          <button
            type="button"
            onClick={onResetSlices}
            disabled={!isMoved}
            title="Reset both slice planes to default center (or double-click the top view)"
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              isMoved
                ? 'bg-[#1a2234] text-[#dce6fa] hover:bg-[#24304a] hover:text-white border border-white/[0.10] cursor-pointer'
                : 'text-[#545f76] border border-transparent cursor-default'
            }`}
          >
            <RotateCcw className="w-3 h-3" />
            <span>{isMoved ? 'Center' : 'Centered'}</span>
          </button>
        </div>

        {/* Synchronized X (Side) & Z (Front) fine sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-1.5">
          {/* Side Cut (X) */}
          <label className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-[#c2cde2] whitespace-nowrap shrink-0">
              <span className="w-0.5 h-3 rounded-full bg-[#5da9ff]" aria-hidden="true" />
              <span>Side Cut (X)</span>
            </span>
            <input
              type="range"
              min={minX}
              max={maxX}
              step={0.1}
              value={clampedSliceX}
              onChange={(e) => onSliceXChange(clampRound(parseFloat(e.target.value), minX, maxX))}
              aria-label="Side cross-section X slice position in millimeters"
              className="flex-1 min-w-[60px] h-1.5 accent-[#5da9ff] cursor-pointer"
            />
            <span className="w-[54px] text-right font-mono tabular-nums text-[11px] text-[#8ec2ff] shrink-0">
              {formatOffsetMM(clampedSliceX)}
            </span>
          </label>

          {/* Front Cut (Z) */}
          <label className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-[#c2cde2] whitespace-nowrap shrink-0">
              <span className="w-3 h-0.5 rounded-full bg-[#34d399]" aria-hidden="true" />
              <span>Front Cut (Z)</span>
            </span>
            <input
              type="range"
              min={minZ}
              max={maxZ}
              step={0.1}
              value={clampedSliceZ}
              onChange={(e) => onSliceZChange(clampRound(parseFloat(e.target.value), minZ, maxZ))}
              aria-label="Front cross-section Z slice position in millimeters"
              className="flex-1 min-w-[60px] h-1.5 accent-[#34d399] cursor-pointer"
            />
            <span className="w-[54px] text-right font-mono tabular-nums text-[11px] text-[#6ee7b7] shrink-0">
              {formatOffsetMM(clampedSliceZ)}
            </span>
          </label>
        </div>

        {/* Clean unboxed profile summary row */}
        <div className="flex items-center gap-x-3 gap-y-0.5 overflow-x-auto no-scrollbar text-[10.5px] font-mono tabular-nums">
          {selectedProfiles.map((p, idx) => (
            <span key={p.id} className="inline-flex items-center gap-1.5 text-[#dce2f0] whitespace-nowrap shrink-0">
              {idx > 0 && <span className="text-[#3e475c] mr-1" aria-hidden="true">·</span>}
              <span className="w-2 h-2 rounded-[2px]" style={{ backgroundColor: p.hex }} />
              <span>{p.name}{(p.approximate || (focusRow === 5 && p.spacebarArch == null)) && <ApproxBadge />}</span>
              <span className="text-[#7e89a2]">
                {getRowCenterHeight(p, focusRow).toFixed(1)}H / {isConvex ? `${getSpacebarArch(p).toFixed(2)} arch` : `${p.dishDepth.toFixed(2)}D`}
              </span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
