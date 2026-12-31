export type DishType = 'spherical' | 'cylindrical' | 'flat';
export type ProfileGroup = 'cylindrical' | 'tall' | 'mid' | 'uniform';
export type ShapeFilter = 'all' | 'spherical' | 'cylindrical' | 'uniform';
export type AvailabilityTier = 'Common' | 'Direct' | 'Specialty';
export type ViewMode = 'side-by-side' | 'overlay' | 'single' | 'split';
export type CameraPreset = 'hero' | 'side' | 'front' | 'top' | 'custom';

export type SpecColumnId =
  | 'contactH'
  | 'rowH'
  | 'peakH'
  | 'frontH'
  | 'rearH'
  | 'heightDiff'
  | 'dishDepth'
  | 'topAngle'
  | 'deskAngle'
  | 'sideAngle'
  | 'frontWallAngle'
  | 'rearWallAngle'
  | 'topW'
  | 'wallThick'
  | 'availability'
  | 'sculpt';

export type SpecColumnGroup = 'heights' | 'angles' | 'shape' | 'catalog';

export interface HoveredSpec {
  specId: SpecColumnId;
  /** Specific profile ID when hovering a profile cell, or null when hovering the spec row label (targets Reference profile) */
  profileId: string | null;
}

export interface SpecColumnDef {
  id: SpecColumnId;
  group: SpecColumnGroup;
  label: string;
  shortLabel: string;
  unit: string;
  description: string;
}

export const SPEC_COLUMN_GROUPS: { id: SpecColumnGroup; label: string; shortLabel: string }[] = [
  { id: 'heights', label: 'Heights', shortLabel: 'Heights' },
  { id: 'angles', label: 'Angles', shortLabel: 'Angles' },
  { id: 'shape', label: 'Shape & Dish', shortLabel: 'Shape' },
  { id: 'catalog', label: 'Catalog', shortLabel: 'Catalog' },
];

export interface KeycapProfile {
  id: string;
  name: string;
  maker: string;
  group: ProfileGroup;
  dishType: DishType;
  isUniform: boolean;
  availability: AvailabilityTier;
  market: string;
  sculptLabel: string;
  color: [number, number, number];
  hex: string;
  /** Rim-plane height at the key centre in mm for rows [F, 1, Q, A, Z, Spc]. Vendors usually publish the tallest edge instead. */
  heights: [number, number, number, number, number, number];
  /** Top face tilt angles in degrees for rows [F, 1, Q, A, Z, Spc] (+ raises the rear edge). */
  angles: [number, number, number, number, number, number];
  topW: number;
  topD: number;
  baseW: number;
  baseD: number;
  topRadius: number;
  baseRadius: number;
  bevel: number;
  dishDepth: number;
  dishPow: number;
  wallBulge: number;
  wallThick: number;
  topZOff: number;
  shininess: number;
  spec: number;
  /** Measured spacebar arch rise in mm; omit to use DEFAULT_SPACEBAR_ARCH */
  spacebarArch?: number;
  /** True when key dimensions are not confirmed by a reliable source; shown as a ≈ badge */
  approximate?: boolean;
  note: string;
}

export interface ProfileRowMetrics {
  contactH: number;
  sideWallH: number;
  frontWallH: number;
  rearWallH: number;
  rowH: number;
  peakH: number;
  frontH: number;
  rearH: number;
  heightDiff: number;
  dishDepth: number;
  topAngle: number;
  deskAngle: number;
  sideAngle: number;
  frontWallAngle: number;
  rearWallAngle: number;
  topW: number;
  wallThick: number;
}

export interface KeyboardAnglePreset {
  angle: number;
  label: string;
  boards: string;
}

export interface ComparisonPreset {
  id: string;
  label: string;
  description: string;
  profileIds: string[];
}

export const ROW_PITCH = 19.05;
export const ROW_LABELS = ['F', '1', 'Q', 'A', 'Z', 'Spc'] as const;
export const ROW_NAMES = [
  'F-Row',
  'Number Row',
  'QWERTY Row',
  'Home Row (ASDF)',
  'ZXC / Shift Row',
  'Spacebar',
] as const;

/** Default rise in mm of the convex spacebar arch above its rim plane, for profiles without a measured `spacebarArch` */
export const DEFAULT_SPACEBAR_ARCH = 1.45;

export const SPEC_COLUMNS: SpecColumnDef[] = [
  // Heights
  { id: 'peakH', group: 'heights', label: 'Peak Height', shortLabel: 'Peak', unit: 'mm', description: 'Highest rim crest across typing rows (F–Z); top of the arch when the spacebar is selected' },
  { id: 'rowH', group: 'heights', label: 'Center Height', shortLabel: 'Ctr H', unit: 'mm', description: 'Rim plane at top center, or center of the convex arch on a spacebar' },
  { id: 'contactH', group: 'heights', label: 'Contact Height', shortLabel: 'Contact', unit: 'mm', description: 'Modeled surface at the center of the keytop, measured from the skirt base' },
  { id: 'frontH', group: 'heights', label: 'Front Height', shortLabel: 'Front', unit: 'mm', description: 'Leading (front) rim height' },
  { id: 'rearH', group: 'heights', label: 'Rear Height', shortLabel: 'Rear', unit: 'mm', description: 'Trailing (rear) rim height' },
  { id: 'heightDiff', group: 'heights', label: 'Height Diff (R−F)', shortLabel: 'ΔH', unit: 'mm', description: 'Rear height minus front height' },
  // Angles
  { id: 'topAngle', group: 'angles', label: 'Top Angle', shortLabel: 'Top°', unit: '°', description: 'Keycap top face sculpt angle relative to the switch plate (changes per row)' },
  { id: 'deskAngle', group: 'angles', label: 'Effective Angle', shortLabel: 'Eff°', unit: '°', description: 'Total top face slope relative to the flat desk (Top Angle + Keyboard Tilt)' },
  { id: 'sideAngle', group: 'angles', label: 'Side Wall Angle', shortLabel: 'Side°', unit: '°', description: 'Left/right outer wall taper angle from vertical' },
  { id: 'frontWallAngle', group: 'angles', label: 'Front Wall Angle', shortLabel: 'Frt°', unit: '°', description: 'Front (+Z) outer wall slope angle from vertical' },
  { id: 'rearWallAngle', group: 'angles', label: 'Rear Wall Angle', shortLabel: 'Rear°', unit: '°', description: 'Rear (−Z) outer wall slope angle from vertical' },
  // Shape & Dish
  { id: 'dishDepth', group: 'shape', label: 'Dish Depth', shortLabel: 'Dish', unit: 'mm', description: 'Maximum concave fingertip scoop' },
  { id: 'topW', group: 'shape', label: 'Top Width', shortLabel: 'TopW', unit: 'mm', description: 'Top face width across X' },
  { id: 'wallThick', group: 'shape', label: 'Wall Thickness', shortLabel: 'Wall', unit: 'mm', description: 'Molded plastic wall thickness' },
  // Catalog
  { id: 'availability', group: 'catalog', label: 'Market Tier', shortLabel: 'Market', unit: 'tier', description: 'Typical retail availability' },
  { id: 'sculpt', group: 'catalog', label: 'Row Sculpt', shortLabel: 'Sculpt', unit: 'rows', description: 'Dish shape and row sculpt pattern' },
];

