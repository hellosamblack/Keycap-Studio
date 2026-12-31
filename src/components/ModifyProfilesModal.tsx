import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import {
  DishType,
  formatSpecValue,
  PROFILES,
  ROW_NAMES,
  SPEC_COLUMN_GROUPS,
  SPEC_COLUMNS,
  SpecColumnId,
} from '../data/profiles';
import {
  buildProfileRows,
  countActiveFilters,
  EMPTY_FILTERS,
  filterProfileRows,
  getDisplayedNumber,
  nextSort,
  parseBound,
  ProfileFilters,
  ProfileSort,
  SortKey,
  sortProfileRows,
} from '../data/profileTable';
import { specSource } from '../data/provenance';
import { ApproxBadge } from './ApproxBadge';

interface ModifyProfilesModalProps {
  open: boolean;
  onClose: () => void;
  focusRow: number;
  tiltDeg: number;
  selectedIds: string[];
  onToggleProfile: (id: string) => void;
}

const DISH_FILTERS: { id: DishType | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'spherical', label: 'Spherical' },
  { id: 'cylindrical', label: 'Cylindrical' },
  { id: 'flat', label: 'Flat' },
];

const GROUPS = SPEC_COLUMN_GROUPS.map((g) => ({
  ...g,
  cols: SPEC_COLUMNS.filter((c) => c.group === g.id),
}));
/** Columns in group order; the first of each group carries the divider */
const COLUMNS = GROUPS.flatMap((g) =>
  g.cols.map((col, i) => ({
    ...col,
    isNumeric: g.id !== 'catalog',
    divider: i === 0 ? 'border-l border-l-ix-line-strong' : '',
  }))
);

