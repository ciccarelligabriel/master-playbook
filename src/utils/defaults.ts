import type {
  BallPlacement,
  DefenseFront,
  DefensePlayer,
  DefenseShellPreset,
  FormationFamily,
  FormationPlayerSlot,
  MotionType,
  PlayAssignments,
  PlayCategory,
  PlayDocument,
  PlayFormationDetails,
  PlayMetadata,
  PlayMotionDetails,
  PlayPlayer,
  PlayProtectionDetails,
  PlayRunDetails,
  PlaybookConfig,
  RunOptionConcept,
  RunScheme,
} from '../types/playbook';
import { getBallX, roundYard } from './fieldGeometry';

export const ROUTE_COLOR_SWATCHES = [
  { label: 'Primary (Crimson)', color: '#B91C1C' },
  { label: 'Base (Navy)', color: '#0F223D' },
  { label: 'Motion (Slate)', color: '#64748B' },
  { label: 'Alert (Green)', color: '#15803D' },
] as const;

export const PLAYER_COLOR_SWATCHES = [
  '#0F223D',
  '#B91C1C',
  '#15803D',
  '#1D4ED8',
  '#475569',
  '#D97706',
] as const;

export const ZONE_COLOR_SWATCHES = [
  { label: 'Navy Tint', fill: '#0F223D', stroke: '#0F223D' },
  { label: 'Crimson Tint', fill: '#B91C1C', stroke: '#B91C1C' },
  { label: 'Amber Tint', fill: '#D97706', stroke: '#B45309' },
  { label: 'Green Tint', fill: '#15803D', stroke: '#15803D' },
] as const;

export function createDefaultConfig(): PlaybookConfig {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    activeBrandId: 'default-studio',
    brands: [
      {
        id: 'default-studio',
        name: 'Default Studio',
        primaryColor: '#0F223D',
        accentColor: '#B91C1C',
        slideBgColor: '#F3F4F6',
      },
    ],
    editorDefaults: {
      gridSnap: true,
      snapStepYards: 0.5,
      fieldView: 'open',
      ballPlacement: 'middle',
    },
    updatedAt: now,
  };
}

/**
 * Standard 12-man Canadian spread alignment (3x2 balanced around ballX)
 */
export const DEFAULT_OFFENSE_SLOTS: FormationPlayerSlot[] = [
  // 5 Offensive Linemen (squares)
  {
    roleKey: 'LT',
    label: 'LT',
    dxFromBall: -4,
    y: -0.9,
    shape: 'square',
    fill: '#FFFFFF',
    stroke: '#0F223D',
    textColor: '#0F223D',
  },
  {
    roleKey: 'LG',
    label: 'LG',
    dxFromBall: -2,
    y: -0.9,
    shape: 'square',
    fill: '#FFFFFF',
    stroke: '#0F223D',
    textColor: '#0F223D',
  },
  {
    roleKey: 'C',
    label: 'C',
    dxFromBall: 0,
    y: -0.8,
    shape: 'square',
    fill: '#0F223D',
    stroke: '#0F223D',
    textColor: '#FFFFFF',
  },
  {
    roleKey: 'RG',
    label: 'RG',
    dxFromBall: 2,
    y: -0.9,
    shape: 'square',
    fill: '#FFFFFF',
    stroke: '#0F223D',
    textColor: '#0F223D',
  },
  {
    roleKey: 'RT',
    label: 'RT',
    dxFromBall: 4,
    y: -0.9,
    shape: 'square',
    fill: '#FFFFFF',
    stroke: '#0F223D',
    textColor: '#0F223D',
  },
  // Backfield (2)
  {
    roleKey: 'QB',
    label: 'QB',
    dxFromBall: 0,
    y: -5,
    shape: 'circle',
    fill: '#0F223D',
    stroke: '#0F223D',
    textColor: '#FFFFFF',
  },
  {
    roleKey: 'RB',
    label: 'RB',
    dxFromBall: -2.5,
    y: -5.5,
    shape: 'circle',
    fill: '#FFFFFF',
    stroke: '#0F223D',
    textColor: '#0F223D',
  },
  // 5 Canadian Receivers (W, F, H, Slot, Z)
  {
    roleKey: 'W',
    label: 'W',
    dxFromBall: -20,
    y: -0.9,
    shape: 'circle',
    fill: '#FFFFFF',
    stroke: '#0F223D',
    textColor: '#0F223D',
  },
  {
    roleKey: 'F',
    label: 'F',
    dxFromBall: -12,
    y: -2.2,
    shape: 'circle',
    fill: '#FFFFFF',
    stroke: '#0F223D',
    textColor: '#0F223D',
  },
  {
    roleKey: 'H',
    label: 'H',
    dxFromBall: 9.5,
    y: -2.2,
    shape: 'circle',
    fill: '#FFFFFF',
    stroke: '#0F223D',
    textColor: '#0F223D',
  },
  {
    roleKey: 'Slot',
    label: 'Slot',
    dxFromBall: 16,
    y: -2.2,
    shape: 'circle',
    fill: '#FFFFFF',
    stroke: '#0F223D',
    textColor: '#0F223D',
  },
  {
    roleKey: 'Z',
    label: 'Z',
    dxFromBall: 23.5,
    y: -0.9,
    shape: 'circle',
    fill: '#FFFFFF',
    stroke: '#0F223D',
    textColor: '#0F223D',
  },
];