export const TAILORED_COLUMNS_BY_FILTER: Record<ShapeFilter, SpecColumnId[]> = {
  all: ['rowH', 'topAngle', 'dishDepth'],
  spherical: ['rowH', 'heightDiff', 'dishDepth'],
  cylindrical: ['frontH', 'rearH', 'heightDiff', 'topAngle'],
  uniform: ['rowH', 'sideAngle', 'dishDepth', 'topW'],
};

export const DEFAULT_TRANSPOSED_SPECS: SpecColumnId[] = [
  'peakH',
  'rowH',
  'contactH',
  'frontH',
  'rearH',
  'heightDiff',
  'topAngle',
  'deskAngle',
  'sideAngle',
  'frontWallAngle',
  'rearWallAngle',
  'dishDepth',
  'topW',
  'wallThick',
  'availability',
];

export const SHAPE_FILTER_DEFAULTS: Record<ShapeFilter, string[]> = {
  all: ['cherry', 'oem', 'sa', 'mt3'],
  spherical: ['sa', 'mt3', 'ksa', 'asa'],
  cylindrical: ['cherry', 'oem', 'dcs', 'cubic'],
  uniform: ['dsa', 'xda', 'moa', 'kam'],
};

export const KEYBOARD_ANGLE_PRESETS: KeyboardAnglePreset[] = [
  { angle: -4.0, label: '−4°', boards: 'Negative ergonomic tray' },
  { angle: 0.0, label: '0°', boards: 'Flat / split ergonomic' },
  { angle: 4.0, label: '4°', boards: 'Low-angle slim & laptop-like' },
  { angle: 5.2, label: '5.2°', boards: 'Keychron Q & V series' },
  { angle: 6.0, label: '6°', boards: 'Standard 60% / TKL / Tofu' },
  { angle: 6.5, label: '6.5°', boards: 'Modern custom 65% / 75% (Mode, Neo)' },
  { angle: 7.0, label: '7°', boards: 'Classic custom (Geon, TGR, Cherry)' },
  { angle: 8.0, label: '8°', boards: 'High custom / OEM feet extended' },
  { angle: 9.0, label: '9°', boards: 'Steep vintage / HHKB tall feet' },
];

export const COMPARISON_PRESETS: ComparisonPreset[] = [
  {
    id: 'icons',
    label: 'Big 4',
    description: 'Cherry, OEM, SA, MT3',
    profileIds: ['cherry', 'oem', 'sa', 'mt3'],
  },
  {
    id: 'everyday',
    label: 'Everyday',
    description: 'Cherry, OEM, ASA, XDA, MOA',
    profileIds: ['cherry', 'oem', 'asa', 'xda', 'moa'],
  },
  {
    id: 'spherical',
    label: 'Spherical',
    description: 'SA, MT3, ASA, MTNU, MOA',
    profileIds: ['sa', 'mt3', 'asa', 'mtnu', 'moa'],
  },
  {
    id: 'low-profile',
    label: 'Low Profile',
    description: 'LSA, nSA, Cherry, PBS, G20',
    profileIds: ['lsa', 'nsa', 'cherry', 'pbs', 'g20'],
  },
  {
    id: 'tall',
    label: 'Tall',
    description: 'SA, MT3, KSA, MG',
    profileIds: ['sa', 'mt3', 'ksa', 'mg'],
  },
  {
    id: 'mid',
    label: 'Mid Sculpt',
    description: 'KAT, ASA, OSA, MDA, MTNU',
    profileIds: ['kat', 'asa', 'osa', 'mda', 'mtnu'],
  },
  {
    id: 'uniform',
    label: 'Uniform',
    description: 'DSA, XDA, MOA, KAM, LSA',
    profileIds: ['dsa', 'xda', 'moa', 'kam', 'lsa'],
  },
];

