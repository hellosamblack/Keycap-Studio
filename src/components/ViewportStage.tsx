import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronUp } from 'lucide-react';
import {
  CameraPreset,
  ROW_LABELS,
  ROW_NAMES,
  ViewMode,
} from '../data/profiles';
import { KeycapRenderer, RenderState } from '../engine/webglRenderer';
import { BlueprintSliceBox } from './BlueprintSliceBox';

interface ViewportStageProps {
  renderState: RenderState;
  onModeChange: (mode: ViewMode) => void;
  onFocusRowChange: (row: number) => void;
  onSelectCamPreset: (preset: CameraPreset) => void;
  onCamCustom: () => void;
  onSetOrtho: (ortho: boolean) => void;
  onToggleTopo: () => void;
  onToggleTopoLines: () => void;
  onTopoLineOpacityChange: (val: number) => void;
  onToggleCutaway: () => void;
  onToggleGuides: () => void;
  onSetSplitOverlay: (overlay: boolean) => void;
  onSetSplitUseTilt: (useTilt: boolean) => void;
  onSetSplitSliceX: (x: number) => void;
  onSetSplitSliceZ: (z: number) => void;
  onResetSplitSlices: () => void;
  onCanvasPointerDown?: () => void;
  camResetTrigger: number;
}

const VIEW_MODES: { id: ViewMode; label: string; shortLabel: string; shortcut: string }[] = [
  { id: 'side-by-side', label: 'Rows', shortLabel: 'Rows', shortcut: '1' },
  { id: 'single', label: 'Single key', shortLabel: 'Single', shortcut: '2' },
  { id: 'overlay', label: 'Overlay', shortLabel: 'Overlay', shortcut: '3' },
  { id: 'split', label: '2D section', shortLabel: '2D', shortcut: '4' },
];

/** Widest the contour menu gets, in px */
const TOPO_MENU_W = 260;

const CAM_PRESETS: { id: Exclude<CameraPreset, 'custom'>; label: string }[] = [
  { id: 'hero', label: '3/4' },
  { id: 'side', label: 'Side' },
  { id: 'front', label: 'Front' },
  { id: 'top', label: 'Top' },
];

interface Choice {
  key: string;
  label: ReactNode;
  pressed: boolean;
  onPick: () => void;
  title?: string;
}