export interface BuiltInFormationPreset {
  id: string;
  name: string;
  slots: FormationPlayerSlot[];
}

function makePresetSlots(
  overrides: Record<string, { dxFromBall: number; y: number }>,
): FormationPlayerSlot[] {
  return DEFAULT_OFFENSE_SLOTS.map((slot) => {
    const next = overrides[slot.roleKey];
    return next ? { ...slot, dxFromBall: next.dxFromBall, y: next.y } : { ...slot };
  });
}

export const BUILT_IN_FORMATION_PRESETS: BuiltInFormationPreset[] = [
  {
    id: 'preset-3x2-spread',
    name: '3x2 Spread (Default)',
    slots: DEFAULT_OFFENSE_SLOTS,
  },
  {
    id: 'preset-3x3-trips',
    name: '3x3 Balanced Trips',
    slots: makePresetSlots({
      RB: { dxFromBall: 0, y: -7 },
      W: { dxFromBall: -22, y: -0.9 },
      F: { dxFromBall: -15, y: -2.2 },
      H: { dxFromBall: -9, y: -2.2 },
      Slot: { dxFromBall: 13, y: -2.2 },
      Z: { dxFromBall: 22, y: -0.9 },
    }),
  },
  {
    id: 'preset-4x2-quads',
    name: '4x2 Quads Right',
    slots: makePresetSlots({
      RB: { dxFromBall: -2.5, y: -5.5 },
      W: { dxFromBall: -19, y: -0.9 },
      F: { dxFromBall: 8.5, y: -2.2 },
      H: { dxFromBall: 13.5, y: -2.2 },
      Slot: { dxFromBall: 18.5, y: -2.2 },
      Z: { dxFromBall: 24, y: -0.9 },
    }),
  },
  {
    id: 'preset-3x2-empty',
    name: '3x2 Empty',
    slots: makePresetSlots({
      RB: { dxFromBall: -9, y: -2.2 },
      W: { dxFromBall: -22, y: -0.9 },
      F: { dxFromBall: -15.5, y: -2.2 },
      H: { dxFromBall: 9.5, y: -2.2 },
      Slot: { dxFromBall: 16, y: -2.2 },
      Z: { dxFromBall: 23.5, y: -0.9 },
    }),
  },
  {
    id: 'preset-21p-pro',
    name: '21P Two-Back Pro',
    slots: makePresetSlots({
      QB: { dxFromBall: 0, y: -4.5 },
      RB: { dxFromBall: 0, y: -7.5 },
      F: { dxFromBall: -3, y: -4.5 },
      H: { dxFromBall: 6, y: -1.6 },
      W: { dxFromBall: -20, y: -0.9 },
      Slot: { dxFromBall: 13, y: -2.2 },
      Z: { dxFromBall: 22, y: -0.9 },
    }),
  },
];

export function instantiateFormationPlayers(
  slots: FormationPlayerSlot[],
  ballPlacement: BallPlacement,
  existingPlayers?: PlayPlayer[],
): PlayPlayer[] {
  const ballX = getBallX(ballPlacement);
  return slots.map((slot, index) => {
    const existingByRole = existingPlayers?.find((p) => p.roleKey === slot.roleKey);
    const id = existingByRole?.id ?? existingPlayers?.[index]?.id ?? `off-${slot.roleKey}`;
    const x = roundYard(Math.min(64, Math.max(1, ballX + slot.dxFromBall)));
    return {
      id,
      roleKey: slot.roleKey,
      label: slot.label,
      x,
      y: slot.y,
      shape: slot.shape,
      fill: slot.fill,
      stroke: slot.stroke,
      textColor: slot.textColor,
    };
  });
}

export function createDefaultOffense(ballPlacement: BallPlacement): PlayPlayer[] {
  return instantiateFormationPlayers(DEFAULT_OFFENSE_SLOTS, ballPlacement);
}

/**
 * Generates an authentic 12-man Canadian defense (4-3 or 3-4 front + Field/Boundary DBs).
 * Field side defaults to screen-right when ball is on left/middle, and screen-left when ball is on right hash.
 */