export const PROFILES: KeycapProfile[] = [
  // =========================================================================
  // CYLINDRICAL SCULPTED
  // =========================================================================
  {
    id: 'cherry',
    name: 'Cherry',
    maker: 'GMK / ePBT / JTK',
    group: 'cylindrical',
    dishType: 'cylindrical',
    isUniform: false,
    availability: 'Common',
    market: 'Ubiquitous — GMK, PBTfans, Amazon, AliExpress',
    sculptLabel: '1-1-2-3-4-4',
    color: [0.36, 0.69, 0.99],
    hex: '#5cb0fc',
    heights: [9.8, 9.8, 7.5, 6.6, 7.1, 7.1],
    angles: [0, 0, -2.5, -5, -11.5, -11.5],
    topW: 11.85,
    topD: 14.64,
    baseW: 18.2,
    baseD: 18.2,
    topRadius: 1.45,
    baseRadius: 1.2,
    bevel: 0.55,
    dishDepth: 0.78,
    dishPow: 2.0,
    wallBulge: -0.05,
    wallThick: 1.5,
    topZOff: -0.45,
    shininess: 32,
    spec: 0.22,
    note: 'The benchmark custom mechanical keyboard profile. Low sculpted cylindrical scoop that promotes fast, relaxed typing with huge colorway availability.',
  },
  {
    id: 'oem',
    name: 'OEM',
    maker: 'Standard Factory Retail',
    group: 'cylindrical',
    dishType: 'cylindrical',
    isUniform: false,
    availability: 'Common',
    market: 'Ubiquitous — stock on most retail keyboards',
    sculptLabel: '1-1-2-3-4-4',
    color: [0.96, 0.64, 0.30],
    hex: '#f5a34d',
    heights: [11.4, 11.4, 9.4, 9.0, 9.25, 9.25],
    angles: [2, 2, -2, -6, -10, -10],
    topW: 12.25,
    topD: 14.05,
    baseW: 18.2,
    baseD: 18.2,
    topRadius: 1.65,
    baseRadius: 1.25,
    bevel: 0.62,
    dishDepth: 0.72,
    dishPow: 1.95,
    wallBulge: 0.0,
    wallThick: 1.4,
    topZOff: -0.4,
    shininess: 26,
    spec: 0.2,
    note: 'The taller cylindrical cousin of Cherry. Familiar default found on Ducky, Leopold, Filco, and mainstream boards.',
  },
  {
    id: 'dcs',
    name: 'DCS',
    maker: 'Signature Plastics',
    group: 'cylindrical',
    dishType: 'cylindrical',
    isUniform: false,
    availability: 'Specialty',
    market: 'Signature Plastics / specialty group buys',
    sculptLabel: '5-1-2-3-4-4',
    color: [0.92, 0.45, 0.56],
    hex: '#eb738f',
    heights: [11.1, 8.3, 6.5, 5.9, 6.8, 7.75],
    angles: [6, 1, -3, -7, -16, -16],
    topW: 11.94,
    topD: 14.15,
    baseW: 18.2,
    baseD: 18.2,
    topRadius: 1.3,
    baseRadius: 1.15,
    bevel: 0.48,
    dishDepth: 0.86,
    dishPow: 2.05,
    wallBulge: -0.1,
    wallThick: 0.83,
    topZOff: -0.4,
    shininess: 24,
    spec: 0.18,
    spacebarArch: 0.5,
    approximate: true,
    note: 'Vintage-inspired Cherry alternative with slightly steeper row angles, deeper cylindrical scoop, and thinner ABS walls for a crisp clacky acoustic.',
  },
  {
    id: 'cubic',
    name: 'Cubic',
    maker: 'Tai-Hao',
    group: 'cylindrical',
    dishType: 'cylindrical',
    isUniform: false,
    availability: 'Common',
    market: 'Tai-Hao direct, Amazon, MechanicalKeyboards',
    sculptLabel: '1-1-2-3-4-4',
    color: [0.34, 0.84, 0.80],
    hex: '#57d6cc',
    heights: [11.7, 11.7, 9.7, 9.1, 10.2, 10.2],
    angles: [9.5, 9.5, 4.5, 0, -4.5, -4.5],
    topW: 13.0,
    topD: 14.3,
    baseW: 18.2,
    baseD: 18.2,
    topRadius: 0.95,
    baseRadius: 1.0,
    bevel: 0.35,
    dishDepth: 0.64,
    dishPow: 1.9,
    wallBulge: 0.0,
    wallThick: 1.35,
    topZOff: -0.32,
    shininess: 22,
    spec: 0.18,
    approximate: true,
    note: 'Sharp-edged, geometric OEM-height cylindrical profile with noticeably larger top surface and crisp chamfered corners.',
  },

  // =========================================================================
  // TALL SPHERICAL SCULPTED
  // =========================================================================
  {
    id: 'sa',
    name: 'SA',
    maker: 'SP / Domikey / Maxkey',
    group: 'tall',
    dishType: 'spherical',
    isUniform: false,
    availability: 'Common',
    market: 'SP, Domikey, Amazon, AliExpress',
    sculptLabel: '1-1-2-3-4-3',
    color: [0.95, 0.50, 0.33],
    hex: '#f28054',
    heights: [14.9, 14.9, 12.8, 12.2, 12.8, 11.9],
    angles: [13, 13, 7, 0, -7, 0],
    topW: 13.3,
    topD: 13.1,
    baseW: 18.2,
    baseD: 18.2,
    topRadius: 2.8,
    baseRadius: 1.3,
    bevel: 0.85,
    dishDepth: 1.32,
    dishPow: 2.0,
    wallBulge: 0.15,
    wallThick: 1.5,
    topZOff: -0.3,
    shininess: 68,
    spec: 0.36,
    spacebarArch: 0.5,
    note: 'Iconic towering spherical profile descended from 1970s terminal keyboards. Deep bowl, classic semi-gloss ABS sheen, and resonant thocky sound.',
  },
  {
    id: 'mt3',
    name: 'MT3',
    maker: 'Drop + Matt3o',
    group: 'tall',
    dishType: 'spherical',
    isUniform: false,
    availability: 'Direct',
    market: 'Drop in-stock exclusive',
    sculptLabel: '0-1-2-3-4-5',
    color: [0.30, 0.84, 0.65],
    hex: '#4dd6a6',
    heights: [16.8, 16.0, 14.2, 13.0, 13.8, 12.6],
    angles: [15, 10, 2, -7, -10, -2],
    topW: 11.8,
    topD: 11.6,
    baseW: 18.2,
    baseD: 18.2,
    topRadius: 2.0,
    baseRadius: 1.3,
    bevel: 0.6,
    dishDepth: 1.85,
    dishPow: 2.2,
    wallBulge: -0.25,
    wallThick: 1.5,
    topZOff: -0.2,
    shininess: 18,
    spec: 0.14,
    approximate: true,
    note: 'Inspired by IBM Beamspring terminals. Features the deepest fingertip scoop (1.85 mm) and sharpest rim edges to cradle each fingertip.',
  },
  {
    id: 'ksa',
    name: 'KSA',
    maker: 'Keychron',
    group: 'tall',
    dishType: 'spherical',
    isUniform: false,
    availability: 'Direct',
    market: 'Keychron direct / select Amazon',
    sculptLabel: '1-2-3-4-5-5',
    color: [0.46, 0.64, 0.98],
    hex: '#75a3fa',
    heights: [14.85, 13.8, 10.7, 10.75, 11.35, 11.35],
    angles: [13, 5.5, 6, -6.5, -14, -14],
    topW: 12.3,
    topD: 12.1,
    baseW: 18.2,
    baseD: 18.2,
    topRadius: 3.3,
    baseRadius: 1.4,
    bevel: 0.9,
    dishDepth: 0.95,
    dishPow: 2.0,
    wallBulge: 0.25,
    wallThick: 1.6,
    topZOff: -0.35,
    shininess: 22,
    spec: 0.18,
    note: 'Keychron tall double-shot PBT spherical. Matches SA peak height with a gentler dish, rounder lip corners, and thick 1.6 mm walls.',
  },
  {
    id: 'mg',
    name: 'MG',
    maker: 'MelGeek',
    group: 'tall',
    dishType: 'spherical',
    isUniform: false,
    availability: 'Specialty',
    market: 'MelGeek direct / Drop / specialty vendors',
    sculptLabel: '1-1-2-3-4-3',
    color: [0.95, 0.72, 0.34],
    hex: '#f2b857',
    heights: [14.2, 14.2, 12.1, 11.3, 12.0, 11.3],
    angles: [10, 10, 4, 0, -7, 0],
    topW: 12.2,
    topD: 12.0,
    baseW: 18.2,
    baseD: 18.2,
    topRadius: 2.3,
    baseRadius: 1.3,
    bevel: 0.7,
    dishDepth: 1.58,
    dishPow: 2.15,
    wallBulge: -0.1,
    wallThick: 1.6,
    topZOff: -0.25,
    shininess: 26,
    spec: 0.2,
    approximate: true,
    note: 'MelGeek tall spherical standing a little shorter than SA — deeper scoop and crisper corners than SA with a smoother rim than MT3.',
  },
  {
    id: 'sal',
    name: 'SAL',
    maker: 'Akko SA-Like',
    group: 'tall',
    dishType: 'spherical',
    isUniform: false,
    availability: 'Direct',
    market: 'Akko direct / Amazon / AliExpress',
    sculptLabel: '1-1-3-3-3-3',
    color: [0.85, 0.45, 0.90],
    hex: '#d973e6',
    heights: [13.4, 13.4, 12.7, 12.7, 12.7, 12.7],
    angles: [5.5, 5.5, 0, 0, 0, 0],
    topW: 12.9,
    topD: 12.7,
    baseW: 18.2,
    baseD: 18.2,
    topRadius: 2.9,
    baseRadius: 1.4,
    bevel: 0.8,
    dishDepth: 1.05,
    dishPow: 2.0,
    wallBulge: 0.2,
    wallThick: 1.5,
    topZOff: -0.2,
    shininess: 48,
    spec: 0.28,
    note: 'Akko high-profile spherical that trims classic SA peak height while leveling the bottom four rows for easier wrist posture.',
  },

  // =========================================================================
  // MID & LOW SPHERICAL SCULPTED
  // =========================================================================
  {
    id: 'kat',
    name: 'KAT',
    maker: 'Keyreative',
    group: 'mid',
    dishType: 'spherical',
    isUniform: false,
    availability: 'Specialty',
    market: 'Specialty vendors / Keyreative',
    sculptLabel: '1-1-2-3-4-5',
    color: [0.98, 0.80, 0.30],
    hex: '#facc4d',
    heights: [13.5, 13.5, 11.2, 10.0, 10.8, 9.8],
    angles: [11, 11, 5, 0, -6, -1],
    topW: 13.4,
    topD: 13.2,
    baseW: 18.2,
    baseD: 18.2,
    topRadius: 2.7,
    baseRadius: 1.4,
    bevel: 0.95,
    dishDepth: 0.92,
    dishPow: 2.0,
    wallBulge: 0.22,
    wallThick: 1.65,
    topZOff: -0.25,
    shininess: 30,
    spec: 0.22,
    approximate: true,
    note: 'Mid-tall sculpted spherical with extra-thick 1.65 mm PBT walls and a generous top landing surface that feels lower and calmer than SA.',
  },
  {
    id: 'asa',
    name: 'ASA',
    maker: 'Akko',
    group: 'mid',
    dishType: 'spherical',
    isUniform: false,
    availability: 'Common',
    market: 'Amazon, AliExpress, Akko (widely stocked)',
    sculptLabel: '1-1-2-3-4-4',
    color: [0.40, 0.85, 0.94],
    hex: '#66d9f0',
    heights: [11.86, 11.86, 10.19, 9.31, 9.92, 9.92],
    angles: [-0.5, -0.5, -1.5, -3.5, -7, -7],
    topW: 13.1,
    topD: 12.9,
    baseW: 18.2,
    baseD: 18.2,
    topRadius: 3.1,
    baseRadius: 1.4,
    bevel: 0.95,
    dishDepth: 0.85,
    dishPow: 2.0,
    wallBulge: 0.28,
    wallThick: 1.5,
    topZOff: -0.2,
    shininess: 24,
    spec: 0.19,
    note: 'One of the most accessible sculpted spherical profiles on the market. Pairs OEM height with smooth spherical bowls and thick double-shot PBT.',
  },
  {
    id: 'osa',
    name: 'OSA',
    maker: 'Keychron',
    group: 'mid',
    dishType: 'spherical',
    isUniform: false,
    availability: 'Direct',
    market: 'Keychron direct / select Amazon',
    sculptLabel: '1-1-2-3-4-4',
    color: [0.96, 0.44, 0.50],
    hex: '#f57080',
    heights: [11.5, 11.5, 10.2, 9.2, 10.1, 10.1],
    angles: [10, 10, 5, 0, -4, -4],
    topW: 13.3,
    topD: 13.1,
    baseW: 18.2,
    baseD: 18.2,
    topRadius: 2.8,
    baseRadius: 1.4,
    bevel: 0.85,
    dishDepth: 0.75,
    dishPow: 1.95,
    wallBulge: 0.18,
    wallThick: 1.3,
    topZOff: -0.25,
    shininess: 22,
    spec: 0.18,
    approximate: true,
    note: 'OEM-height sculpted spherical combining OEM row stepping with SA-style spherical tops.',
  },
  {
    id: 'mda',
    name: 'MDA',
    maker: 'MelGeek / Various',
    group: 'mid',
    dishType: 'spherical',
    isUniform: false,
    availability: 'Common',
    market: 'Amazon, AliExpress, MelGeek (huge selection)',
    sculptLabel: '1-1-2-3-4-4',
    color: [0.66, 0.85, 0.38],
    hex: '#a8d961',
    heights: [11.0, 11.0, 8.1, 7.3, 7.9, 7.9],
    angles: [6, 6, 2.5, -4, -7.5, -7.5],
    topW: 14.1,
    topD: 13.8,
    baseW: 18.2,
    baseD: 18.2,
    topRadius: 3.2,
    baseRadius: 1.4,
    bevel: 1.0,
    dishDepth: 0.68,
    dishPow: 1.9,
    wallBulge: 0.32,
    wallThick: 1.5,
    topZOff: -0.15,
    shininess: 20,
    spec: 0.16,
    approximate: true,
    note: 'Popular ergonomic mid-height spherical with an extra-wide 14.1 mm top face and subtle sculpt — forgiving for fast touch typists.',
  },
  {
    id: 'mtnu',
    name: 'MTNU',
    maker: 'GMK + Matt3o',
    group: 'mid',
    dishType: 'spherical',
    isUniform: false,
    availability: 'Specialty',
    market: 'NovelKeys, KBDfans, MK.com',
    sculptLabel: '1-1-2-3-4-4',
    color: [0.67, 0.60, 0.99],
    hex: '#ab99fc',
    heights: [10.4, 10.4, 9.0, 8.3, 9.1, 9.1],
    angles: [7, 7, 1, -4, -6, -6],
    topW: 13.0,
    topD: 12.8,
    baseW: 18.2,
    baseD: 18.2,
    topRadius: 3.8,
    baseRadius: 1.4,
    bevel: 1.05,
    dishDepth: 0.95,
    dishPow: 2.1,
    wallBulge: 0.35,
    wallThick: 1.5,
    topZOff: -0.18,
    shininess: 24,
    spec: 0.2,
    approximate: true,
    note: 'GMK double-shot PBT spherical designed by Matt3o at Cherry-like height — combines MT3-style tactile centering with low everyday comfort.',
  },
  {
    id: 'dss',
    name: 'DSS',
    maker: 'Signature Plastics',
    group: 'mid',
    dishType: 'spherical',
    isUniform: false,
    availability: 'Specialty',
    market: 'Signature Plastics / specialty vendors',
    sculptLabel: '1-1-2-3-4-3',
    color: [0.92, 0.72, 0.56],
    hex: '#ebb88f',
    heights: [10.5, 10.5, 8.5, 7.9, 8.5, 7.9],
    angles: [1, 1, -3, -8, -16, -8],
    topW: 12.6,
    topD: 12.4,
    baseW: 18.2,
    baseD: 18.2,
    topRadius: 2.3,
    baseRadius: 1.3,
    bevel: 0.65,
    dishDepth: 0.82,
    dishPow: 2.0,
    wallBulge: 0.0,
    wallThick: 1.02,
    topZOff: -0.25,
    shininess: 16,
    spec: 0.12,
    spacebarArch: 0.6,
    note: 'Sculpted sibling to DSA from Signature Plastics with crisp textured ABS, sharp dish perimeter, and lower retro height.',
  },

  // =========================================================================
  // UNIFORM & LOW-PROFILE
  // =========================================================================
  {
    id: 'dsa',
    name: 'DSA',
    maker: 'SP / Various',
    group: 'uniform',
    dishType: 'spherical',
    isUniform: true,
    availability: 'Common',
    market: 'Amazon, AliExpress, Signature Plastics',
    sculptLabel: 'Uniform',
    color: [0.64, 0.70, 0.80],
    hex: '#a3b3cc',
    heights: [7.9, 7.9, 7.9, 7.9, 7.9, 7.9],
    angles: [0, 0, 0, 0, 0, 0],
    topW: 12.6,
    topD: 12.6,
    baseW: 18.2,
    baseD: 18.2,
    topRadius: 2.6,
    baseRadius: 1.3,
    bevel: 0.75,
    dishDepth: 0.55,
    dishPow: 2.0,
    wallBulge: 0.1,
    wallThick: 1.35,
    topZOff: 0.0,
    shininess: 18,
    spec: 0.15,
    spacebarArch: 0.5,
    note: 'Classic low uniform spherical profile. Any key fits any row — ideal for Colemak/Dvorak, ortholinear, and split ergonomic layouts.',
  },
  {
    id: 'xda',
    name: 'XDA',
    maker: 'Various',
    group: 'uniform',
    dishType: 'spherical',
    isUniform: true,
    availability: 'Common',
    market: 'Amazon, AliExpress (massive selection)',
    sculptLabel: 'Uniform',
    color: [0.44, 0.84, 0.68],
    hex: '#70d6ad',
    heights: [9.1, 9.1, 9.1, 9.1, 9.1, 9.1],
    angles: [0, 0, 0, 0, 0, 0],
    topW: 13.8,
    topD: 13.8,
    baseW: 18.2,
    baseD: 18.2,
    topRadius: 2.9,
    baseRadius: 1.35,
    bevel: 0.85,
    dishDepth: 0.45,
    dishPow: 1.85,
    wallBulge: 0.2,
    wallThick: 1.45,
    topZOff: 0.0,
    shininess: 18,
    spec: 0.14,
    note: 'Taller and wider-topped than DSA with a very gentle dish. Hugely popular budget dye-sub PBT option with effortless layout compatibility.',
  },
  {
    id: 'moa',
    name: 'MOA',
    maker: 'Various',
    group: 'uniform',
    dishType: 'spherical',
    isUniform: true,
    availability: 'Common',
    market: 'Amazon, AliExpress (widely stocked)',
    sculptLabel: 'Uniform',
    color: [0.97, 0.62, 0.78],
    hex: '#f79ec7',
    heights: [9.8, 9.8, 9.8, 9.8, 9.8, 9.8],
    angles: [0, 0, 0, 0, 0, 0],
    topW: 13.3,
    topD: 13.3,
    baseW: 18.2,
    baseD: 18.2,
    topRadius: 4.6,
    baseRadius: 1.6,
    bevel: 1.35,
    dishDepth: 0.72,
    dishPow: 2.0,
    wallBulge: 0.42,
    wallThick: 1.55,
    topZOff: 0.0,
    shininess: 22,
    spec: 0.18,
    note: 'Ultra-rounded pillowed uniform profile that has become a modern favorite for its plush fingertip edges, soft scoop, and deep muted PBT sound.',
  },
  {
    id: 'kam',
    name: 'KAM',
    maker: 'Keyreative',
    group: 'uniform',
    dishType: 'spherical',
    isUniform: true,
    availability: 'Specialty',
    market: 'Specialty vendors / Keyreative',
    sculptLabel: 'Uniform',
    color: [0.96, 0.84, 0.48],
    hex: '#f5d67a',
    heights: [9.4, 9.4, 9.4, 9.4, 9.4, 9.4],
    angles: [0, 0, 0, 0, 0, 0],
    topW: 13.4,
    topD: 13.2,
    baseW: 18.2,
    baseD: 18.2,
    topRadius: 2.7,
    baseRadius: 1.4,
    bevel: 0.95,
    dishDepth: 0.85,
    dishPow: 2.0,
    wallBulge: 0.22,
    wallThick: 1.65,
    topZOff: 0.0,
    shininess: 52,
    spec: 0.3,
    note: 'Uniform-height version of KAT at 9.4 mm across all rows. Thick 1.65 mm PBT with a noticeably deeper spherical dish than XDA or DSA.',
  },
  {
    id: 'pbs',
    name: 'PBS',
    maker: 'Matt3o / CannonKeys',
    group: 'uniform',
    dishType: 'cylindrical',
    isUniform: true,
    availability: 'Direct',
    market: 'CannonKeys / regional proxies',
    sculptLabel: 'Uniform Cyl.',
    color: [0.56, 0.78, 0.96],
    hex: '#8fc7f5',
    heights: [7.4, 7.4, 7.4, 7.4, 7.4, 7.4],
    angles: [0, 0, 0, 0, 0, 0],
    topW: 13.2,
    topD: 13.6,
    baseW: 18.2,
    baseD: 18.2,
    topRadius: 2.6,
    baseRadius: 1.35,
    bevel: 0.85,
    dishDepth: 0.78,
    dishPow: 2.0,
    wallBulge: 0.16,
    wallThick: 1.5,
    topZOff: 0.0,
    shininess: 20,
    spec: 0.16,
    note: 'Penguin Belly Slide — low uniform cylindrical profile with soft rounded corners. Pairs uniform ortho/split compatibility with Cherry-like cylindrical feel.',
  },
  {
    id: 'ma',
    name: 'MA',
    maker: 'Idobao',
    group: 'uniform',
    dishType: 'spherical',
    isUniform: true,
    availability: 'Direct',
    market: 'Idobao, Amazon, AliExpress',
    sculptLabel: 'Uniform Tall',
    color: [0.76, 0.56, 0.95],
    hex: '#c28ff2',
    heights: [12.5, 12.5, 12.5, 12.5, 12.5, 12.5],
    angles: [0, 0, 0, 0, 0, 0],
    topW: 13.6,
    topD: 13.6,
    baseW: 18.2,
    baseD: 18.2,
    topRadius: 3.1,
    baseRadius: 1.4,
    bevel: 1.0,
    dishDepth: 0.75,
    dishPow: 1.95,
    wallBulge: 0.28,
    wallThick: 1.55,
    topZOff: 0.0,
    shininess: 20,
    spec: 0.16,
    note: 'Tall uniform spherical (12.5 mm) delivering full high-profile acoustic resonance without row sculpt restrictions.',
  },
  {
    id: 'lsa',
    name: 'LSA',
    maker: 'Keychron',
    group: 'uniform',
    dishType: 'spherical',
    isUniform: true,
    availability: 'Common',
    market: 'Keychron direct / Amazon (low-profile MX)',
    sculptLabel: 'Low-Profile',
    color: [0.52, 0.88, 0.54],
    hex: '#85e08a',
    heights: [4.3, 4.3, 4.3, 4.3, 4.3, 4.3],
    angles: [0, 0, 0, 0, 0, 0],
    topW: 14.4,
    topD: 14.2,
    baseW: 18.0,
    baseD: 18.0,
    topRadius: 2.5,
    baseRadius: 1.25,
    bevel: 0.7,
    dishDepth: 0.38,
    dishPow: 1.85,
    wallBulge: 0.08,
    wallThick: 1.15,
    topZOff: 0.0,
    shininess: 20,
    spec: 0.16,
    approximate: true,
    note: 'Keychron low-profile spherical keycap. Very slim at about 4.3 mm, with a wide top surface for laptop-like ergonomics.',
  },
  {
    id: 'nsa',
    name: 'nSA',
    maker: 'NuPhy',
    group: 'uniform',
    dishType: 'spherical',
    isUniform: true,
    availability: 'Common',
    market: 'NuPhy direct (low-profile MX)',
    sculptLabel: 'Low-Profile',
    color: [0.83, 0.88, 0.34],
    hex: '#d4e157',
    heights: [4.8, 4.8, 4.8, 4.8, 4.8, 4.8],
    angles: [0, 0, 0, 0, 0, 0],
    topW: 14.4,
    topD: 14.2,
    baseW: 18.2,
    baseD: 18.2,
    topRadius: 2.5,
    baseRadius: 1.25,
    bevel: 0.7,
    dishDepth: 0.38,
    dishPow: 1.85,
    wallBulge: 0.08,
    wallThick: 1.15,
    topZOff: 0.0,
    shininess: 20,
    spec: 0.16,
    approximate: true,
    note: 'NuPhy low-profile uniform spherical keycap, slightly taller than LSA at about 4.8 mm.',
  },
  {
    id: 'g20',
    name: 'G20',
    maker: 'Signature Plastics',
    group: 'uniform',
    dishType: 'flat',
    isUniform: true,
    availability: 'Specialty',
    market: 'Signature Plastics direct',
    sculptLabel: 'Uniform Flat',
    color: [0.76, 0.80, 0.88],
    hex: '#c2cce0',
    heights: [7.6, 7.6, 7.6, 7.6, 7.6, 7.6],
    angles: [0, 0, 0, 0, 0, 0],
    topW: 15.0,
    topD: 15.0,
    baseW: 18.2,
    baseD: 18.2,
    topRadius: 2.2,
    baseRadius: 1.3,
    bevel: 1.15,
    dishDepth: 0.06,
    dishPow: 2.0,
    wallBulge: 0.12,
    wallThick: 1.35,
    topZOff: 0.0,
    shininess: 16,
    spec: 0.12,
    note: 'Ultra-flat, nearly zero-dish uniform profile with an oversized 15.0 mm top surface and softly beveled edges designed for smooth finger gliding.',
  },
];