export function ModifyProfilesModal({
  open,
  onClose,
  focusRow,
  tiltDeg,
  selectedIds,
  onToggleProfile,
}: ModifyProfilesModalProps) {
  const [filters, setFilters] = useState<ProfileFilters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<ProfileSort | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const allRows = useMemo(() => buildProfileRows(PROFILES, focusRow, tiltDeg), [focusRow, tiltDeg]);
  const rows = useMemo(
    () => sortProfileRows(filterProfileRows(allRows, filters), sort),
    [allRows, filters, sort]
  );
  /** Lowest and highest value of each numeric column, shown as the filter placeholders */
  const extents = useMemo(() => {
    const result: Partial<Record<SpecColumnId, { min: number; max: number }>> = {};
    for (const col of COLUMNS) {
      if (!col.isNumeric) continue;
      const values = allRows.map((r) => getDisplayedNumber(col.id, r.metrics));
      result[col.id] = { min: Math.min(...values), max: Math.max(...values) };
    }
    return result;
  }, [allRows]);

  if (!open) return null;

  const patchFilters = (patch: Partial<ProfileFilters>) => setFilters((prev) => ({ ...prev, ...patch }));
  const setBound = (id: SpecColumnId, side: 'min' | 'max', text: string) =>
    setFilters((prev) => ({
      ...prev,
      ranges: { ...prev.ranges, [id]: { min: '', max: '', ...prev.ranges[id], [side]: text } },
    }));

  const ariaSort = (key: SortKey) =>
    sort?.key !== key ? 'none' : sort.dir === 'asc' ? 'ascending' : 'descending';

  const renderSortButton = (key: SortKey, label: string) => {
    const active = sort?.key === key;
    const Arrow = sort?.dir === 'desc' ? ArrowDown : ArrowUp;
    return (
      <button
        type="button"
        onClick={() => setSort((prev) => nextSort(prev, key))}
        className={`inline-flex align-middle items-center gap-1 h-5 cursor-pointer hover:text-ix-ink ${
          active ? 'text-ix-accent-text' : ''
        }`}
      >
        {active && <Arrow className="w-3.5 h-3.5" strokeWidth={1.75} />}
        {label}
      </button>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ix-bg/70"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modify-profiles-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ix-float ix-dialog h-[92vh] flex flex-col overflow-hidden"
        style={{ width: 'min(1600px, 100%)', maxWidth: 'none', padding: 0 }}
      >
        <div className="px-4 sm:px-6 pt-5 pb-4 border-b border-ix-line-strong">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h2 id="modify-profiles-title" style={{ marginBottom: 0 }}>
                Choose profiles
              </h2>
              <p className="text-ix-ink-muted">
                {selectedIds.length} of 5 selected. A sixth replaces the first. Values are for the{' '}
                {ROW_NAMES[focusRow]}.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close profile picker"
              className="ix-btn ix-btn--icon shrink-0"
            >
              <X />
            </button>
          </div>

          <div className="studio-compact flex flex-wrap items-center gap-3">
            <input
              type="search"
              value={filters.query}
              onChange={(e) => patchFilters({ query: e.target.value })}
              placeholder="Name, maker or feel"
              aria-label="Search profiles"
              autoFocus
              className="ix-input w-full sm:w-[320px]"
            />
            <div className="ix-toggle" role="group" aria-label="Dish shape">
              {DISH_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filters.dish === f.id}
                  onClick={() => patchFilters({ dish: f.id })}
                >
                  {f.label}
                </button>
              ))}
            </div>
            {countActiveFilters(filters) > 0 && (
              <>
                <span className="text-sm text-ix-ink-muted" role="status">
                  {rows.length} of {PROFILES.length} match
                </span>
                <button type="button" onClick={() => setFilters(EMPTY_FILTERS)} className="ix-btn">
                  Clear filters
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-auto studio-scroll">
          {/* Separate borders: collapsed ones scroll away from sticky cells */}
          <table className="ix-table studio-picker-table border-separate border-spacing-0">
            <thead className="sticky top-0 z-20">
              <tr>
                <td className="studio-sticky-col" />
                {GROUPS.map((g) => (
                  <th key={g.id} scope="colgroup" colSpan={g.cols.length} className="border-l border-l-ix-line-strong">
                    {g.label}
                    {g.id === 'heights' || g.id === 'shape' ? ', mm' : ''}
                  </th>
                ))}
              </tr>
              <tr>
                <th scope="col" aria-sort={ariaSort('name')} className="studio-sticky-col">
                  {renderSortButton('name', 'Profile')}
                </th>
                {COLUMNS.map((col) => (
                  <th
                    key={col.id}
                    scope="col"
                    aria-sort={ariaSort(col.id)}
                    title={`${col.label}: ${col.description}`}
                    className={`${col.isNumeric ? 'ix-num' : ''} ${col.divider}`}
                  >
                    {renderSortButton(col.id, col.shortLabel)}
                  </th>
                ))}
              </tr>
              <tr>
                <td className="studio-sticky-col text-sm text-ix-ink-muted">
                  <span className="flex flex-col items-end gap-1 leading-7">
                    <span>At least</span>
                    <span>At most</span>
                  </span>
                </td>
                {COLUMNS.map((col) => (
                  <td key={col.id} className={col.divider}>
                    {col.id === 'availability' ? (
                      <select
                        aria-label="Filter by market tier"
                        value={filters.availability}
                        onChange={(e) =>
                          patchFilters({ availability: e.target.value as ProfileFilters['availability'] })
                        }
                        className="ix-select"
                      >
                        <option value="all">Any</option>
                        <option value="Common">Common</option>
                        <option value="Direct">Direct</option>
                        <option value="Specialty">Specialty</option>
                      </select>
                    ) : col.id === 'sculpt' ? (
                      <select
                        aria-label="Filter by row sculpt"
                        value={filters.sculpt}
                        onChange={(e) => patchFilters({ sculpt: e.target.value as ProfileFilters['sculpt'] })}
                        className="ix-select"
                      >
                        <option value="all">Any</option>
                        <option value="sculpted">Sculpted</option>
                        <option value="uniform">Uniform</option>
                      </select>
                    ) : (
                      <span className="flex flex-col items-end gap-1">
                        {(['min', 'max'] as const).map((side) => {
                          const text = filters.ranges[col.id]?.[side] ?? '';
                          return (
                            <input
                              key={side}
                              type="text"
                              value={text}
                              onChange={(e) => setBound(col.id, side, e.target.value)}
                              placeholder={String(extents[col.id]?.[side] ?? '')}
                              aria-label={`${col.label}, ${side === 'min' ? 'at least' : 'at most'}`}
                              aria-invalid={Number.isNaN(parseBound(text))}
                              className="ix-input ix-num text-right"
                            />
                          );
                        })}
                      </span>
                    )}
                  </td>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ profile: p, metrics }) => {
                const isSelected = selectedIds.includes(p.id);
                return (
                  <tr
                    key={p.id}
                    onClick={() => onToggleProfile(p.id)}
                    aria-selected={isSelected}
                    className="hover:bg-ix-surface-2"
                  >
                    <td className="studio-sticky-col" title={p.note}>
                      <span className="flex items-center gap-2.5 w-[150px] sm:w-[210px]">
                        <input
                          type="checkbox"
                          aria-label={`Compare ${p.name}`}
                          checked={isSelected}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => onToggleProfile(p.id)}
                        />
                        <span className="w-2.5 h-2.5 rounded-[2px] shrink-0" style={{ backgroundColor: p.hex }} />
                        <span className="min-w-0 leading-tight">
                          <span className="block font-semibold">
                            {p.name}
                            {(p.approximate || (focusRow === 5 && p.spacebarArch == null)) && <ApproxBadge />}
                          </span>
                          <span className="block text-sm text-ix-ink-muted truncate">{p.maker}</span>
                        </span>
                      </span>
                    </td>
                    {COLUMNS.map((col) => (
                      <td
                        key={col.id}
                        title={specSource(p, focusRow, col.id) || undefined}
                        className={`whitespace-nowrap ${col.isNumeric ? 'ix-num' : ''} ${col.divider}`}
                      >
                        {formatSpecValue(col.id, metrics, p)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {rows.length === 0 && (
            <p className="sticky left-0 p-6 text-ix-ink-muted">No profile matches these filters.</p>
          )}
        </div>
      </div>
    </div>
  );
}
