import type { KeycapProfile, SpecColumnId } from './profiles';
import { getSpacebarArch } from './profiles';

// Evidence summarized from researchFindings.md. Missing entries stay explicitly unverified.
const rowSources: Record<string, string> = {
  cherry: 'Akko and Keychron profile charts',
  oem: 'KeyV2 and profile charts (F tilt varies from 1° to 3°)',
  ksa: 'Keychron dual-edge chart',
  asa: 'Akko profile chart',
  mg: 'MG profile image, scaled by row',
  sal: 'SAL sculpt comparison in the dataset audit',
  mda: 'MelGeek variant, excludes taller Keychron MDA',
  sa: 'Signature Plastics SA family drawing',
  dsa: 'Signature Plastics DSA family drawing',
  dcs: 'Signature Plastics DCS family drawing',
  dss: 'Signature Plastics DSS family drawing',
};
const walls: Record<string, string> = {
  cherry: 'Published · high for Keychron double-shot PBT Cherry only',
  ksa: 'Published · high for Keychron double-shot PBT KSA',
  osa: 'Published · high for Keychron double-shot PBT OSA',
  dcs: 'Measured · medium · one SnacksClacks sample',
  dss: 'Published · medium · Signature Plastics forum statement',
  dsa: 'Unresolved · model uses 1.35 mm, SP statement implies 1.02 mm',
};

export function dimensionSources(p: KeycapProfile, row: number) {
  const unverified = 'Estimated · low · no confirmed source in audit';
  const source = rowSources[p.id];
  const rows = source && (row !== 5 || p.spacebarArch != null)
    ? 'Derived · medium · ' + source
    : unverified;
  const arch = p.spacebarArch == null
    ? 'Estimated · low · shared 1.45 mm default'
    : 'Derived · medium · Signature Plastics convex drawing';
  return {
    'Rim height': rows,
    'Top angle': rows,
    'Top width and depth': p.id === 'oem' ? 'Derived · medium · KeyV2' : unverified,
    'Dish and curvature': unverified,
    'Wall thickness': walls[p.id] ?? unverified,
    'Taper and bevel': 'Derived · low · modeled wall and bevel',
    'Spacebar arch': arch,
  };
}

export function specSource(p: KeycapProfile, row: number, id: SpecColumnId): string {
  const s = dimensionSources(p, row);
  const surface = row === 5 ? s['Spacebar arch'] : s['Dish and curvature'];
  const rim = s['Rim height'];
  switch (id) {
    case 'contactH': return 'Center surface · ' + rim + '\n' + surface;
    case 'rowH': return row === 5 ? rim + '\n' + surface : rim;
    case 'peakH': return rim + '\n' + (row === 5 ? surface : s['Top width and depth']);
    case 'frontH': case 'rearH': case 'heightDiff': return rim + '\n' + s['Top width and depth'];
    case 'deskAngle': case 'topAngle': return s['Top angle'];
    case 'sideAngle': case 'frontWallAngle': case 'rearWallAngle': return s['Taper and bevel'] + '\n' + surface;
    case 'topW': return s['Top width and depth'];
    case 'wallThick': return s['Wall thickness'];
    case 'dishDepth': return row === 5 ? 'Convex · arch ' + getSpacebarArch(p).toFixed(2) + ' mm · ' + surface : surface;
    default: return '';
  }
}
