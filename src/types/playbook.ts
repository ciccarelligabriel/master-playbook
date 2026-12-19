export const PLAY_CATEGORIES = [
  'Pass',
  'Run',
  'Formation',
  'Motion',
  'Pass Protection',
] as const;
export type PlayCategory = (typeof PLAY_CATEGORIES)[number];

export const FORMATION_FAMILIES = [
  'Balanced (2x2 / 3x2)',
  'Trips (3x1 / 3x3)',
  'Quads (4x1 / 4x2)',
  'Empty',
  'Heavy / 2-Back',
  'Bunch / Stack',
] as const;
export type FormationFamily = (typeof FORMATION_FAMILIES)[number];

export const MOTION_TYPES = [
  'Waggle (Forward)',
  'Jet / Fly',
  'Orbit / Swing',
  'Across / Short',
  'Trade / Shift',
  'Return / Yo-Yo',
] as const;
export type MotionType = (typeof MOTION_TYPES)[number];

export const PASS_TEMPO_BUCKETS = [
  'Quick',
  'Intermediate',
  'Deep',
  'Screen',
  'RPO',
] as const;
export type PassTempoBucket = (typeof PASS_TEMPO_BUCKETS)[number];

export const TEMPO_BUCKETS = [
  'Run',
  'Quick',
  'Intermediate',
  'Deep',
  'Screen',
  'RPO',
] as const;
export type TempoBucket = (typeof TEMPO_BUCKETS)[number];

export const RUN_SCHEMES = [
  'Inside Zone (IZ)',
  'Outside Zone (OZ)',
  'Gap Scheme (Gap)',
] as const;
export type RunScheme = (typeof RUN_SCHEMES)[number];

export const RUN_OPTION_CONCEPTS = [
  'None (Base Run)',
  'Zone Read',
  'Triple Option',
  'Speed / Pitch Option',
  'RPO / Gift Tag',
  'Bash / Counter Read',
] as const;
export type RunOptionConcept = (typeof RUN_OPTION_CONCEPTS)[number];

export const ACTIVE_RUN_OPTION_FILTERS = [
  'Zone Read',
  'Triple Option',
  'Speed / Pitch Option',
  'RPO / Gift Tag',
  'Bash / Counter Read',
] as const;
export type ActiveRunOptionFilter = (typeof ACTIVE_RUN_OPTION_FILTERS)[number];

export interface PlayRunDetails {
  aimingPoint: string;
  blockingRule: string;
  rbTrack: string;
  readKey: string;
}

export interface PlayFormationDetails {
  strengthCall: string;
  alignmentRules: string;
  hashAdjustments: string;
  stressPoints: string;
}

export interface PlayMotionDetails {
  motionPlayer: string;
  timingCue: string;
  manZoneTell: string;
  leverageGoal: string;
}

export interface PlayProtectionDetails {
  slideDirection: string;
  manSideRules: string;
  hotSightRules: string;
  blitzAdjustments: string;
}

export const TIERS = [
  'Tier 1 (Foundation)',
  'Tier 2 (Expansion)',
] as const;
export type Tier = (typeof TIERS)[number];

export const PERSONNEL_OPTIONS = [
  '11P',
  '10P',
  '21P',
  '20P',
  '12P',
  '31P',
  '22P',
] as const;
export type Personnel = (typeof PERSONNEL_OPTIONS)[number];

export const ROUTE_STRUCTURES = [
  '3x3',
  '3x2',
  '2x3',
  '4x2',
  '4x1',
  '1x4',
] as const;
export type RouteStructure = (typeof ROUTE_STRUCTURES)[number];

export const PROTECTIONS = [
  '5-Man',
  '6-Man',
  '7-Man',
  'Half-Slide (Boundary Default)',
  'Flip Slide',
  'Full-Slide',
  'Play-Action / Boot',
] as const;
export type Protection = (typeof PROTECTIONS)[number];