export function createDefensePreset(
  front: DefenseFront,
  shell: DefenseShellPreset,
  ballPlacement: BallPlacement,
): DefensePlayer[] {
  const ballX = getBallX(ballPlacement);
  const fieldDir = ballPlacement === 'right' ? -1 : 1; // +1 means Field is right, -1 means Field is left
  const clampX = (dx: number) => roundYard(Math.min(64, Math.max(1, ballX + dx)));

  // Defensive line + linebackers (Canadian 1-yard neutral zone means DL sit at y >= 1.6)
  const frontPlayers: DefensePlayer[] =
    front === '4-3'
      ? [
          { id: 'def-de1', label: 'DE', x: clampX(-5.2), y: 1.8, group: 'dl' },
          { id: 'def-dt1', label: 'DT', x: clampX(-1.5), y: 1.8, group: 'dl' },
          { id: 'def-dt2', label: 'DT', x: clampX(1.5), y: 1.8, group: 'dl' },
          { id: 'def-de2', label: 'DE', x: clampX(5.2), y: 1.8, group: 'dl' },
          { id: 'def-will', label: 'W', x: clampX(-4.5 * fieldDir), y: 4.8, group: 'lb' },
          { id: 'def-mike', label: 'M', x: clampX(0.5 * fieldDir), y: 4.8, group: 'lb' },
          { id: 'def-sam', label: 'S', x: clampX(8.5 * fieldDir), y: 4.6, group: 'lb' },
        ]
      : [
          { id: 'def-de1', label: 'DE', x: clampX(-3.8), y: 1.8, group: 'dl' },
          { id: 'def-ng', label: 'NG', x: clampX(0), y: 1.8, group: 'dl' },
          { id: 'def-de2', label: 'DE', x: clampX(3.8), y: 1.8, group: 'dl' },
          { id: 'def-rush', label: 'R', x: clampX(-6.5 * fieldDir), y: 3.4, group: 'lb' },
          { id: 'def-will', label: 'W', x: clampX(-2.2 * fieldDir), y: 4.8, group: 'lb' },
          { id: 'def-mike', label: 'M', x: clampX(2.2 * fieldDir), y: 4.8, group: 'lb' },
          { id: 'def-sam', label: 'S', x: clampX(9 * fieldDir), y: 4.6, group: 'lb' },
        ];

  // Secondary (5 DBs in Canadian 12-man football: FC, FH, FS, BH, BC)
  let secondary: DefensePlayer[];
  if (shell === 'cover2') {
    secondary = [
      { id: 'def-bc', label: 'BC', x: clampX(-19 * fieldDir), y: 5.5, group: 'db' },
      { id: 'def-bh', label: 'BH', x: clampX(-10 * fieldDir), y: 11.5, group: 'db' },
      { id: 'def-fs', label: 'FS', x: clampX(1 * fieldDir), y: 12.5, group: 'db' },
      { id: 'def-fh', label: 'FH', x: clampX(14 * fieldDir), y: 9.5, group: 'db' },
      { id: 'def-fc', label: 'FC', x: clampX(22 * fieldDir), y: 6.0, group: 'db' },
    ];
  } else if (shell === 'manfree') {
    secondary = [
      { id: 'def-bc', label: 'BC', x: clampX(-19 * fieldDir), y: 3.5, group: 'db' },
      { id: 'def-bh', label: 'BH', x: clampX(-12 * fieldDir), y: 4.5, group: 'db' },
      { id: 'def-fs', label: 'FS', x: clampX(0), y: 13.0, group: 'db' },
      { id: 'def-fh', label: 'FH', x: clampX(15 * fieldDir), y: 4.5, group: 'db' },
      { id: 'def-fc', label: 'FC', x: clampX(22.5 * fieldDir), y: 3.5, group: 'db' },
    ];
  } else {
    // Cover 3 / 1-High
    secondary = [
      { id: 'def-bc', label: 'BC', x: clampX(-19 * fieldDir), y: 7.5, group: 'db' },
      { id: 'def-bh', label: 'BH', x: clampX(-11 * fieldDir), y: 6.2, group: 'db' },
      { id: 'def-fs', label: 'FS', x: clampX(0), y: 12.5, group: 'db' },
      { id: 'def-fh', label: 'FH', x: clampX(15 * fieldDir), y: 6.2, group: 'db' },
      { id: 'def-fc', label: 'FC', x: clampX(22.5 * fieldDir), y: 7.5, group: 'db' },
    ];
  }

  return [...frontPlayers, ...secondary];
}

export function createDefaultRunDetails(): PlayRunDetails {
  return {
    aimingPoint: '',
    blockingRule: '',
    rbTrack: '',
    readKey: '',
  };
}

export function createDefaultFormationDetails(): PlayFormationDetails {
  return {
    strengthCall: '',
    alignmentRules: '',
    hashAdjustments: '',
    stressPoints: '',
  };
}

