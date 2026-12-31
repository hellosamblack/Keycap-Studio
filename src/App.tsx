import { useCallback, useEffect, useMemo, useState } from 'react';
import { ModifyProfilesModal } from './components/ModifyProfilesModal';
import { ProfileSidebar } from './components/ProfileSidebar';
import { SettingsModal } from './components/SettingsModal';
import { TopBar } from './components/TopBar';
import { ViewportStage } from './components/ViewportStage';
import {
  CameraPreset,
  HoveredSpec,
  KeycapProfile,
  getProfilePeak,
  PROFILES,
  SHAPE_FILTER_DEFAULTS,
  ShapeFilter,
  ViewMode,
} from './data/profiles';
import { RenderState } from './engine/webglRenderer';

const DEFAULT_SELECTED = ['cherry', 'oem', 'sa', 'mt3'];
const DEFAULT_TILT = 6.0;
const DEFAULT_CONTOUR_OPACITY = 0.28;

export default function App() {
  const [selectedIds, setSelectedIds] = useState<string[]>(DEFAULT_SELECTED);
  const [shapeFilter, setShapeFilter] = useState<ShapeFilter>('all');
  const [mode, setMode] = useState<ViewMode>('side-by-side');
  const [tiltDeg, setTiltDeg] = useState<number>(DEFAULT_TILT);
  const [focusRow, setFocusRow] = useState<number>(3);
  const [cutaway, setCutaway] = useState<boolean>(false);
  const [showSpacebar, setShowSpacebar] = useState<boolean>(false);
  const [showTopo, setShowTopo] = useState<boolean>(true);
  const [showTopoLines, setShowTopoLines] = useState<boolean>(false);
  const [topoLineOpacity, setTopoLineOpacity] = useState<number>(DEFAULT_CONTOUR_OPACITY);
  const [showGuides, setShowGuides] = useState<boolean>(true);
  const [ortho, setOrtho] = useState<boolean>(false);
  const [activeCam, setActiveCam] = useState<CameraPreset>('hero');
  const [splitOverlay, setSplitOverlay] = useState<boolean>(true);
  const [splitUseTilt, setSplitUseTilt] = useState<boolean>(false);
  const [splitSliceX, setSplitSliceX] = useState<number>(0);
  const [splitSliceZ, setSplitSliceZ] = useState<number>(0);
  const [camResetTrigger, setCamResetTrigger] = useState<number>(0);

  const [leftOpen, setLeftOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 960 : true
  );
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [modifyOpen, setModifyOpen] = useState<boolean>(false);
  const [hoveredSpec, setHoveredSpec] = useState<HoveredSpec | null>(null);
  const [draggingProfileId, setDraggingProfileId] = useState<string | null>(null);

  const selectedProfiles = useMemo(
    () =>
      selectedIds
        .map((id) => PROFILES.find((p) => p.id === id))
        .filter((p): p is KeycapProfile => Boolean(p)),
    [selectedIds]
  );

  const finding = useMemo(() => {
    const peaks = selectedProfiles
      .map((p) => ({ name: p.name, h: getProfilePeak(p, focusRow).height }))
      .sort((a, b) => a.h - b.h);
    const low = peaks[0];
    const high = peaks[peaks.length - 1];
    if (!low) return '';
    if (peaks.length === 1) return `${low.name} peaks at ${low.h.toFixed(1)} mm`;
    return `${low.name} is lowest at ${low.h.toFixed(1)} mm, ${high.name} tallest at ${high.h.toFixed(1)} mm`;
  }, [selectedProfiles, focusRow]);

  const selectCamPreset = useCallback((preset: CameraPreset) => {
    setActiveCam(preset);
    if (preset === 'hero') {
      setOrtho(false);
    } else if (preset !== 'custom') {
      setOrtho(true);
    }
    setCamResetTrigger((n) => n + 1);
  }, []);

  const handleModeChange = useCallback(
    (nextMode: ViewMode) => {
      setMode(nextMode);
      if (nextMode !== 'split') {
        const targetCam: CameraPreset =
          nextMode === 'single'
            ? 'hero'
            : nextMode === 'overlay'
            ? 'side'
            : activeCam === 'custom'
            ? 'hero'
            : activeCam;
        setActiveCam(targetCam);
        setOrtho(targetCam !== 'hero');
        setCamResetTrigger((n) => n + 1);
      }
    },
    [activeCam]
  );

  const handleShapeFilterChange = useCallback((nextFilter: ShapeFilter) => {
    setShapeFilter(nextFilter);
    setSelectedIds(SHAPE_FILTER_DEFAULTS[nextFilter]);
  }, []);

  const handleToggleProfile = useCallback((id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev;
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 5) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  }, []);

  const handleReorderProfiles = useCallback((fromIndex: number, toIndex: number) => {
    setSelectedIds((prev) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length ||
        fromIndex === toIndex
      ) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }, []);

  const handleApplyPreset = useCallback((ids: string[]) => {
    setShapeFilter('all');
    setSelectedIds(ids);
  }, []);

  const handleToggleShowSpacebar = useCallback(() => {
    setShowSpacebar((prev) => {
      const next = !prev;
      if (!next && focusRow === 5) {
        setFocusRow(3);
      }
      return next;
    });
  }, [focusRow]);

  const handleResetAll = useCallback(() => {
    setShapeFilter('all');
    setSelectedIds(DEFAULT_SELECTED);
    setMode('side-by-side');
    setTiltDeg(DEFAULT_TILT);
    setFocusRow(3);
    setCutaway(false);
    setShowSpacebar(false);
    setShowTopo(true);
    setShowTopoLines(false);
    setTopoLineOpacity(DEFAULT_CONTOUR_OPACITY);
    setShowGuides(true);
    setSplitOverlay(true);
    setSplitUseTilt(false);
    setSplitSliceX(0);
    setSplitSliceZ(0);
    setActiveCam('hero');
    setOrtho(false);
    setCamResetTrigger((n) => n + 1);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (settingsOpen || modifyOpen) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === '1') handleModeChange('side-by-side');
      else if (e.key === '2') handleModeChange('single');
      else if (e.key === '3') handleModeChange('overlay');
      else if (e.key === '4') handleModeChange('split');
      else if (e.key.toLowerCase() === 'r') selectCamPreset('hero');
      else if (e.key.toLowerCase() === 't' && mode !== 'split') setShowTopo((v) => !v);
      else if (e.key.toLowerCase() === 'c' && mode !== 'split') setCutaway((v) => !v);
      else if (e.key.toLowerCase() === 'l' && mode !== 'split') {
        setShowTopoLines((v) => {
          const next = !v;
          if (next) setShowTopo(true);
          return next;
        });
      } else if (mode === 'single' && (e.key === 'ArrowLeft' || e.key === 'ArrowUp')) {
        e.preventDefault();
        setFocusRow((prev) => Math.max(0, prev - 1));
      } else if (mode === 'single' && (e.key === 'ArrowRight' || e.key === 'ArrowDown')) {
        e.preventDefault();
        const maxRow = showSpacebar ? 5 : 4;
        setFocusRow((prev) => Math.min(maxRow, prev + 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleModeChange, selectCamPreset, mode, showSpacebar, settingsOpen, modifyOpen]);

  const renderState: RenderState = useMemo(
    () => ({
      selectedProfiles,
      mode,
      tiltDeg,
      focusRow,
      cutaway,
      showSpacebar,
      showTopo,
      showTopoLines,
      topoLineOpacity,
      showGuides,
      ortho,
      activeCam,
      splitOverlay,
      splitUseTilt,
      splitSliceX,
      splitSliceZ,
      hoveredSpec,
      draggingProfileId,
    }),
    [
      selectedProfiles,
      mode,
      tiltDeg,
      focusRow,
      cutaway,
      showSpacebar,
      showTopo,
      showTopoLines,
      topoLineOpacity,
      showGuides,
      ortho,
      activeCam,
      splitOverlay,
      splitUseTilt,
      splitSliceX,
      splitSliceZ,
      hoveredSpec,
      draggingProfileId,
    ]
  );

  const handleCanvasPointerDown = useCallback(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 960) {
      setLeftOpen(false);
    }
  }, []);

  return (
    <div className="w-screen h-screen flex flex-col overflow-hidden bg-ix-bg text-ix-ink">
      <TopBar
        leftOpen={leftOpen}
        onToggleLeft={() => setLeftOpen((v) => !v)}
        tiltDeg={tiltDeg}
        finding={finding}
        onOpenSettings={() => setSettingsOpen(true)}
        onResetAll={handleResetAll}
      />

      <div className="relative flex-1 min-h-0 flex overflow-hidden">
        {leftOpen && (
          <div
            onClick={() => setLeftOpen(false)}
            className="lg:hidden fixed inset-0 top-[60px] bg-ix-bg/70 z-20"
            aria-hidden="true"
          />
        )}

        {/* Left Active Profiles & Grouped Specs Table */}
        <div
          className={`shrink-0 fixed lg:static inset-y-0 top-[60px] lg:top-0 left-0 z-30 h-[calc(100vh-60px)] lg:h-full transition-transform duration-200 ease-out ${
            leftOpen ? 'translate-x-0' : '-translate-x-full lg:hidden'
          }`}
        >
          <ProfileSidebar
            selectedProfiles={selectedProfiles}
            focusRow={focusRow}
            showSpacebar={showSpacebar}
            tiltDeg={tiltDeg}
            hoveredSpec={hoveredSpec}
            onFocusRowChange={setFocusRow}
            onReorderProfiles={handleReorderProfiles}
            onRemoveProfile={handleToggleProfile}
            onApplyPreset={handleApplyPreset}
            onHoverSpec={setHoveredSpec}
            onDraggingProfileChange={setDraggingProfileId}
            onOpenModifyModal={() => setModifyOpen(true)}
          />
        </div>

        {/* Full-Bleed Stage + Zero-Shift Labeled View Dock */}
        <ViewportStage
          renderState={renderState}
          onModeChange={handleModeChange}
          onFocusRowChange={setFocusRow}
          onSelectCamPreset={selectCamPreset}
          onCamCustom={() => setActiveCam('custom')}
          onSetOrtho={setOrtho}
          onToggleTopo={() => setShowTopo((v) => !v)}
          onToggleTopoLines={() => {
            setShowTopoLines((v) => {
              const next = !v;
              if (next) setShowTopo(true);
              return next;
            });
          }}
          onTopoLineOpacityChange={setTopoLineOpacity}
          onToggleCutaway={() => setCutaway((v) => !v)}
          onToggleGuides={() => setShowGuides((v) => !v)}
          onSetSplitOverlay={setSplitOverlay}
          onSetSplitUseTilt={setSplitUseTilt}
          onSetSplitSliceX={setSplitSliceX}
          onSetSplitSliceZ={setSplitSliceZ}
          onResetSplitSlices={() => {
            setSplitSliceX(0);
            setSplitSliceZ(0);
          }}
          onCanvasPointerDown={handleCanvasPointerDown}
          camResetTrigger={camResetTrigger}
        />
      </div>

      {/* Modify Displayed Profiles Modal */}
      <ModifyProfilesModal
        open={modifyOpen}
        onClose={() => setModifyOpen(false)}
        focusRow={focusRow}
        selectedIds={selectedIds}
        shapeFilter={shapeFilter}
        onShapeFilterChange={handleShapeFilterChange}
        onToggleProfile={handleToggleProfile}
      />

      {/* Keyboard Angle & Display Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        tiltDeg={tiltDeg}
        onTiltChange={setTiltDeg}
        showSpacebar={showSpacebar}
        onToggleShowSpacebar={handleToggleShowSpacebar}
      />
    </div>
  );
}