export const READ_FILTERS = [
  'Split-Field (Numbers/H.B.R.)',
  'Split-Field (Man/Zone)',
  'Split-Field (Shell)',
  'Pure Progression',
  'Isolation',
] as const;
export type ReadFilter = (typeof READ_FILTERS)[number];

export const DIRECTIONS = [
  'Base (Field)',
  'Flip (Boundary)',
] as const;
export type Direction = (typeof DIRECTIONS)[number];

export type FieldView = 'open' | 'midfield55' | 'redzone' | 'goalline';
export type BallPlacement = 'left' | 'middle' | 'right';
export type DefenseFront = '4-3' | '3-4';
export type DefenseShellPreset = 'cover3' | 'cover2' | 'manfree';

export type RouteLineType = 'straight' | 'curved' | 'waggle' | 'block';
export type RouteSegmentStyle = 'solid' | 'curved' | 'waggle' | 'dashed';
export type WaggleStyle = 'zigzag' | 'dashed';
export type LineEnding = 'arrow' | 't-cap' | 'dot' | 'none';

export type CanvasTool =
  | 'select'
  | 'straight'
  | 'curved'
  | 'waggle'
  | 'block'
  | 'text'
  | 'zone';

export interface PlayPlayer {
  id: string;
  roleKey: string;
  label: string;
  x: number;
  y: number;
  shape: 'square' | 'circle';
  fill: string;
  stroke: string;
  textColor: string;
}

export interface DefensePlayer {
  id: string;
  label: string;
  x: number;
  y: number;
  group: 'dl' | 'lb' | 'db';
}

export interface RoutePoint {
  x: number;
  y: number;
}

export interface RouteParentAnchor {
  routeId: string;
  segmentIndex: number;
  t: number;
}

export interface PlayRoute {
  id: string;
  playerId?: string;
  parentRouteId?: string;
  parentAnchor?: RouteParentAnchor;
  lineType: RouteLineType;
  waggleStyle?: WaggleStyle;
  segmentStyles?: RouteSegmentStyle[];
  ending: LineEnding;
  color: string;
  strokeWidth: number;
  points: RoutePoint[];
}

export interface PlayZone {
  id: string;
  shape: 'oval' | 'rect';
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
  stroke: string;
  opacity: number;
  label?: string;
}

export interface PlayAnnotation {
  id: string;
  text: string;
  x: number;
  y: number;
  color: string;
  fontSize: number;
}

export interface PlayActs {
  advantage: string;
  concept: string;
  thirdFix: string;
  scramble: string;
}

export interface PlayAssignments {
  OL: string;
  RB: string;
  W: string;
  Z: string;
  Slot: string;
  H: string;
  F: string;
}

export interface PlayMetadata {
  name: string;
  family: string;
  formationName: string;
  playCategory?: PlayCategory;
  tempoBucket: TempoBucket;
  runScheme?: RunScheme;
  runOption?: RunOptionConcept;
  runDetails?: PlayRunDetails;
  formationFamily?: FormationFamily;
  motionType?: MotionType;
  formationDetails?: PlayFormationDetails;
  motionDetails?: PlayMotionDetails;
  protectionDetails?: PlayProtectionDetails;
  tier: Tier;
  personnel: Personnel;
  routeStructure: RouteStructure;
  protection: Protection;
  readFilter: ReadFilter;
  direction: Direction;
  protectionCall: string;
  acts: PlayActs;
  assignments: PlayAssignments;
  coachingPoints: string;
}

export interface PlayCanvasState {
  fieldView: FieldView;
  ballPlacement: BallPlacement;
  gridSnap: boolean;
  snapStepYards: 0.5 | 1;
  showDefense: boolean;
  includeDefenseInExport: boolean;
  defenseFront: DefenseFront;
  defensePreset: DefenseShellPreset;
  offense: PlayPlayer[];
  defense: DefensePlayer[];
  routes: PlayRoute[];
  zones: PlayZone[];
  annotations: PlayAnnotation[];
}