/** Deepest dish in the dataset; full scale for the topo colour ramp */
export const GLOBAL_MAX_DISH = Math.max(...PROFILES.map((p) => p.dishDepth));

export function getSpacebarArch(p: KeycapProfile): number {
  return p.spacebarArch ?? DEFAULT_SPACEBAR_ARCH;
}

/** Height in mm at the key centre: the rim plane on typing rows, the top of the arch on the spacebar */
export function getRowCenterHeight(p: KeycapProfile, rowIdx: number): number {
  return p.heights[rowIdx] + (rowIdx === 5 ? getSpacebarArch(p) : 0);
}

/**
 * Where the outer wall ends and the bevel begins: half-extents, and drop in mm below the rim.
 * Must match the wall and bevel formulas in engine/geometry.ts.
 */
export function getWallTop(p: KeycapProfile): { hw: number; hd: number; run: number; bevel: number; drop: number } {
  const bevel = Math.min(p.bevel, p.topW * 0.125);
  const run = bevel * 0.55;
  return { bevel, run, hw: p.topW * 0.5 + run, hd: p.topD * 0.5 + run, drop: bevel * 0.38 };
}

/**
 * Evaluates top surface elevation (y) and dish depression (drop) in mm.
 * Positive drop = concave bowl/scoop downward; negative drop = convex spacebar crest upward.
 */
