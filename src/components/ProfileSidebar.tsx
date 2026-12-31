import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Plus,
  X,
} from 'lucide-react';
import {
  COMPARISON_PRESETS,
  DEFAULT_TRANSPOSED_SPECS,
  formatSpecDelta,
  formatSpecValue,
  getProfileRowMetrics,
  getSpecNumericValue,
  HoveredSpec,
  KeycapProfile,
  ROW_LABELS,
  SPEC_COLUMN_GROUPS,
  SPEC_COLUMNS,
  SpecColumnGroup,
  SpecColumnId,
} from '../data/profiles';
import { dimensionSources, specSource } from '../data/provenance';
import { ApproxBadge } from './ApproxBadge';
import { KeyboardRowSelector } from './KeyboardRowSelector';
import { SpecDiagramCard } from './SpecDiagramCard';

interface ProfileSidebarProps {
  selectedProfiles: KeycapProfile[];
  focusRow: number;
  showSpacebar: boolean;
  tiltDeg: number;
  hoveredSpec: HoveredSpec | null;
  onFocusRowChange: (row: number) => void;
  onReorderProfiles: (fromIndex: number, toIndex: number) => void;
  onRemoveProfile: (id: string) => void;
  onApplyPreset: (ids: string[]) => void;
  onHoverSpec: (spec: HoveredSpec | null) => void;
  onDraggingProfileChange?: (profileId: string | null) => void;
  onOpenModifyModal: () => void;
}

/** Single-hue heatmap tint: stronger accent means a larger value (t in [0, 1]) */
function getHeatmapColor(t: number): string {
  const pct = Math.round(6 + Math.max(0, Math.min(1, t)) * 44);
  return `color-mix(in srgb, var(--ix-accent) ${pct}%, var(--ix-bg))`;
}