export function createDefaultMotionDetails(): PlayMotionDetails {
  return {
    motionPlayer: '',
    timingCue: '',
    manZoneTell: '',
    leverageGoal: '',
  };
}

export function createDefaultProtectionDetails(): PlayProtectionDetails {
  return {
    slideDirection: '',
    manSideRules: '',
    hotSightRules: '',
    blitzAdjustments: '',
  };
}

export function getPlayCategory(
  metadata: Pick<PlayMetadata, 'playCategory' | 'tempoBucket'>,
): PlayCategory {
  return metadata.playCategory ?? (metadata.tempoBucket === 'Run' ? 'Run' : 'Pass');
}

export function getShortRunScheme(scheme?: RunScheme): string {
  switch (scheme) {
    case 'Inside Zone (IZ)':
      return 'IZ';
    case 'Outside Zone (OZ)':
      return 'OZ';
    case 'Gap Scheme (Gap)':
      return 'Gap';
    default:
      return 'Run';
  }
}

export function getShortFormationFamily(family?: FormationFamily): string {
  switch (family) {
    case 'Balanced (2x2 / 3x2)':
      return 'Balanced';
    case 'Trips (3x1 / 3x3)':
      return 'Trips';
    case 'Quads (4x1 / 4x2)':
      return 'Quads';
    case 'Empty':
      return 'Empty';
    case 'Heavy / 2-Back':
      return 'Heavy';
    case 'Bunch / Stack':
      return 'Bunch';
    default:
      return 'Formation';
  }
}

export function getShortMotionType(motion?: MotionType): string {
  switch (motion) {
    case 'Waggle (Forward)':
      return 'Waggle';
    case 'Jet / Fly':
      return 'Jet / Fly';
    case 'Orbit / Swing':
      return 'Orbit';
    case 'Across / Short':
      return 'Across';
    case 'Trade / Shift':
      return 'Shift';
    case 'Return / Yo-Yo':
      return 'Return';
    default:
      return 'Motion';
  }
}

export function isRunOptionPlay(option?: RunOptionConcept): boolean {
  return Boolean(option && option !== 'None (Base Run)');
}

/**
 * Resolves the display label for a positional assignment row using the current
 * canvas player's custom label (matched by stable `roleKey`) when renamed.
 */
export function resolveAssignmentRoleLabel(
  roleKey: keyof PlayAssignments,
  offense: readonly PlayPlayer[] | undefined,
  defaultLabel: string,
  options?: { uppercase?: boolean; preferCustomOnly?: boolean },
): string {
  if (roleKey === 'OL') return defaultLabel;
  const matched = offense?.find((p) => p.roleKey === roleKey);
  const custom = matched?.label.trim();
  if (!custom) return defaultLabel;
  if (options?.uppercase) return custom.toUpperCase();
  if (options?.preferCustomOnly) {
    return custom !== roleKey ? custom : defaultLabel;
  }
  return custom;
}

export function createNewPlay(
  defaults?: Partial<PlaybookConfig['editorDefaults']>,
): PlayDocument {
  const now = new Date().toISOString();
  const ballPlacement: BallPlacement = defaults?.ballPlacement ?? 'middle';
  const fieldView = defaults?.fieldView ?? 'open';
  const gridSnap = defaults?.gridSnap ?? true;
  const snapStepYards = defaults?.snapStepYards ?? 0.5;

  return {
    schemaVersion: 1,
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
    metadata: {
      name: 'Untitled Play',
      family: '',
      formationName: '3x2 Spread',
      playCategory: 'Pass',
      tempoBucket: 'Quick',
      runScheme: 'Inside Zone (IZ)',
      runOption: 'None (Base Run)',
      runDetails: createDefaultRunDetails(),
      tier: 'Tier 1 (Foundation)',
      personnel: '10P',
      routeStructure: '3x2',
      protection: 'Half-Slide (Boundary Default)',
      readFilter: 'Split-Field (Numbers/H.B.R.)',
      direction: 'Base (Field)',
      protectionCall: '',
      acts: {
        advantage: '',
        concept: '',
        thirdFix: '',
        scramble: '',
      },
      assignments: {
        OL: '',
        RB: '',
        W: '',
        Z: '',
        Slot: '',
        H: '',
        F: '',
      },
      coachingPoints: '',
    },
    canvas: {
      fieldView,
      ballPlacement,
      gridSnap,
      snapStepYards,
      showDefense: false,
      includeDefenseInExport: false,
      defenseFront: '4-3',
      defensePreset: 'cover3',
      offense: createDefaultOffense(ballPlacement),
      defense: createDefensePreset('4-3', 'cover3', ballPlacement),
      routes: [],
      zones: [],
      annotations: [],
    },
  };
}