export function evalTopSurface(
  px: number,
  pz: number,
  p: KeycapProfile,
  height: number,
  angleRad: number,
  isConvex: boolean
): { y: number; drop: number } {
  const zOff = isConvex ? 0 : p.topZOff;
  const hw = p.topW * 0.5;
  const hd = p.topD * 0.5;
  const dzLocal = pz - zOff;
  const nx = px / (hw || 1);
  const nz = dzLocal / (hd || 1);
  const baseY = height - dzLocal * Math.tan(angleRad);

  let drop = 0;
  if (isConvex) {
    const arc = Math.max(0, 1 - nz * nz);
    drop = -(arc * getSpacebarArch(p) - nx * nx * 0.08);
  } else if (p.dishType === 'cylindrical') {
    const ax = Math.min(1, Math.abs(nx));
    const az = Math.min(1, Math.abs(nz));
    const xCurve = Math.max(0, 1 - Math.pow(ax, p.dishPow));
    const zEndSoften = 1 - 0.16 * Math.pow(az, 4);
    drop = p.dishDepth * xCurve * zEndSoften;
  } else if (p.dishType === 'flat') {
    const ax = Math.min(1, Math.abs(nx));
    const az = Math.min(1, Math.abs(nz));
    drop = p.dishDepth * Math.max(0, 1 - (ax * ax + az * az));
  } else {
    const r2 = nx * nx + nz * nz;
    const normR = Math.min(1.0, Math.sqrt(r2 * 0.92));
    const d1 = p.dishDepth * Math.pow(Math.max(0, 1 - normR * normR), p.dishPow * 0.55);
    const d2 = p.dishDepth * Math.max(0, 1 - Math.pow(Math.min(1, Math.hypot(nx, nz)), p.dishPow));
    drop = d2 * 0.72 + d1 * 0.28;
  }

  return { y: baseY - drop, drop };
}