function ToggleGroup({ label, choices }: { label: string; choices: Choice[] }) {
  return (
    <div className="shrink-0">
      <span className="ix-label">{label}</span>
      <div className="ix-toggle" role="group" aria-label={label}>
        {choices.map((c) => (
          <button key={c.key} type="button" aria-pressed={c.pressed} onClick={c.onPick} title={c.title}>
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ViewportStage({
  renderState,
  onModeChange,
  onFocusRowChange,
  onSelectCamPreset,
  onCamCustom,
  onSetOrtho,
  onToggleTopo,
  onToggleTopoLines,
  onTopoLineOpacityChange,
  onToggleCutaway,
  onToggleGuides,
  onSetSplitOverlay,
  onSetSplitUseTilt,
  onSetSplitSliceX,
  onSetSplitSliceZ,
  onResetSplitSlices,
  onCanvasPointerDown,
  camResetTrigger,
}: ViewportStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const glCanvasRef = useRef<HTMLCanvasElement>(null);
  const hudCanvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<KeycapRenderer | null>(null);
  const topoWrapRef = useRef<HTMLDivElement>(null);
  const [webglError, setWebglError] = useState(false);
  const [topoTooltipOpen, setTopoTooltipOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const [topoMenuBox, setTopoMenuBox] = useState({ left: 0, width: TOPO_MENU_W });

  const dragRef = useRef<{
    active: boolean;
    panning: boolean;
    lastX: number;
    lastY: number;
    pointers: Map<number, { x: number; y: number }>;
    lastPinchDist: number | null;
  }>({
    active: false,
    panning: false,
    lastX: 0,
    lastY: 0,
    pointers: new Map(),
    lastPinchDist: null,
  });

  // Close Topo tooltip when switching to 2D Blueprint or clicking outside
  useEffect(() => {
    if (renderState.mode === 'split') setTopoTooltipOpen(false);
  }, [renderState.mode]);

  // Slide the contour menu sideways as needed to keep it inside the stage
  useLayoutEffect(() => {
    if (!topoTooltipOpen) return;
    const place = () => {
      const stage = mainRef.current?.getBoundingClientRect();
      const wrap = topoWrapRef.current?.getBoundingClientRect();
      if (!stage || !wrap) return;
      const margin = 12;
      const width = Math.min(TOPO_MENU_W, stage.width - margin * 2);
      const x = Math.max(stage.left + margin, Math.min(wrap.left, stage.right - margin - width));
      setTopoMenuBox({ left: x - wrap.left, width });
    };
    place();
    const observer = new ResizeObserver(place);
    if (mainRef.current) observer.observe(mainRef.current);
    return () => observer.disconnect();
  }, [topoTooltipOpen]);

  useEffect(() => {
    if (!topoTooltipOpen) return;
    const onDown = (e: MouseEvent) => {
      if (topoWrapRef.current && !topoWrapRef.current.contains(e.target as Node)) {
        setTopoTooltipOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [topoTooltipOpen]);

  useEffect(() => {
    const glCanvas = glCanvasRef.current;
    const hudCanvas = hudCanvasRef.current;
    const container = containerRef.current;
    if (!glCanvas || !hudCanvas || !container) return;

    let renderer: KeycapRenderer;
    try {
      renderer = new KeycapRenderer(glCanvas, hudCanvas, renderState);
      rendererRef.current = renderer;
      renderer.resize(container.clientWidth, container.clientHeight);
      renderer.applyCameraPreset(
        renderState.activeCam === 'custom' ? 'hero' : renderState.activeCam,
        renderState.selectedProfiles.length,
        renderState.mode
      );
    } catch {
      setWebglError(true);
      return;
    }

    const onContextLost = (e: Event) => {
      e.preventDefault();
      renderer.handleContextLost();
    };
    const onContextRestored = () => {
      renderer.handleContextRestored();
    };

    glCanvas.addEventListener('webglcontextlost', onContextLost);
    glCanvas.addEventListener('webglcontextrestored', onContextRestored);

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        renderer.resize(entry.contentRect.width, entry.contentRect.height);
      }
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      glCanvas.removeEventListener('webglcontextlost', onContextLost);
      glCanvas.removeEventListener('webglcontextrestored', onContextRestored);
      renderer.dispose();
      rendererRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    rendererRef.current?.setState(renderState);
  }, [renderState]);

  useEffect(() => {
    if (renderState.activeCam !== 'custom' && renderState.mode !== 'split') {
      rendererRef.current?.applyCameraPreset(
        renderState.activeCam,
        renderState.selectedProfiles.length,
        renderState.mode
      );
    }
  }, [renderState.activeCam, renderState.mode, camResetTrigger, renderState.selectedProfiles.length]);

  useEffect(() => {
    const glCanvas = glCanvasRef.current;
    if (!glCanvas) return;
    const onWheel = (e: WheelEvent) => {
      if (renderState.mode === 'split') return;
      e.preventDefault();
      rendererRef.current?.zoomBy(e.deltaY > 0 ? 1.085 : 0.92);
    };
    glCanvas.addEventListener('wheel', onWheel, { passive: false });
    return () => glCanvas.removeEventListener('wheel', onWheel);
  }, [renderState.mode]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    setTopoTooltipOpen(false);
    onCanvasPointerDown?.();
    if (renderState.mode === 'split') return;

    const d = dragRef.current;
    d.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);

    if (d.pointers.size === 2) {
      const pts = Array.from(d.pointers.values());
      d.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      d.active = false;
      rendererRef.current?.setDragging(false);
    } else if (d.pointers.size === 1) {
      d.active = true;
      d.panning = e.shiftKey || e.button === 2;
      d.lastX = e.clientX;
      d.lastY = e.clientY;
      rendererRef.current?.setDragging(true);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    rendererRef.current?.setMousePos(e.clientX - rect.left, e.clientY - rect.top);

    if (renderState.mode === 'split') return;
    const d = dragRef.current;
    if (d.pointers.has(e.pointerId)) {
      d.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (d.pointers.size === 2) {
      const pts = Array.from(d.pointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (d.lastPinchDist && dist > 10) {
        rendererRef.current?.zoomBy(d.lastPinchDist / dist);
      }
      d.lastPinchDist = dist;
      return;
    }

    if (!d.active) return;
    const dx = e.clientX - d.lastX;
    const dy = e.clientY - d.lastY;
    d.lastX = e.clientX;
    d.lastY = e.clientY;

    if (d.panning) {
      rendererRef.current?.panBy(dx, dy);
    } else {
      rendererRef.current?.orbitBy(dx, dy);
      if (renderState.activeCam !== 'custom') {
        onCamCustom();
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    d.pointers.delete(e.pointerId);
    if (d.pointers.size < 2) d.lastPinchDist = null;
    if (d.pointers.size === 0) {
      d.active = false;
      rendererRef.current?.setDragging(false);
    }
  };

  const handleDoubleClick = () => {
    if (renderState.mode !== 'split') {
      onSelectCamPreset('hero');
    }
  };

  if (webglError) {
    return (
      <div className="flex-1 h-full flex items-center justify-center p-6">
        <div className="max-w-sm space-y-2">
          <h2 className="text-lg font-semibold">
            <span className="ix-state ix-state--fault">The 3D view needs WebGL</span>
          </h2>
          <p>Turn on hardware acceleration in your browser settings, then reload this page.</p>
        </div>
      </div>
    );
  }

  const isSplit = renderState.mode === 'split';
  const is3D = !isSplit;
  const isElevationCam = renderState.activeCam === 'side' || renderState.activeCam === 'front';
  const showFocusRow = renderState.mode === 'single' || renderState.mode === 'split';
  const visibleRowIndices = renderState.showSpacebar ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4];
  const tiltLabel =
    renderState.tiltDeg > 0
      ? `+${renderState.tiltDeg.toFixed(1)}°`
      : `${renderState.tiltDeg.toFixed(1)}°`;

  return (
    <main ref={mainRef} className="@container flex-1 min-w-0 h-full flex flex-col">
      {/* On short windows the stage keeps a usable height and scrolls above the controls */}
      <div className="flex-1 min-h-0 overflow-x-hidden overflow-y-auto studio-scroll">
      <div
        ref={containerRef}
        className={`relative h-full overflow-hidden ${isSplit ? 'min-h-[620px] @min-[680px]:min-h-[400px]' : 'min-h-[180px]'}`}
      >
      <canvas
        ref={glCanvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={() => rendererRef.current?.setMousePos(-1, -1)}
        onDoubleClick={handleDoubleClick}
        onContextMenu={(e) => e.preventDefault()}
        className={`absolute inset-0 w-full h-full block ${
          isSplit ? 'touch-pan-y cursor-crosshair' : 'touch-none cursor-grab active:cursor-grabbing'
        }`}
      />
      <canvas
        ref={hudCanvasRef}
        className="absolute inset-0 w-full h-full block pointer-events-none"
      />

      {/* Top-down reference keycap slice box in 2D Blueprint mode */}
      {isSplit && (
        <BlueprintSliceBox
          selectedProfiles={renderState.selectedProfiles}
          focusRow={renderState.focusRow}
          sliceX={renderState.splitSliceX}
          sliceZ={renderState.splitSliceZ}
          onSliceXChange={onSetSplitSliceX}
          onSliceZChange={onSetSplitSliceZ}
          onResetSlices={onResetSplitSlices}
        />
      )}

      </div>
      </div>

      {/* View controls. Slots 2 and 3 swap between 3D and 2D options so the row does not shift. */}
      <div className="studio-compact relative z-20 shrink-0 select-none flex flex-wrap items-end gap-x-5 gap-y-2 px-4 pt-2 pb-3 bg-ix-bg border-t border-ix-line">
        <ToggleGroup
          label="View"
          choices={VIEW_MODES.map((m) => ({
            key: m.id,
            label: (
              <>
                <span className="hidden sm:inline">{m.label}</span>
                <span className="sm:hidden">{m.shortLabel}</span>
              </>
            ),
            pressed: renderState.mode === m.id,
            onPick: () => onModeChange(m.id),
            title: `${m.label} (key ${m.shortcut})`,
          }))}
        />

        {is3D ? (
          <>
            <ToggleGroup
              label="Camera"
              choices={CAM_PRESETS.map((cam) => ({
                key: cam.id,
                label: cam.label,
                pressed: renderState.activeCam === cam.id,
                onPick: () => onSelectCamPreset(cam.id),
              }))}
            />
            <ToggleGroup
              label="Projection"
              choices={[
                { key: 'persp', label: 'Persp', title: 'Perspective', pressed: !renderState.ortho, onPick: () => onSetOrtho(false) },
                { key: 'ortho', label: 'Ortho', title: 'Orthographic', pressed: renderState.ortho, onPick: () => onSetOrtho(true) },
              ]}
            />
            <div ref={topoWrapRef} className="relative shrink-0" onMouseLeave={() => setTopoTooltipOpen(false)}>
              {topoTooltipOpen && (
                <div className="absolute bottom-[34px] pb-2 z-30" style={topoMenuBox}>
                  <div className="ix-float p-4 space-y-3">
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input type="checkbox" checked={renderState.showTopoLines} onChange={onToggleTopoLines} />
                      Contours every 0.2 mm
                    </label>
                    <label className="block">
                      <span className="flex justify-between text-sm text-ix-ink-muted">
                        Line opacity
                        <span className="ix-num">{Math.round(renderState.topoLineOpacity * 100)}%</span>
                      </span>
                      <input
                        type="range"
                        min={5}
                        max={100}
                        step={5}
                        disabled={!renderState.showTopo || !renderState.showTopoLines}
                        value={Math.round(renderState.topoLineOpacity * 100)}
                        onChange={(e) => onTopoLineOpacityChange(parseFloat(e.target.value) / 100)}
                        className="w-full"
                      />
                    </label>
                  </div>
                </div>
              )}
              <span className="ix-label">Show</span>
              <div className="ix-toggle" role="group" aria-label="Show">
                <button
                  type="button"
                  aria-pressed={renderState.showTopo}
                  onClick={onToggleTopo}
                  onMouseEnter={() => setTopoTooltipOpen(true)}
                  title="Depth map (key T)"
                >
                  Depth
                </button>
                <button
                  type="button"
                  aria-expanded={topoTooltipOpen}
                  aria-label="Contour line options"
                  onClick={() => setTopoTooltipOpen((v) => !v)}
                >
                  <ChevronUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-pressed={renderState.cutaway}
                  onClick={onToggleCutaway}
                  onMouseEnter={() => setTopoTooltipOpen(false)}
                  title="Cut the caps in half (key C)"
                >
                  Cutaway
                </button>
                {/* The mm guides only apply to the side and front elevation cameras */}
                {isElevationCam && (
                  <button
                    type="button"
                    aria-pressed={renderState.showGuides}
                    onClick={onToggleGuides}
                    title="Height guides in mm above the plate"
                  >
                    Guides
                  </button>
                )}
              </div>
            </div>
          </>
        ) : (
          <>
            <ToggleGroup
              label="Layout"
              choices={[
                { key: 'overlay', label: 'Overlay', pressed: renderState.splitOverlay, onPick: () => onSetSplitOverlay(true) },
                { key: 'spread', label: 'Spread', pressed: !renderState.splitOverlay, onPick: () => onSetSplitOverlay(false) },
              ]}
            />
            <ToggleGroup
              label="Board tilt"
              choices={[
                { key: 'flat', label: 'Flat', pressed: !renderState.splitUseTilt, onPick: () => onSetSplitUseTilt(false) },
                {
                  key: 'tilt',
                  label: <span className="ix-num">{tiltLabel}</span>,
                  pressed: renderState.splitUseTilt,
                  onPick: () => onSetSplitUseTilt(true),
                },
              ]}
            />
          </>
        )}

        {showFocusRow && (
          <ToggleGroup
            label="Row"
            choices={visibleRowIndices.map((idx) => ({
              key: ROW_LABELS[idx],
              label: <span className="ix-mono">{ROW_LABELS[idx]}</span>,
              pressed: renderState.focusRow === idx,
              onPick: () => onFocusRowChange(idx),
              title: ROW_NAMES[idx],
            }))}
          />
        )}
      </div>
    </main>
  );
}