export function ProfileSidebar({
  selectedProfiles,
  focusRow,
  showSpacebar,
  tiltDeg,
  hoveredSpec,
  onFocusRowChange,
  onReorderProfiles,
  onRemoveProfile,
  onApplyPreset,
  onHoverSpec,
  onDraggingProfileChange,
  onOpenModifyModal,
}: ProfileSidebarProps) {
  const [visibleSpecs, setVisibleSpecs] = useState<SpecColumnId[]>(DEFAULT_TRANSPOSED_SPECS);
  const [heatmapRows, setHeatmapRows] = useState<Set<SpecColumnId>>(() => new Set());
  const [openInfoGroups, setOpenInfoGroups] = useState<Set<SpecColumnGroup>>(() => new Set());
  const [rowPickerOpen, setRowPickerOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [addColHovered, setAddColHovered] = useState(false);

  // Pointer-based real-time column reordering with magnetic stickiness + FLIP glide animation
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [settlingDragId, setSettlingDragId] = useState<string | null>(null);
  const [dragOffsetX, setDragOffsetX] = useState<number>(0);

  // Resizable sidebar state: null = auto-fit all selected columns cleanly
  const [customWidth, setCustomWidth] = useState<number | null>(null);
  const [isResizing, setIsResizing] = useState(false);
  const [winWidth, setWinWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440
  );
  const [measuredAutoWidth, setMeasuredAutoWidth] = useState<number>(470);

  const pickerRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const labelHeaderRef = useRef<HTMLTableCellElement>(null);
  const headerRefs = useRef<Map<string, HTMLTableCellElement>>(new Map());
  const selectedIdsRef = useRef<string[]>([]);
  const prevLeftsRef = useRef<Map<string, number> | null>(null);
  const dragSwapCompRef = useRef<{ id: string; prevSlotLeft: number } | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const dragStateRef = useRef<{
    id: string;
    startX: number;
    anchorX: number;
    pointerX: number;
    started: boolean;
  } | null>(null);

  const selectedKey = selectedProfiles.map((p) => p.id).join(',');
  selectedIdsRef.current = selectedProfiles.map((p) => p.id);

  // Retain the current temporary 3D/2D spec view when moving vertically across
  // section headers or expanded info cards as long as the cursor stays within
  // the horizontal bounds of the currently displayed column.
  const handleDividerPointer = useCallback(
    (e: React.MouseEvent<HTMLTableRowElement>) => {
      if (activeDragId || !hoveredSpec) return;
      const x = e.clientX;
      const pad = 4;
      if (hoveredSpec.profileId === null) {
        const labelRect = labelHeaderRef.current?.getBoundingClientRect();
        const refId = selectedProfiles[0]?.id;
        const refRect = refId ? headerRefs.current.get(refId)?.getBoundingClientRect() : undefined;
        const inLabel = labelRect ? x >= labelRect.left - pad && x <= labelRect.right + pad : false;
        const inRef = refRect ? x >= refRect.left - pad && x <= refRect.right + pad : false;
        if (!inLabel && !inRef) {
          onHoverSpec(null);
        }
      } else {
        const colRect = headerRefs.current.get(hoveredSpec.profileId)?.getBoundingClientRect();
        if (!colRect || x < colRect.left - pad || x > colRect.right + pad) {
          onHoverSpec(null);
        }
      }
    },
    [activeDragId, hoveredSpec, selectedProfiles, onHoverSpec]
  );

  useEffect(() => {
    const onResize = () => setWinWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    onDraggingProfileChange?.(activeDragId);
  }, [activeDragId, onDraggingProfileChange]);

  useEffect(() => {
    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      if (settleTimerRef.current) window.clearTimeout(settleTimerRef.current);
      onDraggingProfileChange?.(null);
    };
  }, [onDraggingProfileChange]);

  useEffect(() => {
    if (!rowPickerOpen) return;
    const onDown = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setRowPickerOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [rowPickerOpen]);

  const canAddMore = selectedProfiles.length < 5;
  const canRemove = selectedProfiles.length > 1;

  // Measure the table's exact intrinsic pixel width synchronously before paint (paused while dragging)
  useLayoutEffect(() => {
    if (activeDragId) return;
    const table = tableRef.current;
    if (!table) return;
    const prevWidth = table.style.width;
    table.style.width = 'max-content';
    const intrinsic = Math.ceil(table.getBoundingClientRect().width);
    table.style.width = prevWidth;

    const scrollbarBuffer = 16;
    const maxCap = Math.max(380, Math.min(760, Math.floor(winWidth * 0.56)));
    const nextWidth = Math.max(344, Math.min(maxCap, intrinsic + scrollbarBuffer));
    setMeasuredAutoWidth(nextWidth);
  }, [selectedProfiles, visibleSpecs, focusRow, winWidth, activeDragId]);

  // FLIP animation for displaced columns + seamless anchor compensation for the dragged column
  useLayoutEffect(() => {
    const prevLefts = prevLeftsRef.current;
    const swapComp = dragSwapCompRef.current;
    const table = tableRef.current;
    if (!prevLefts || !table) return;

    const tableLeft = table.getBoundingClientRect().left;

    // 1. Compensate dragged column anchor so it stays locked smoothly under the cursor after swapping slots
    if (swapComp && dragStateRef.current && dragStateRef.current.id === swapComp.id) {
      const draggedTh = headerRefs.current.get(swapComp.id);
      if (draggedTh) {
        const newSlotLeft = tableLeft + draggedTh.offsetLeft;
        const slotDelta = newSlotLeft - swapComp.prevSlotLeft;
        dragStateRef.current.anchorX += slotDelta;
        const compensated = (dragStateRef.current.pointerX - dragStateRef.current.anchorX) * 0.86;
        setDragOffsetX(compensated);
      }
    }

    // 2. Smooth FLIP glide animation for every non-dragged column that shifted slots
    const animatedEls: HTMLElement[] = [];
    for (const id of selectedIdsRef.current) {
      if (swapComp && id === swapComp.id) continue;
      const prevLeft = prevLefts.get(id);
      const th = headerRefs.current.get(id);
      if (prevLeft === undefined || !th) continue;
      const newLeft = th.getBoundingClientRect().left;
      const dx = prevLeft - newLeft;
      if (Math.abs(dx) < 0.5) continue;

      const colEls = table.querySelectorAll<HTMLElement>(`[data-col-id="${id}"]`);
      colEls.forEach((el) => {
        el.style.transition = 'none';
        el.style.transform = `translate3d(${dx}px, 0, 0)`;
        animatedEls.push(el);
      });
    }

    if (animatedEls.length > 0) {
      // Single synchronous reflow to commit inverted positions, then spring-ease to 0
      void table.offsetWidth;
      animatedEls.forEach((el) => {
        el.style.transition = 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)';
        el.style.transform = 'translate3d(0, 0, 0)';
      });
      window.setTimeout(() => {
        animatedEls.forEach((el) => {
          el.style.transition = '';
          el.style.transform = '';
        });
      }, 240);
    }

    prevLeftsRef.current = null;
    dragSwapCompRef.current = null;
  }, [selectedKey]);

  const effectiveWidth =
    customWidth !== null
      ? Math.max(316, Math.min(Math.floor(winWidth * 0.65), customWidth))
      : measuredAutoWidth;

  const handleResizeStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = effectiveWidth;
    setIsResizing(true);

    const onMove = (ev: PointerEvent) => {
      const next = Math.max(
        316,
        Math.min(Math.floor(window.innerWidth * 0.65), startW + (ev.clientX - startX))
      );
      setCustomWidth(next);
    };
    const onUp = () => {
      setIsResizing(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Custom pointer-based column drag with magnetic stickiness (zero native DnD forbidden cursor!)
  const handleColumnPointerDown = (profileId: string, e: React.PointerEvent<HTMLTableCellElement>) => {
    if (e.button !== 0 || selectedProfiles.length <= 1) return;
    if ((e.target as HTMLElement).closest('button')) return;

    e.preventDefault();
    if (settleTimerRef.current) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    setSettlingDragId(null);

    dragStateRef.current = {
      id: profileId,
      startX: e.clientX,
      anchorX: e.clientX,
      pointerX: e.clientX,
      started: false,
    };

    const onPointerMove = (ev: PointerEvent) => {
      const d = dragStateRef.current;
      const table = tableRef.current;
      if (!d || !table) return;

      d.pointerX = ev.clientX;

      if (!d.started) {
        if (Math.abs(ev.clientX - d.startX) < 4) return;
        d.started = true;
        setActiveDragId(d.id);
        onHoverSpec(null);
        document.body.style.cursor = 'grabbing';
        document.body.style.userSelect = 'none';
      }

      const ids = selectedIdsRef.current;
      const curIdx = ids.indexOf(d.id);
      if (curIdx < 0) return;

      const tableLeft = table.getBoundingClientRect().left;
      const curTh = headerRefs.current.get(d.id);
      const firstTh = headerRefs.current.get(ids[0]);
      const lastTh = headerRefs.current.get(ids[ids.length - 1]);
      if (!curTh || !firstTh || !lastTh) return;

      const curSlotLeft = tableLeft + curTh.offsetLeft;
      const curSlotWidth = curTh.offsetWidth;
      const firstSlotLeft = tableLeft + firstTh.offsetLeft;
      const lastSlotRight = tableLeft + lastTh.offsetLeft + lastTh.offsetWidth;

      // Magnetic hysteresis stickiness: require crossing 60% into an adjacent eligible slot to trigger swap
      let targetIdx = curIdx;
      if (curIdx < ids.length - 1) {
        const rightTh = headerRefs.current.get(ids[curIdx + 1]);
        if (rightTh) {
          const rightSlotLeft = tableLeft + rightTh.offsetLeft;
          const rightDetent = rightSlotLeft + rightTh.offsetWidth * 0.60;
          if (ev.clientX > rightDetent) {
            targetIdx = curIdx + 1;
          }
        }
      }
      if (targetIdx === curIdx && curIdx > 0) {
        const leftTh = headerRefs.current.get(ids[curIdx - 1]);
        if (leftTh) {
          const leftSlotRight = tableLeft + leftTh.offsetLeft + leftTh.offsetWidth;
          const leftDetent = leftSlotRight - leftTh.offsetWidth * 0.60;
          if (ev.clientX < leftDetent) {
            targetIdx = curIdx - 1;
          }
        }
      }

      if (targetIdx !== curIdx) {
        // Snapshot current visual column positions for FLIP glide animation
        const snap = new Map<string, number>();
        for (const id of ids) {
          const el = headerRefs.current.get(id);
          if (el) snap.set(id, el.getBoundingClientRect().left);
        }
        prevLeftsRef.current = snap;
        dragSwapCompRef.current = { id: d.id, prevSlotLeft: curSlotLeft };
        onReorderProfiles(curIdx, targetIdx);
        return;
      }

      // Apply subtle magnetic resistance (0.86 damping + gentle clamping to eligible columns span)
      const rawDx = ev.clientX - d.anchorX;
      const minDx = firstSlotLeft - curSlotLeft - 10;
      const maxDx = lastSlotRight - (curSlotLeft + curSlotWidth) + 10;
      const damped = Math.max(minDx, Math.min(maxDx, rawDx * 0.86));
      setDragOffsetX(damped);
    };

    const onPointerUp = () => {
      const d = dragStateRef.current;
      dragStateRef.current = null;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);

      if (d?.started) {
        setSettlingDragId(d.id);
        setActiveDragId(null);
        // Smoothly glide the dragged column to 0 inside its final resting slot
        requestAnimationFrame(() => {
          setDragOffsetX(0);
        });
        settleTimerRef.current = window.setTimeout(() => {
          setSettlingDragId(null);
        }, 210);
      } else {
        setActiveDragId(null);
        setDragOffsetX(0);
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  };

  const toggleSpec = (colId: SpecColumnId) => {
    setVisibleSpecs((prev) => {
      if (prev.includes(colId)) {
        if (prev.length <= 1) return prev;
        return prev.filter((c) => c !== colId);
      }
      const next = [...prev, colId];
      return SPEC_COLUMNS.map((c) => c.id).filter((id) => next.includes(id));
    });
  };

  const toggleHeatmapRow = (colId: SpecColumnId, isNumeric: boolean) => {
    if (!isNumeric) return;
    setHeatmapRows((prev) => {
      const next = new Set(prev);
      if (next.has(colId)) next.delete(colId);
      else next.add(colId);
      return next;
    });
  };

  const toggleInfoGroup = (groupId: SpecColumnGroup) => {
    setOpenInfoGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  };

  const activeColGroups = useMemo(() => {
    const activeSet = new Set(visibleSpecs);
    return SPEC_COLUMN_GROUPS.map((g) => ({
      ...g,
      cols: SPEC_COLUMNS.filter((c) => c.group === g.id && activeSet.has(c.id)),
    })).filter((g) => g.cols.length > 0);
  }, [visibleSpecs]);

  const entries = useMemo(
    () =>
      selectedProfiles.map((p) => ({
        profile: p,
        metrics: getProfileRowMetrics(p, focusRow, tiltDeg),
      })),
    [selectedProfiles, focusRow, tiltDeg]
  );

  const refEntry = entries[0];
  const totalColSpan = entries.length + 1 + (canAddMore ? 1 : 0);

  return (
    <aside
      style={{ width: `${effectiveWidth}px` }}
      className={`relative max-w-[92vw] h-full bg-ix-bg border-r border-ix-line flex flex-col overflow-x-hidden overflow-y-auto studio-scroll select-none ${
        isResizing ? '' : 'transition-[width] duration-200 ease-out'
      }`}
    >
      <div className="studio-compact shrink-0 px-4 py-3 border-b border-ix-line">
        <div className="flex items-baseline justify-between gap-2">
          <span className="ix-label">Presets</span>
          {customWidth !== null && (
            <button type="button" onClick={() => setCustomWidth(null)} className="ix-link text-sm">
              Fit width to columns
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {COMPARISON_PRESETS.map((preset) => {
            const active = selectedKey === preset.profileIds.join(',');
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => onApplyPreset(preset.profileIds)}
                title={preset.description}
                className={`py-0.5 border-b-2 whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-ix-accent text-ix-ink'
                    : 'border-transparent text-ix-ink-muted hover:text-ix-ink'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Dedicated Visual Keyboard Layout Row Selector */}
      <KeyboardRowSelector
        focusRow={focusRow}
        showSpacebar={showSpacebar}
        onFocusRowChange={onFocusRowChange}
      />

      {/* Transposed Spec Table (Profiles as Real-Time Draggable Columns, Grouped Specs as Rows) */}
      <div className="relative flex-1 min-h-[280px] flex flex-col" ref={pickerRef}>
        {rowPickerOpen && (
          <div className="absolute top-[58px] left-3 right-3 z-40 p-4 ix-float max-h-[calc(100%-58px)] overflow-y-auto studio-scroll space-y-3">
            <div className="flex items-center justify-between pb-1.5 border-b border-ix-line">
              <span className="text-base font-semibold text-ix-ink">
                Measurements to show
              </span>
              <button
                type="button"
                onClick={() => setVisibleSpecs(DEFAULT_TRANSPOSED_SPECS)}
                className="text-sm text-ix-accent-text hover:underline cursor-pointer"
              >
                Restore defaults
              </button>
            </div>

            <div className="space-y-3">
              {SPEC_COLUMN_GROUPS.map((group) => {
                const groupCols = SPEC_COLUMNS.filter((c) => c.group === group.id);
                return (
                  <div key={group.id} className="space-y-1.5">
                    <div className="text-sm font-semibold text-ix-ink-muted">
                      {group.label}
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {groupCols.map((col) => {
                        const checked = visibleSpecs.includes(col.id);
                        return (
                          <label
                            key={col.id}
                            title={col.description}
                            className="flex items-center gap-2 py-1 cursor-pointer"
                          >
                            <input type="checkbox" checked={checked} onChange={() => toggleSpec(col.id)} />
                            <span className="truncate">{col.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex-1 overflow-auto studio-scroll">
          <table ref={tableRef} className="w-full border-collapse text-left">
            <thead className="sticky top-0 z-20 bg-ix-bg">
              <tr className="border-b border-ix-line">
                {/* Top-Left Corner Header: Rows Picker + Modify Profiles */}
                <th
                  ref={labelHeaderRef}
                  className="sticky left-0 z-30 bg-ix-bg py-2 pl-2.5 pr-2 align-middle border-r border-ix-line min-w-[148px]"
                >
                  <div className="studio-compact inline-flex items-center gap-2 font-normal">
                    <button
                      type="button"
                      aria-expanded={rowPickerOpen}
                      onClick={() => setRowPickerOpen((v) => !v)}
                      title="Choose which measurements to show"
                      className="ix-btn"
                    >
                      Rows
                    </button>
                    <button
                      type="button"
                      onClick={onOpenModifyModal}
                      title="Add or remove profiles"
                      className="ix-btn"
                    >
                      Profiles
                    </button>
                  </div>
                </th>

                {/* Profile Column Headers with Smooth Pointer Drag + Magnetic Reorder + Hover X */}
                {entries.map(({ profile: p }, idx) => {
                  const isPrimary = idx === 0;
                  const isDragged = activeDragId === p.id;
                  const isSettling = settlingDragId === p.id;

                  const colTransformStyle: React.CSSProperties | undefined = isDragged
                    ? {
                        transform: `translate3d(${dragOffsetX}px, 0, 0)`,
                        transition: 'none',
                        zIndex: 25,
                      }
                    : isSettling
                    ? {
                        transform: `translate3d(${dragOffsetX}px, 0, 0)`,
                        transition: 'transform 190ms cubic-bezier(0.22, 1, 0.36, 1)',
                        zIndex: 25,
                      }
                    : undefined;

                  return (
                    <th
                      key={p.id}
                      data-col-id={p.id}
                      ref={(el) => {
                        if (el) headerRefs.current.set(p.id, el);
                        else headerRefs.current.delete(p.id);
                      }}
                      style={colTransformStyle}
                      onPointerDown={(e) => handleColumnPointerDown(p.id, e)}
                      title={`${p.name}: drag to reorder. The first column is the reference.`}
                      className={`group/col relative py-2 px-2 text-right align-bottom min-w-[68px] touch-none ${
                        selectedProfiles.length > 1
                          ? isDragged
                            ? 'cursor-grabbing'
                            : 'cursor-grab'
                          : ''
                      } ${
                        isDragged
                          ? 'bg-ix-surface-2 ring-1 ring-ix-accent rounded'
                          : isPrimary
                          ? 'bg-ix-surface-2'
                          : 'hover:bg-ix-surface-2'
                      }`}
                    >
                      {canRemove && !activeDragId && (
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            onHoverSpec(null);
                            onRemoveProfile(p.id);
                          }}
                          aria-label={`Remove ${p.name}`}
                          title={`Remove ${p.name}`}
                          className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-ix-bg border border-ix-line text-ix-ink-muted hover:text-ix-ink flex items-center justify-center opacity-0 group-hover/col:opacity-100 focus:opacity-100 transition-opacity cursor-pointer z-10"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      )}

                      <div className="flex flex-col items-end gap-0.5">
                        <div className="inline-flex items-center gap-1">
                          <span
                            className="w-2 h-2 rounded-[2px] shrink-0"
                            style={{ backgroundColor: p.hex }}
                          />
                          <span className="text-base font-semibold text-ix-ink whitespace-nowrap">
                            {p.name}
                            {(p.approximate || (focusRow === 5 && p.spacebarArch == null)) && <ApproxBadge />}
                          </span>
                        </div>
                        <span
                          className={`text-sm font-semibold leading-none ${
                            isPrimary ? 'text-ix-accent-text' : 'text-ix-ink-muted'
                          }`}
                        >
                          {isPrimary ? 'reference' : 'difference'}
                        </span>
                      </div>
                    </th>
                  );
                })}

                {/* Trailing Hover-to-Add (+) Column when fewer than 5 profiles are selected */}
                {canAddMore && (
                  <th
                    onMouseEnter={() => {
                      if (!activeDragId) {
                        setAddColHovered(true);
                        onHoverSpec(null);
                      }
                    }}
                    onMouseLeave={() => setAddColHovered(false)}
                    className="w-9 min-w-[34px] py-1.5 px-1 align-middle text-center"
                  >
                    <button
                      type="button"
                      onClick={onOpenModifyModal}
                      aria-label="Add another keycap profile"
                      title="Add keycap profile"
                      className={`w-6 h-6 rounded border border-dashed flex items-center justify-center mx-auto transition-all cursor-pointer ${
                        addColHovered && !activeDragId
                          ? 'opacity-100 border-ix-accent bg-ix-surface-2 text-ix-accent-text'
                          : 'opacity-0 focus:opacity-100 border-ix-line text-ix-ink-muted'
                      }`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </th>
                )}
              </tr>
            </thead>

            <tbody onMouseLeave={() => onHoverSpec(null)}>
              {activeColGroups.map((group, gIdx) => {
                const isInfoOpen = openInfoGroups.has(group.id);
                return (
                  <Fragment key={group.id}>
                    {/* Group Divider Header Row with More Info button */}
                    <tr
                      className={`bg-ix-bg ${
                        gIdx > 0 ? 'border-t border-ix-line' : ''
                      } border-b border-ix-line`}
                      onMouseEnter={handleDividerPointer}
                      onMouseMove={handleDividerPointer}
                    >
                      <td colSpan={totalColSpan} className="py-1.5 px-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-ix-ink-muted">
                            {group.label}
                          </span>

                          <button
                            type="button"
                            onClick={() => toggleInfoGroup(group.id)}
                            className={`px-1.5 py-0.5 rounded text-sm font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                              isInfoOpen
                                ? 'bg-ix-surface-2 text-ix-accent-text'
                                : 'text-ix-ink-muted hover:text-ix-ink hover:bg-ix-surface-2'
                            }`}
                          >
                            <span>{isInfoOpen ? 'Hide diagram' : 'Show diagram'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>

                    {/* Expandable Reference Diagram / Guide Card */}
                    {isInfoOpen && (
                      <tr onMouseEnter={handleDividerPointer} onMouseMove={handleDividerPointer}>
                        <td colSpan={totalColSpan} className="p-0">
                          <SpecDiagramCard group={group.id} focusRow={focusRow} tiltDeg={tiltDeg} />
                        </td>
                      </tr>
                    )}

                    {/* Spec Rows inside Group */}
                    {group.cols.map((col) => {
                      const numericValues = entries.map((e) => getSpecNumericValue(col.id, e.metrics));
                      const isNumeric = numericValues.every((v): v is number => v !== null);
                      const isHeatmapOn = isNumeric && heatmapRows.has(col.id);

                      let minVal = 0;
                      let maxVal = 0;
                      if (isHeatmapOn) {
                        const nums = numericValues as number[];
                        minVal = Math.min(...nums);
                        maxVal = Math.max(...nums);
                      }

                      const isRowHovered = !activeDragId && hoveredSpec?.specId === col.id;

                      return (
                        <tr
                          key={col.id}
                          onClick={() => toggleHeatmapRow(col.id, isNumeric)}
                          title={
                            isNumeric
                              ? `${col.description}. Click the row to ${isHeatmapOn ? 'hide' : 'show'} heatmap; hover to show on cap`
                              : `${col.description}. Hover to highlight cap`
                          }
                          className={`border-b border-ix-line transition-colors ${
                            isNumeric ? 'cursor-pointer' : ''
                          } ${isRowHovered ? 'bg-ix-surface-2' : 'hover:bg-ix-surface-2'}`}
                        >
                          <td
                            onMouseEnter={() => !activeDragId && onHoverSpec({ specId: col.id, profileId: null })}
                            className={`sticky left-0 z-10 py-1.5 pl-2.5 pr-2 border-r border-ix-line whitespace-nowrap transition-colors ${
                              isRowHovered ? 'bg-ix-bg' : 'bg-ix-bg'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="inline-flex items-center gap-1.5 min-w-0">
                                <span
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 transition-opacity ${
                                    isHeatmapOn
                                      ? 'bg-ix-accent opacity-100'
                                      : isRowHovered
                                      ? 'bg-ix-accent opacity-90'
                                      : 'opacity-0'
                                  }`}
                                />
                                <span
                                  className={`text-base truncate ${
                                    isHeatmapOn || isRowHovered ? 'text-ix-ink font-semibold' : 'text-ix-ink'
                                  }`}
                                >
                                  {col.label}
                                </span>
                              </span>
                              {col.unit !== 'tier' && col.unit !== 'rows' && (
                                <span className="text-sm font-mono text-ix-ink-muted">
                                  {col.unit}
                                </span>
                              )}
                            </div>
                          </td>

                          {entries.map(({ profile: p, metrics }, idx) => {
                            const isPrimary = idx === 0;
                            const isDragged = activeDragId === p.id;
                            const isSettling = settlingDragId === p.id;
                            const isCellHovered =
                              isRowHovered &&
                              (hoveredSpec?.profileId === p.id ||
                                (hoveredSpec?.profileId === null && isPrimary));

                            const absText = formatSpecValue(col.id, metrics, p);
                            const deltaRes =
                              !isPrimary && refEntry
                                ? formatSpecDelta(col.id, metrics, refEntry.metrics, p)
                                : { text: absText, isZero: false };
                            const displayText = isPrimary ? absText : deltaRes.text;

                            const cellStyle: React.CSSProperties = {};
                            if (isHeatmapOn) {
                              const raw = numericValues[idx] as number;
                              const span = maxVal - minVal;
                              const norm = span < 1e-4 ? 0.35 : (raw - minVal) / span;
                              cellStyle.backgroundColor = getHeatmapColor(norm);
                            }
                            if (isDragged) {
                              cellStyle.transform = `translate3d(${dragOffsetX}px, 0, 0)`;
                              cellStyle.transition = 'none';
                              cellStyle.position = 'relative';
                              cellStyle.zIndex = 15;
                            } else if (isSettling) {
                              cellStyle.transform = `translate3d(${dragOffsetX}px, 0, 0)`;
                              cellStyle.transition = 'transform 190ms cubic-bezier(0.22, 1, 0.36, 1)';
                              cellStyle.position = 'relative';
                              cellStyle.zIndex = 15;
                            }

                            const cellTooltip =
                              !isPrimary && isNumeric && refEntry
                                ? `${p.name}: ${absText}${col.unit === 'mm' ? ' mm' : ''} (${deltaRes.text} vs ${refEntry.profile.name})`
                                : undefined;

                            return (
                              <td
                                key={p.id}
                                data-col-id={p.id}
                                style={cellStyle}
                                title={[cellTooltip ?? col.description, specSource(p, focusRow, col.id)].filter(Boolean).join('\n')}
                                onMouseEnter={() =>
                                  !activeDragId && onHoverSpec({ specId: col.id, profileId: p.id })
                                }
                                className={`py-1.5 px-2 text-right font-mono tabular-nums text-sm whitespace-nowrap transition-colors duration-150 ${
                                  isHeatmapOn
                                    ? 'text-ix-ink'
                                    : isDragged
                                    ? 'bg-ix-surface-2 text-ix-ink'
                                    : isPrimary
                                    ? 'bg-ix-surface-2 text-ix-ink'
                                    : deltaRes.isZero
                                    ? 'text-ix-ink-muted'
                                    : 'text-ix-ink'
                                } ${isCellHovered ? 'outline outline-1 -outline-offset-1 outline-ix-accent' : ''}`}
                              >
                                {displayText}
                              </td>
                            );
                          })}

                          {/* Trailing hover zone next to rightmost column reveals + button in header */}
                          {canAddMore && (
                            <td
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenModifyModal();
                              }}
                              onMouseEnter={() => {
                                if (!activeDragId) {
                                  setAddColHovered(true);
                                  onHoverSpec(null);
                                }
                              }}
                              onMouseLeave={() => setAddColHovered(false)}
                              title="Click to add keycap profile"
                              className={`w-9 cursor-pointer transition-colors ${
                                addColHovered && !activeDragId ? 'bg-ix-surface-2' : ''
                              }`}
                            />
                          )}
                        </tr>
                      );
                    })}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Collapsible Profile Notes & Market Footer */}
      <div className="shrink-0 border-t border-ix-line bg-ix-bg">
        <button
          type="button"
          onClick={() => setNotesOpen((v) => !v)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between text-base text-ix-ink-muted hover:text-ix-ink transition-colors cursor-pointer"
        >
          <span className="font-semibold">Notes and sources</span>
          <span className="inline-flex items-center gap-1.5 text-sm font-mono tabular-nums text-ix-ink-muted">
            {notesOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </span>
        </button>

        {notesOpen && (
          <div className="max-h-[240px] overflow-y-auto studio-scroll px-3.5 pb-3 pt-1 space-y-2.5 border-t border-ix-line">
            {selectedProfiles.map((p) => (
              <div
                key={p.id}
                className="space-y-0.5 pb-2.5 border-b border-ix-line last:border-b-0 last:pb-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-2 h-2 rounded-[2px] shrink-0"
                      style={{ backgroundColor: p.hex }}
                    />
                    <span className="text-base font-semibold text-ix-ink truncate">
                      {p.name}
                      {(p.approximate || (focusRow === 5 && p.spacebarArch == null)) && <ApproxBadge />}
                    </span>
                  </div>
                  <span className="text-sm text-ix-ink-muted whitespace-nowrap">
                    {p.availability} · {p.maker}
                  </span>
                </div>
                <p className="text-sm text-ix-ink-muted leading-relaxed">
                  {p.note}
                  {p.approximate && <span className="text-ix-ink-muted"> Some dimensions are approximate.</span>}
                </p>
                <details className="text-sm leading-relaxed text-ix-ink-muted">
                  <summary className="cursor-pointer text-ix-accent-text">Dimension sources · {ROW_LABELS[focusRow]}</summary>
                  {Object.entries(dimensionSources(p, focusRow)).map(([label, source]) => (
                    <div key={label}><strong>{label}</strong> · {source}</div>
                  ))}
                </details>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Right-Edge Drag-to-Resize Handle (Double-click to return to auto-fit) */}
      <div
        onPointerDown={handleResizeStart}
        onDoubleClick={() => setCustomWidth(null)}
        title="Drag to resize sidebar · Double-click to auto-fit"
        className="hidden lg:block absolute top-0 right-0 bottom-0 w-[6px] cursor-col-resize group/resize z-40"
      >
        <div
          className={`absolute top-0 right-0 bottom-0 w-[2px] transition-colors ${
            isResizing
              ? 'bg-ix-accent'
              : 'bg-transparent group-hover/resize:bg-ix-surface-2'
          }`}
        />
      </div>
    </aside>
  );
}