/** Highest point across the typing rows, or of the spacebar itself when `focusRow` is 5 */
export function getProfilePeak(p: KeycapProfile, focusRow = 0): {
  rowIdx: number;
  height: number;
  rimZ: number;
} {
  const halfTD = p.topD * 0.5;

  if (focusRow === 5) {
    // Crest of the tilted arch: maximum of the convex branch of evalTopSurface above
    const arch = getSpacebarArch(p);
    const slope = Math.tan((p.angles[5] * Math.PI) / 180);
    const z = Math.max(-halfTD, Math.min(halfTD, (-slope * halfTD * halfTD) / (2 * arch)));
    const nz = z / halfTD;
    return { rowIdx: 5, height: p.heights[5] - z * slope + arch * (1 - nz * nz), rimZ: z };
  }

  let bestRow = 0;
  let bestH = -Infinity;
  let bestRimZ = p.topZOff;

  for (let i = 0; i < 5; i++) {
    const angRad = (p.angles[i] * Math.PI) / 180;
    const frontH = p.heights[i] - halfTD * Math.tan(angRad);
    const rearH = p.heights[i] + halfTD * Math.tan(angRad);
    const rowPeak = Math.max(frontH, rearH);
    if (rowPeak > bestH) {
      bestH = rowPeak;
      bestRow = i;
      bestRimZ = (rearH >= frontH ? -halfTD : halfTD) + p.topZOff;
    }
  }

  return { rowIdx: bestRow, height: bestH, rimZ: bestRimZ };
}

