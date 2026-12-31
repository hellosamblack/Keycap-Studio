import {
  AvailabilityTier,
  DishType,
  formatSpecValue,
  getProfileRowMetrics,
  getSpecNumericValue,
  KeycapProfile,
  ProfileRowMetrics,
  SpecColumnId,
} from './profiles';

export interface ProfileTableRow {
  profile: KeycapProfile;
  metrics: ProfileRowMetrics;
}

export type SortKey = 'name' | SpecColumnId;

export interface ProfileSort {
  key: SortKey;
  dir: 'asc' | 'desc';
}

/** Raw text of the min and max inputs, so partly typed numbers such as "-" survive */
export interface RangeFilter {
  min: string;
  max: string;
}

export interface ProfileFilters {
  query: string;
  dish: DishType | 'all';
  availability: AvailabilityTier | 'all';
  sculpt: 'all' | 'uniform' | 'sculpted';
  ranges: Partial<Record<SpecColumnId, RangeFilter>>;
}

export const EMPTY_FILTERS: ProfileFilters = {
  query: '',
  dish: 'all',
  availability: 'all',
  sculpt: 'all',
  ranges: {},
};

const TIER_ORDER: Record<AvailabilityTier, number> = { Common: 0, Direct: 1, Specialty: 2 };

export function buildProfileRows(profiles: KeycapProfile[], focusRow: number, tiltDeg: number): ProfileTableRow[] {
  return profiles.map((profile) => ({ profile, metrics: getProfileRowMetrics(profile, focusRow, tiltDeg) }));
}

/** Parses a typed bound: null when blank, NaN when it is not a number */
export function parseBound(text: string): number | null {
  const t = text.trim().replace('−', '-');
  return t === '' ? null : Number(t);
}

/** The value as displayed, so a bound equal to a number on screen includes that row */
export function getDisplayedNumber(id: SpecColumnId, m: ProfileRowMetrics): number {
  return parseFloat(formatSpecValue(id, m));
}

export function filterProfileRows(rows: ProfileTableRow[], f: ProfileFilters): ProfileTableRow[] {
  const q = f.query.trim().toLowerCase();
  const bounds = (Object.entries(f.ranges) as [SpecColumnId, RangeFilter][]).map(([id, r]) => ({
    id,
    min: parseBound(r.min),
    max: parseBound(r.max),
  }));

  return rows.filter(({ profile: p, metrics }) => {
    if (f.dish !== 'all' && p.dishType !== f.dish) return false;
    if (f.availability !== 'all' && p.availability !== f.availability) return false;
    if (f.sculpt !== 'all' && p.isUniform !== (f.sculpt === 'uniform')) return false;
    if (q && ![p.name, p.maker, p.dishType, p.availability, p.note].some((s) => s.toLowerCase().includes(q))) {
      return false;
    }
    // Comparisons with NaN are false, so an unfinished bound does not filter
    return bounds.every(({ id, min, max }) => {
      const v = getDisplayedNumber(id, metrics);
      return !(min !== null && v < min) && !(max !== null && v > max);
    });
  });
}

/** Returns a sorted copy. Ties, and a null sort, keep catalog order. */
export function sortProfileRows(rows: ProfileTableRow[], sort: ProfileSort | null): ProfileTableRow[] {
  if (!sort) return rows;
  const { key } = sort;
  const compare = (a: ProfileTableRow, b: ProfileTableRow): number => {
    if (key === 'name') return a.profile.name.localeCompare(b.profile.name);
    if (key === 'availability') return TIER_ORDER[a.profile.availability] - TIER_ORDER[b.profile.availability];
    if (key === 'sculpt') {
      return formatSpecValue(key, a.metrics, a.profile).localeCompare(formatSpecValue(key, b.metrics, b.profile));
    }
    return (getSpecNumericValue(key, a.metrics) ?? 0) - (getSpecNumericValue(key, b.metrics) ?? 0);
  };
  const sign = sort.dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => sign * compare(a, b));
}

/** Header click cycle: ascending, descending, then back to catalog order */
export function nextSort(current: ProfileSort | null, key: SortKey): ProfileSort | null {
  if (current?.key !== key) return { key, dir: 'asc' };
  return current.dir === 'asc' ? { key, dir: 'desc' } : null;
}

export function countActiveFilters(f: ProfileFilters): number {
  const ranges = Object.values(f.ranges).filter((r) =>
    [r.min, r.max].some((t) => {
      const n = parseBound(t);
      return n !== null && !Number.isNaN(n);
    })
  ).length;
  return (
    ranges +
    (f.query.trim() ? 1 : 0) +
    (f.dish !== 'all' ? 1 : 0) +
    (f.availability !== 'all' ? 1 : 0) +
    (f.sculpt !== 'all' ? 1 : 0)
  );
}