export interface PlayDocument {
  schemaVersion: 1;
  id: string;
  createdAt: string;
  updatedAt: string;
  metadata: PlayMetadata;
  canvas: PlayCanvasState;
}

export interface FormationPlayerSlot {
  roleKey: string;
  label: string;
  dxFromBall: number;
  y: number;
  shape: 'square' | 'circle';
  fill: string;
  stroke: string;
  textColor: string;
}

export interface FormationTemplate {
  schemaVersion: 1;
  id: string;
  name: string;
  personnel?: Personnel;
  routeStructure?: RouteStructure;
  players: FormationPlayerSlot[];
  createdAt: string;
}

export interface BrandProfile {
  id: string;
  name: string;
  logoFileName?: string;
  primaryColor: string;
  accentColor: string;
  slideBgColor: string;
}

export interface InstallSlideCover {
  id: string;
  type: 'cover';
  title: string;
  teamLevel: string;
  subtitle: string;
}

export interface InstallSlideSectionDivider {
  id: string;
  type: 'section-divider';
  title: string;
  subtitle: string;
}

export interface InstallSlideConceptIntro {
  id: string;
  type: 'concept-intro';
  title: string;
  subtitle: string;
  badge?: string;
  overview: string;
  bulletPoints: string[];
  calloutTitle?: string;
  calloutBody?: string;
}

export interface InstallSlideTwoColumnNotes {
  id: string;
  type: 'two-column-notes';
  title: string;
  subtitle: string;
  leftHeading: string;
  leftBody: string;
  rightHeading: string;
  rightBody: string;
  footerNote?: string;
}

export interface InstallSlideDiagramNotes {
  id: string;
  type: 'diagram-notes';
  playId: string;
  title: string;
  subtitle: string;
  notesHeading: string;
  bodyText: string;
  highlightBox?: string;
}

export interface InstallSlidePlayCard {
  id: string;
  type: 'play-card';
  playId: string;
  titleOverride?: string;
}

export interface InstallSlidePlayComparison {
  id: string;
  type: 'play-comparison';
  title: string;
  subtitle: string;
  leftPlayId: string;
  leftCaption: string;
  rightPlayId: string;
  rightCaption: string;
  comparisonNotes: string;
}

export type PlayGridLayout = '2x2' | '3x2';

export interface InstallSlidePlayGrid {
  id: string;
  type: 'play-grid';
  title: string;
  subtitle?: string;
  gridLayout: PlayGridLayout;
  playIds: string[];
}

export type InstallSlide =
  | InstallSlideCover
  | InstallSlideSectionDivider
  | InstallSlideConceptIntro
  | InstallSlideTwoColumnNotes
  | InstallSlideDiagramNotes
  | InstallSlidePlayCard
  | InstallSlidePlayComparison
  | InstallSlidePlayGrid;

export interface InstallManifest {
  schemaVersion: 1;
  id: string;
  title: string;
  teamLevel: string;
  brandId: string;
  seasonDate: string;
  presentationId?: string;
  slides: InstallSlide[];
  createdAt: string;
  updatedAt: string;
}

export interface PlaybookConfig {
  schemaVersion: 1;
  activeBrandId: string;
  brands: BrandProfile[];
  googleOAuthClientId?: string;
  editorDefaults: {
    gridSnap: boolean;
    snapStepYards: 0.5 | 1;
    fieldView: FieldView;
    ballPlacement: BallPlacement;
  };
  updatedAt: string;
}

export interface FilterState {
  search: string;
  playCategory: PlayCategory[];
  runScheme: RunScheme[];
  runOption: ActiveRunOptionFilter[];
  formationFamily: FormationFamily[];
  motionType: MotionType[];
  tempoBucket: TempoBucket[];
  tier: Tier[];
  personnel: Personnel[];
  routeStructure: RouteStructure[];
  protection: Protection[];
  readFilter: ReadFilter[];
  direction: Direction[];
}