export function getProfileRowMetrics(
  p: KeycapProfile,
  rowIdx: number,
  tiltDeg: number
): ProfileRowMetrics {
  const safeRow = Math.max(0, Math.min(5, rowIdx));
  const isSpace = safeRow === 5;
  const rowH = p.heights[safeRow];
  const peakH = getProfilePeak(p, safeRow).height;
  const topAngle = p.angles[safeRow];
  const angRad = (topAngle * Math.PI) / 180;
  const halfTD = p.topD * 0.5;
  const zOff = isSpace ? 0 : p.topZOff;

  // Front (+Z) and rear (-Z) lip heights at top rim
  const frontH = rowH - halfTD * Math.tan(angRad);
  const rearH = rowH + halfTD * Math.tan(angRad);
  const heightDiff = rearH - frontH;

  // Average outer wall slopes from vertical (degrees), base edge to where the bevel begins
  const wall = getWallTop(p);
  const surface = (x: number, dz: number) =>
    evalTopSurface(x, zOff + dz, p, rowH, angRad, isSpace).y;
  const contactH = surface(0, 0);
  const sideWallH = surface(p.topW / 2, 0) - wall.drop;
  const frontWallH = surface(0, halfTD) - wall.drop;
  const rearWallH = surface(0, -halfTD) - wall.drop;
  const wallAngle = (run: number, wallH: number) =>
    (Math.atan2(run, wallH) * 180) / Math.PI;
  const sideAngle = wallAngle(p.baseW * 0.5 - wall.hw, sideWallH);
  const frontWallAngle = wallAngle(p.baseD * 0.5 - (wall.hd + zOff), frontWallH);
  const rearWallAngle = wallAngle(p.baseD * 0.5 - (wall.hd - zOff), rearWallH);

  return {
    contactH, sideWallH, frontWallH, rearWallH,
    rowH: getRowCenterHeight(p, safeRow),
    peakH,
    frontH,
    rearH,
    heightDiff,
    dishDepth: isSpace ? 0 : p.dishDepth,
    topAngle,
    deskAngle: topAngle + tiltDeg,
    sideAngle,
    frontWallAngle,
    rearWallAngle,
    topW: p.topW,
    wallThick: p.wallThick,
  };
}

