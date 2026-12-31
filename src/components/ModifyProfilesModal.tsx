import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import {
  getProfilePeak,
  getSpacebarArch,
  PROFILES,
  ShapeFilter,
} from '../data/profiles';
import { ApproxBadge } from './ApproxBadge';

interface ModifyProfilesModalProps {
  open: boolean;
  onClose: () => void;
  focusRow: number;
  selectedIds: string[];
  shapeFilter: ShapeFilter;
  onShapeFilterChange: (filter: ShapeFilter) => void;
  onToggleProfile: (id: string) => void;
}

const SHAPE_FILTERS: { id: ShapeFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'spherical', label: 'Spherical' },
  { id: 'cylindrical', label: 'Cylindrical' },
  { id: 'uniform', label: 'Uniform' },
];

export function ModifyProfilesModal({
  open,
  onClose,
  focusRow,
  selectedIds,
  shapeFilter,
  onShapeFilterChange,
  onToggleProfile,
}: ModifyProfilesModalProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const filteredProfiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PROFILES.filter((p) => {
      if (shapeFilter === 'spherical' && p.dishType !== 'spherical') return false;
      if (shapeFilter === 'cylindrical' && p.dishType !== 'cylindrical') return false;
      if (shapeFilter === 'uniform' && !p.isUniform) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.maker.toLowerCase().includes(q) ||
        p.dishType.toLowerCase().includes(q) ||
        p.availability.toLowerCase().includes(q) ||
        p.note.toLowerCase().includes(q)
      );
    });
  }, [query, shapeFilter]);

  if (!open) return null;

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
        className="ix-float ix-dialog max-h-[88vh] flex flex-col"
        style={{ width: 'min(680px, 100%)', padding: 0 }}
      >
        <div className="p-6 pb-4 border-b border-ix-line-strong">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h2 id="modify-profiles-title" style={{ marginBottom: 0 }}>
                Choose profiles
              </h2>
              <p className="text-ix-ink-muted">
                {selectedIds.length} of 5 selected. A sixth replaces the first.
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

          <div className="studio-compact flex flex-col sm:flex-row gap-3">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Name, maker or feel"
              aria-label="Search profiles"
              autoFocus
              className="ix-input flex-1 min-w-0"
            />
            <div className="ix-toggle self-start" role="group" aria-label="Dish shape">
              {SHAPE_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={shapeFilter === f.id}
                  onClick={() => onShapeFilterChange(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto studio-scroll">
          {filteredProfiles.length === 0 ? (
            <div className="p-6">
              <p className="mb-3">No profile matches "{query}".</p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  onShapeFilterChange('all');
                }}
                className="ix-btn"
              >
                Clear search and filter
              </button>
            </div>
          ) : (
            filteredProfiles.map((p) => (
              <label
                key={p.id}
                className="flex items-start gap-3 px-6 py-3 border-b border-ix-line cursor-pointer hover:bg-ix-surface-2"
              >
                <input
                  type="checkbox"
                  className="mt-[3px]"
                  checked={selectedIds.includes(p.id)}
                  onChange={() => onToggleProfile(p.id)}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="w-2.5 h-2.5 rounded-[2px] shrink-0" style={{ backgroundColor: p.hex }} />
                    <span className="font-semibold whitespace-nowrap">
                      {p.name}
                      {(p.approximate || (focusRow === 5 && p.spacebarArch == null)) && <ApproxBadge />}
                    </span>
                    <span className="text-sm text-ix-ink-muted truncate">
                      {p.maker}, {p.dishType}, {p.availability.toLowerCase()}
                    </span>
                  </span>
                  <span className="block text-sm text-ix-ink-muted">{p.note}</span>
                </span>
                <span className="text-right ix-num shrink-0">
                  <span className="block">{getProfilePeak(p, focusRow).height.toFixed(1)} mm</span>
                  <span className="block text-sm text-ix-ink-muted">
                    {focusRow === 5 ? `${getSpacebarArch(p).toFixed(2)} arch` : `${p.dishDepth.toFixed(2)} dish`}
                  </span>
                </span>
              </label>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
