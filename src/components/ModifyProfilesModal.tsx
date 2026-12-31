import { useEffect, useMemo, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import {
  COMPARISON_PRESETS,
  getProfilePeak,
  getSpacebarArch,
  KeycapProfile,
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
  onApplyPreset: (ids: string[]) => void;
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
  onApplyPreset,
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

  const selectedProfiles = useMemo(
    () =>
      selectedIds
        .map((id) => PROFILES.find((p) => p.id === id))
        .filter((p): p is KeycapProfile => Boolean(p)),
    [selectedIds]
  );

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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[3px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modify-profiles-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[560px] max-h-[84vh] rounded-2xl bg-[#121620] border border-white/[0.12] shadow-[0_24px_64px_rgba(0,0,0,0.68)] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div>
            <h2 id="modify-profiles-title" className="text-[14.5px] font-semibold text-[#f1f4fa]">
              Modify Displayed Profiles
            </h2>
            <p className="text-[11.5px] text-[#848fa6]">
              Select up to 5 profiles to compare. Drag rows in the sidebar to reorder or change the top reference.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile picker"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#8e98ad] hover:text-white hover:bg-white/[0.06] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Active Chips + Search + Filters + Presets */}
        <div className="px-5 py-3.5 border-b border-white/[0.08] bg-[#0e1118]/75 space-y-3">
          {/* Active Lineup */}
          <div className="flex items-center flex-wrap gap-1.5">
            <span className="text-[11px] font-medium text-[#808ba3] mr-1">
              Active ({selectedProfiles.length}/5):
            </span>
            {selectedProfiles.map((p, idx) => (
              <span
                key={p.id}
                className={`inline-flex items-center gap-1.5 pl-2 pr-1 py-0.5 rounded-md text-[11.5px] font-medium border ${
                  idx === 0
                    ? 'bg-[#5da9ff]/12 border-[#5da9ff]/40 text-white'
                    : 'bg-[#171b26] border-white/[0.09] text-[#d5dceb]'
                }`}
              >
                <span className="w-2 h-2 rounded-[2px]" style={{ backgroundColor: p.hex }} />
                <span>{p.name}</span>
                {idx === 0 && <span className="text-[10px] text-[#7ebbff]">Ref</span>}
                {selectedProfiles.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onToggleProfile(p.id)}
                    aria-label={`Remove ${p.name}`}
                    className="p-0.5 text-[#7a8499] hover:text-white cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </span>
            ))}
          </div>

          {/* Search + Shape Filters */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[#707a90] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${PROFILES.length} profiles by name, maker, or feel…`}
                autoFocus
                className="w-full h-8 pl-8 pr-7 rounded-lg bg-[#0b0d12] border border-white/[0.09] text-[12px] text-[#edf0f7] placeholder:text-[#667085] focus:outline-none focus:border-[#5da9ff]/60 transition-colors"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#768198] hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-4 gap-0.5 p-0.5 bg-[#0b0d12] rounded-lg border border-white/[0.07] shrink-0">
              {SHAPE_FILTERS.map((f) => {
                const active = shapeFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onShapeFilterChange(f.id)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      active ? 'bg-[#1c2230] text-white' : 'text-[#8791a6] hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Comparison Presets */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] text-[#7a849c] mr-0.5">Presets:</span>
            {COMPARISON_PRESETS.map((preset) => {
              const isMatch =
                preset.profileIds.length === selectedIds.length &&
                preset.profileIds.every((id, i) => selectedIds[i] === id);
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyPreset(preset.profileIds)}
                  title={preset.description}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    isMatch
                      ? 'bg-[#5da9ff]/15 text-[#8cc4ff] border border-[#5da9ff]/35'
                      : 'bg-white/[0.04] text-[#9aa4b8] hover:text-white hover:bg-white/[0.08] border border-transparent'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Profile Catalog */}
        <div className="flex-1 overflow-y-auto studio-scroll p-3 space-y-1">
          {filteredProfiles.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-[12.5px] text-[#9aa4b8] mb-2">No profiles match "{query}"</p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  onShapeFilterChange('all');
                }}
                className="text-[12px] text-[#5da9ff] hover:underline cursor-pointer"
              >
                Reset search &amp; filter
              </button>
            </div>
          ) : (
            filteredProfiles.map((p) => {
              const selIdx = selectedIds.indexOf(p.id);
              const isSelected = selIdx !== -1;
              const peakH = getProfilePeak(p, focusRow).height;

              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onToggleProfile(p.id)}
                  className={`w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#5da9ff]/10 border-[#5da9ff]/35'
                      : 'bg-transparent border-transparent hover:bg-white/[0.04]'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-[5px] border flex items-center justify-center shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-[#5da9ff] border-[#5da9ff] text-[#090c12]'
                        : 'border-white/[0.22]'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>

                  <span
                    className="w-3 h-3 rounded-[3.5px] shrink-0"
                    style={{ backgroundColor: p.hex }}
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[12.5px] font-semibold text-[#f1f4fa]">
                        {p.name}
                        {(p.approximate || (focusRow === 5 && p.spacebarArch == null)) && <ApproxBadge />}
                      </span>
                      <span className="text-[11px] text-[#808ba3] truncate">
                        {p.maker} · {p.dishType === 'cylindrical' ? 'Cylindrical' : p.dishType === 'flat' ? 'Flat' : 'Spherical'} · {p.availability}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#8d97ad] truncate mt-0.5">{p.note}</p>
                  </div>

                  <div className="text-right font-mono tabular-nums shrink-0 leading-tight">
                    <div className="text-[11.5px] font-medium text-[#e4e9f4]">{peakH.toFixed(1)} mm</div>
                    <div className="text-[10px] text-[#7c869c]">{focusRow === 5 ? getSpacebarArch(p).toFixed(2) + ' arch' : p.dishDepth.toFixed(2) + ' dish'}</div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-white/[0.08] bg-[#0e1118]/90 flex items-center justify-between">
          <span className="text-[11px] text-[#7d879f]">
            {filteredProfiles.length} of {PROFILES.length} profiles shown
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#5da9ff] text-[#090c12] text-[12px] font-semibold hover:bg-[#77b8ff] transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