export function formatSpecValue(id: SpecColumnId, m: ProfileRowMetrics, p?: KeycapProfile): string {
  switch (id) {
    case 'contactH':
    case 'rowH':
      return m[id].toFixed(1);
    case 'peakH':
      return m.peakH.toFixed(1);
    case 'frontH':
      return m.frontH.toFixed(1);
    case 'rearH':
      return m.rearH.toFixed(1);
    case 'heightDiff':
      return `${m.heightDiff > 0.04 ? '+' : ''}${m.heightDiff.toFixed(1)}`;
    case 'dishDepth':
      return m.dishDepth.toFixed(2);
    case 'topAngle':
      return `${m.topAngle > 0.04 ? '+' : ''}${m.topAngle.toFixed(1)}°`;
    case 'deskAngle':
      return `${m.deskAngle > 0.04 ? '+' : ''}${m.deskAngle.toFixed(1)}°`;
    case 'sideAngle':
      return `${m.sideAngle.toFixed(1)}°`;
    case 'frontWallAngle':
      return `${m.frontWallAngle.toFixed(1)}°`;
    case 'rearWallAngle':
      return `${m.rearWallAngle.toFixed(1)}°`;
    case 'topW':
      return m.topW.toFixed(1);
    case 'wallThick':
      return m.wallThick.toFixed(1);
    case 'availability':
      return p ? p.availability : '—';
    case 'sculpt': {
      if (!p) return '—';
      const dish = p.dishType === 'cylindrical' ? 'Cyl' : p.dishType === 'flat' ? 'Flat' : 'Sph';
      return `${dish} · ${p.isUniform ? 'Uniform' : p.sculptLabel}`;
    }
  }
}

export function getSpecNumericValue(id: SpecColumnId, m: ProfileRowMetrics): number | null {
  switch (id) {
    case 'contactH':
    case 'rowH':
      return m[id];
    case 'peakH':
      return m.peakH;
    case 'frontH':
      return m.frontH;
    case 'rearH':
      return m.rearH;
    case 'heightDiff':
      return m.heightDiff;
    case 'dishDepth':
      return m.dishDepth;
    case 'topAngle':
      return m.topAngle;
    case 'deskAngle':
      return m.deskAngle;
    case 'sideAngle':
      return m.sideAngle;
    case 'frontWallAngle':
      return m.frontWallAngle;
    case 'rearWallAngle':
      return m.rearWallAngle;
    case 'topW':
      return m.topW;
    case 'wallThick':
      return m.wallThick;
    default:
      return null;
  }
}

export function formatSpecDelta(
  id: SpecColumnId,
  m: ProfileRowMetrics,
  refM: ProfileRowMetrics,
  p?: KeycapProfile
): { text: string; isZero: boolean } {
  const val = getSpecNumericValue(id, m);
  const refVal = getSpecNumericValue(id, refM);
  if (val === null || refVal === null) {
    return { text: formatSpecValue(id, m, p), isZero: false };
  }

  const diff = val - refVal;
  const decimals = id === 'dishDepth' ? 2 : 1;
  const eps = decimals === 2 ? 0.005 : 0.05;
  const suffix =
    id === 'topAngle' ||
    id === 'deskAngle' ||
    id === 'sideAngle' ||
    id === 'frontWallAngle' ||
    id === 'rearWallAngle'
      ? '°'
      : '';

  if (Math.abs(diff) < eps) {
    return { text: `${(0).toFixed(decimals)}${suffix}`, isZero: true };
  }

  const sign = diff > 0 ? '+' : '−';
  return {
    text: `${sign}${Math.abs(diff).toFixed(decimals)}${suffix}`,
    isZero: false,
  };
}

export function getAngleBoardLabel(angle: number): string {
  const match = KEYBOARD_ANGLE_PRESETS.find((p) => Math.abs(p.angle - angle) < 0.06);
  if (match) return match.boards;
  if (angle < 0) return 'Negative ergonomic tilt';
  if (angle < 3) return 'Nearly flat profile';
  if (angle < 5.6) return 'Gentle low-mid tilt';
  if (angle < 6.8) return 'Custom mid-angle range';
  if (angle < 8.5) return 'High typing inclination';
  return 'Steep vintage inclination';
}
