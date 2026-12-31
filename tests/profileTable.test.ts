import assert from 'node:assert/strict';
import test from 'node:test';
import { PROFILES, SPEC_COLUMNS, getSpecNumericValue } from '../src/data/profiles';
import {
  buildProfileRows, countActiveFilters, EMPTY_FILTERS, filterProfileRows, getDisplayedNumber, nextSort, sortProfileRows,
} from '../src/data/profileTable';

const rows = buildProfileRows(PROFILES, 3, 6);
const numeric = SPEC_COLUMNS.filter((c) => c.group !== 'catalog');

test('empty filters and no sort keep the catalog', () => {
  assert.deepEqual(sortProfileRows(filterProfileRows(rows, EMPTY_FILTERS), null), rows);
  assert.equal(countActiveFilters(EMPTY_FILTERS), 0);
});

test('every numeric column sorts both ways', () => {
  for (const { id } of numeric) {
    const values = (dir: 'asc' | 'desc') =>
      sortProfileRows(rows, { key: id, dir }).map((r) => getSpecNumericValue(id, r.metrics)!);
    const expected = rows.map((r) => getSpecNumericValue(id, r.metrics)!).sort((a, b) => a - b);
    assert.deepEqual(values('asc'), expected);
    assert.deepEqual(values('desc'), expected.reverse());
  }
});

test('a bound equal to a displayed value includes that row, in every column', () => {
  for (const { id } of numeric) {
    for (const row of rows) {
      const text = String(getDisplayedNumber(id, row.metrics));
      const hits = filterProfileRows(rows, { ...EMPTY_FILTERS, ranges: { [id]: { min: text, max: text } } });
      assert.ok(hits.includes(row), `${row.profile.id} ${id} ${text}`);
    }
  }
});

test('ranges combine with each other and with category filters', () => {
  const f = {
    ...EMPTY_FILTERS,
    dish: 'spherical' as const,
    sculpt: 'sculpted' as const,
    ranges: { rowH: { min: '9', max: '' }, topAngle: { min: '', max: '0' } },
  };
  const hits = filterProfileRows(rows, f);
  const expected = rows.filter(
    ({ profile: p, metrics: m }) =>
      p.dishType === 'spherical' && !p.isUniform &&
      getDisplayedNumber('rowH', m) >= 9 && getDisplayedNumber('topAngle', m) <= 0
  );
  assert.ok(hits.length > 0 && hits.length < rows.length);
  assert.deepEqual(hits, expected);
  assert.equal(countActiveFilters(f), 4);
});

test('unfinished numbers do not filter', () => {
  const f = { ...EMPTY_FILTERS, ranges: { rowH: { min: '-', max: 'x' } } };
  assert.equal(filterProfileRows(rows, f).length, rows.length);
  assert.equal(countActiveFilters(f), 0);
});

test('availability sorts by tier, and header clicks cycle', () => {
  const tiers = sortProfileRows(rows, { key: 'availability', dir: 'asc' }).map((r) => r.profile.availability);
  assert.deepEqual([...new Set(tiers)], ['Common', 'Direct', 'Specialty']);
  const asc = nextSort(null, 'rowH');
  const desc = nextSort(asc, 'rowH');
  assert.deepEqual([asc?.dir, desc?.dir, nextSort(desc, 'rowH')], ['asc', 'desc', null]);
  assert.deepEqual(nextSort(desc, 'topW'), { key: 'topW', dir: 'asc' });
});
