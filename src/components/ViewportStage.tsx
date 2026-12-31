import { useEffect, useLayoutEffect, useRef, useState } from 'react';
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
  { id: 'single', label: 'Single Key', shortLabel: 'Single', shortcut: '2' },
  { id: 'overlay', label: 'Overlay', shortLabel: 'Overlay', shortcut: '3' },
  { id: 'split', label: '2D Blueprint', shortLabel: '2D', shortcut: '4' },
];

const CAM_PRESETS: { id: Exclude<CameraPreset, 'custom'>; label: string }[] = [
  { id: 'hero', label: '3/4' },
  { id: 'side', label: 'Side' },
  { id: 'front', label: 'Front' },
  { id: 'top', label: 'Top' },
];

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
      <div className="flex-1 h-full flex items-center justify-center bg-[#0b0d12] p-6 text-center">
        <div className="max-w-sm space-y-2">
          <h2 className="text-base font-semibold text-white">WebGL Viewport Unavailable</h2>
          <p className="text-sm text-[#8e98ad]">
            Hardware-accelerated WebGL is required to render interactive 3D keycap meshes.
          </p>
        </div>
      </div>
    );
  }

  const isSplit = renderState.mode === 'split';
  const is3D = !isSplit;
  const isElevationCam = renderState.activeCam === 'side' || renderState.activeCam === 'front';
  const showFocusRow = renderState.mode === 'single' || renderState.mode === 'split';
  const visibleRowIndices = renderState.showSpacebar ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4];
  const r = renderState.focusRow;
  const tiltLabel =
    renderState.tiltDeg > 0
      ? `+${renderState.tiltDeg.toFixed(1)}°`
      : `${renderState.tiltDeg.toFixed(1)}°`;

  return (
    <main
      ref={containerRef}
      className="relative flex-1 min-w-0 h-full overflow-hidden bg-[radial-gradient(ellipse_at_50%_32%,#1a1f2c_0%,#0e1118_58%,#090b10_100%)]"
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
        className={`absolute inset-0 w-full h-full block touch-none ${
          isSplit ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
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

      {/* ZERO-SHIFT FULL-WIDTH UNIFIED VIEW DOCK */}
      {/* All view controls left-aligned with matching dividers across all modes */}
      <div className="absolute bottom-3.5 left-3.5 right-3.5 pointer-events-none z-20 select-none">
        <div className="pointer-events-auto w-full flex flex-wrap items-end justify-start gap-y-2 gap-x-2.5 px-3 py-2 rounded-xl bg-[#0d1018]/92 backdrop-blur-md border border-white/[0.11] shadow-[0_12px_36px_rgba(0,0,0,0.52)]">
            {/* 1. VIEW MODE — Always at exact x = 0 */}
            <div className="flex flex-col gap-1 shrink-0">
              <span className="text-[10px] font-medium text-[#758098] leading-none pl-0.5">
                View
              </span>
              <div className="inline-flex items-center gap-0.5 bg-[#080a0f]/85 p-0.5 rounded-lg border border-white/[0.07]">
                {VIEW_MODES.map((m) => {
                  const active = renderState.mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onModeChange(m.id)}
                      title={`${m.label} (Key ${m.shortcut})`}
                      className={`px-2 py-1 text-[11.5px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#1f2636] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                          : 'text-[#8c96ab] hover:text-white'
                      }`}
                    >
                      <span className="hidden sm:inline">{m.label}</span>
                      <span className="sm:hidden">{m.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="w-px h-8 bg-white/[0.09] hidden sm:block self-end mb-0.5" aria-hidden="true" />

            {/* 2. SLOT 2: Camera (3D) or Layout Overlay/Spread (2D Blueprint) — Identical slot width */}
            {is3D ? (
              <div className="flex flex-col gap-1 shrink-0">
                <span className="text-[10px] font-medium text-[#758098] leading-none pl-0.5">
                  Camera
                </span>
                <div className="min-w-[162px] inline-flex items-center gap-0.5 bg-[#080a0f]/85 p-0.5 rounded-lg border border-white/[0.07]">
                  {CAM_PRESETS.map((cam) => {
                    const active = renderState.activeCam === cam.id;
                    return (
                      <button
                        key={cam.id}
                        type="button"
                        onClick={() => onSelectCamPreset(cam.id)}
                        className={`flex-1 px-2 py-1 text-[11.5px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-white/[0.13] text-white'
                            : 'text-[#8c96ab] hover:text-white'
                        }`}
                      >
                        {cam.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-1 shrink-0">
                <span className="text-[10px] font-medium text-[#758098] leading-none pl-0.5">
                  Layout
                </span>
                <div className="min-w-[162px] inline-flex items-center gap-0.5 bg-[#080a0f]/85 p-0.5 rounded-lg border border-white/[0.07]">
                  <button
                    type="button"
                    onClick={() => onSetSplitOverlay(true)}
                    className={`flex-1 px-2.5 py-1 text-[11.5px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      renderState.splitOverlay
                        ? 'bg-white/[0.13] text-white'
                        : 'text-[#8c96ab] hover:text-white'
                    }`}
                  >
                    Overlay
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetSplitOverlay(false)}
                    className={`flex-1 px-2.5 py-1 text-[11.5px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      !renderState.splitOverlay
                        ? 'bg-white/[0.13] text-white'
                        : 'text-[#8c96ab] hover:text-white'
                    }`}
                  >
                    Spread
                  </button>
                </div>
              </div>
            )}

            <div className="w-px h-8 bg-white/[0.09] hidden sm:block self-end mb-0.5" aria-hidden="true" />

            {/* 3. SLOT 3: Projection (3D) or Board Tilt (2D Blueprint) — Separate 2-way toggle in the exact same slot */}
            {is3D ? (
              <div className="flex flex-col gap-1 shrink-0">
                <span className="text-[10px] font-medium text-[#758098] leading-none pl-0.5">
                  Projection
                </span>
                <div className="min-w-[106px] inline-flex items-center gap-0.5 bg-[#080a0f]/85 p-0.5 rounded-lg border border-white/[0.07]">
                  <button
                    type="button"
                    onClick={() => onSetOrtho(false)}
                    className={`flex-1 px-2 py-1 text-[11.5px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      !renderState.ortho
                        ? 'bg-[#1f2636] text-white'
                        : 'text-[#8c96ab] hover:text-white'
                    }`}
                  >
                    Persp
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetOrtho(true)}
                    className={`flex-1 px-2 py-1 text-[11.5px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      renderState.ortho
                        ? 'bg-[#5da9ff]/20 text-[#96caff]'
                        : 'text-[#8c96ab] hover:text-white'
                    }`}
                  >
                    Ortho
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-1 shrink-0">
                <span className="text-[10px] font-medium text-[#758098] leading-none pl-0.5">
                  Board Tilt
                </span>
                <div className="min-w-[106px] inline-flex items-center gap-0.5 bg-[#080a0f]/85 p-0.5 rounded-lg border border-white/[0.07]">
                  <button
                    type="button"
                    onClick={() => onSetSplitUseTilt(false)}
                    className={`flex-1 px-2 py-1 text-[11.5px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      !renderState.splitUseTilt
                        ? 'bg-[#1f2636] text-white'
                        : 'text-[#8c96ab] hover:text-white'
                    }`}
                  >
                    Flat
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetSplitUseTilt(true)}
                    className={`flex-1 px-2 py-1 text-[11.5px] font-mono tabular-nums font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      renderState.splitUseTilt
                        ? 'bg-[#5da9ff]/20 text-[#96caff]'
                        : 'text-[#8c96ab] hover:text-white'
                    }`}
                  >
                    {tiltLabel}
                  </button>
                </div>
              </div>
            )}

            {/* 4. SLOT 4: Layers (3D only; Guides appears ONLY in Side / Front elevation cameras) */}
            {is3D && (
              <>
                <div className="w-px h-8 bg-white/[0.09] hidden sm:block self-end mb-0.5" aria-hidden="true" />
                <div className="flex flex-col gap-1 shrink-0">
                  <span className="text-[10px] font-medium text-[#758098] leading-none pl-0.5">
                    Layers
                  </span>
                  <div className="inline-flex items-center gap-1 bg-[#080a0f]/85 p-0.5 rounded-lg border border-white/[0.07]">
                    {/* Constant-Width Topo Control + Expanding Upward Config Tooltip (no redundant Topo toggle inside) */}
                    <div
                      ref={topoWrapRef}
                      className="relative inline-flex items-center"
                      onMouseEnter={() => setTopoTooltipOpen(true)}
                      onMouseLeave={() => setTopoTooltipOpen(false)}
                    >
                      {topoTooltipOpen && (
                        <div className="absolute bottom-full left-0 pb-2 z-30">
                          <div className="w-[228px] p-3 rounded-xl bg-[#121622]/98 backdrop-blur-md border border-white/[0.14] shadow-[0_14px_38px_rgba(0,0,0,0.65)] space-y-2.5">
                            <div className="text-[11.5px] font-semibold text-[#eef1f8]">
                              Topo Depth Settings
                            </div>

                            <button
                              type="button"
                              role="switch"
                              aria-checked={renderState.showTopoLines}
                              onClick={onToggleTopoLines}
                              className="w-full flex items-center justify-between gap-2 py-0.5 text-left cursor-pointer"
                            >
                              <div>
                                <div className="text-[11.5px] font-medium text-[#e1e7f4]">
                                  Contour Lines
                                </div>
                                <div className="text-[10px] text-[#7b869e]">
                                  Subtle 0.2 mm elevation rings
                                </div>
                              </div>
                              <span
                                className={`w-8 h-[18px] rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                                  renderState.showTopoLines && renderState.showTopo
                                    ? 'bg-[#38c49a]'
                                    : 'bg-white/[0.14]'
                                }`}
                              >
                                <span
                                  className={`w-3.5 h-3.5 rounded-full bg-white shadow-sm transition-transform ${
                                    renderState.showTopoLines && renderState.showTopo
                                      ? 'translate-x-3.5'
                                      : 'translate-x-0'
                                  }`}
                                />
                              </span>
                            </button>

                            <div
                              className={`space-y-1.5 pt-2 border-t border-white/[0.07] transition-opacity ${
                                renderState.showTopo && renderState.showTopoLines
                                  ? 'opacity-100'
                                  : 'opacity-40 pointer-events-none'
                              }`}
                            >
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-[#9fa9bf]">Line Opacity</span>
                                <span className="font-mono tabular-nums text-[#70dfc0]">
                                  {Math.round(renderState.topoLineOpacity * 100)}%
                                </span>
                              </div>
                              <input
                                type="range"
                                min={5}
                                max={100}
                                step={5}
                                value={Math.round(renderState.topoLineOpacity * 100)}
                                onChange={(e) => onTopoLineOpacityChange(parseFloat(e.target.value) / 100)}
                                aria-label="Topo contour line opacity"
                                className="studio-range"
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      <div
                        className={`inline-flex items-center rounded-md overflow-hidden border transition-colors ${
                          renderState.showTopo
                            ? 'bg-[#38c49a]/18 text-[#7be7c5] border-[#38c49a]/35'
                            : 'text-[#8c96ab] hover:text-white border-transparent'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={onToggleTopo}
                          title="Toggle topographical depth map (Key T)"
                          className="pl-2 pr-1 py-1 text-[11.5px] font-medium whitespace-nowrap cursor-pointer"
                        >
                          Topo
                        </button>
                        <button
                          type="button"
                          onClick={() => setTopoTooltipOpen((v) => !v)}
                          aria-label="Configure Topo Depth options"
                          title="Configure Topo contour lines & opacity"
                          className="pr-1.5 pl-0.5 py-1 hover:text-white transition-colors cursor-pointer"
                        >
                          <ChevronUp
                            className={`w-3 h-3 transition-transform ${
                              topoTooltipOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={onToggleCutaway}
                      title="Toggle 3D half-cap cutaway (Key C)"
                      className={`px-2 py-1 text-[11.5px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                        renderState.cutaway
                          ? 'bg-[#5da9ff]/18 text-[#96caff] border-[#5da9ff]/35'
                          : 'text-[#8c96ab] hover:text-white border-transparent'
                      }`}
                    >
                      Cutaway
                    </button>

                    {/* Guides ONLY shown in Side & Front elevation views where keyboard-referenced mm guides apply */}
                    {isElevationCam && (
                      <button
                        type="button"
                        onClick={onToggleGuides}
                        title="Toggle keyboard-referenced millimeter guides"
                        className={`px-2 py-1 text-[11.5px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          renderState.showGuides
                            ? 'bg-white/[0.12] text-[#edf1f9]'
                            : 'text-[#8c96ab] hover:text-white'
                        }`}
                      >
                        Guides
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
            {/* 5. SLOT 5: Focus Row — Left-aligned with matching divider */}
            {showFocusRow && (
              <>
                <div className="w-px h-8 bg-white/[0.09] hidden sm:block self-end mb-0.5" aria-hidden="true" />
                <div className="flex flex-col gap-1 shrink-0">
                  <span className="text-[10px] font-medium text-[#758098] leading-none pl-0.5">
                    Focus Row
                  </span>
                  <div
                    className="inline-flex items-center gap-0.5 bg-[#080a0f]/85 p-0.5 rounded-lg border border-white/[0.07]"
                    title={ROW_NAMES[r]}
                  >
                    {visibleRowIndices.map((idx) => {
                      const active = renderState.focusRow === idx;
                      return (
                        <button
                          key={ROW_LABELS[idx]}
                          type="button"
                          onClick={() => onFocusRowChange(idx)}
                          title={ROW_NAMES[idx]}
                          className={`min-w-[26px] px-1.5 py-1 text-[11px] font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'bg-[#5da9ff]/20 text-[#96caff]'
                              : 'text-[#8c96ab] hover:text-white'
                          }`}
                        >
                          {ROW_LABELS[idx]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
        </div>
      </div>
    </main>
  );
}
