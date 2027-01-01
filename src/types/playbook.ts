export const PLAY_CATEGORIES = [
  'Pass',
  'Run',
  'Formation',
  'Motion',
  'Pass Protection',
] as const;
export type PlayCategory = (typeof PLAY_CATEGORIES)[number];

export const DEFAULT_MOTION_TYPES = [
  'Waggle (Forward)',
  'Jet / Fly',
  'Orbit / Swing',
  'Across / Short',
  'Trade / Shift',
  'Return / Yo-Yo',
] as const;
export type MotionType = string;

export const DEFAULT_PASS_TEMPO_BUCKETS = [
  'Quick',
  'Intermediate',
  'Deep',
  'Screen',
  'RPO',
] as const;
export type PassTempoBucket = string;

export const TEMPO_BUCKETS = [
  'Run',
  'Quick',
  'Intermediate',
  'Deep',
  'Screen',
  'RPO',
] as const;
export type TempoBucket = string;

export const DEFAULT_RUN_SCHEMES = [
  'Inside Zone (IZ)',
  'Outside Zone (OZ)',
  'Gap Scheme (Gap)',
] as const;
export type RunScheme = string;

export const DEFAULT_RUN_OPTION_CONCEPTS = [
  'Zone Read',
  'Triple Option',
  'Speed / Pitch Option',
  'RPO / Gift Tag',
  'Bash / Counter Read',
] as const;
export type RunOptionConcept = string;
export type ActiveRunOptionFilter = string;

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

export const DEFAULT_PERSONNEL_OPTIONS = [
  '11P',
  '10P',
  '21P',
  '20P',
  '12P',
  '31P',
  '22P',
] as const;
export type Personnel = string;

export const DEFAULT_ROUTE_STRUCTURES = [
  '3x3',
  '3x2',
  '2x3',
  '4x2',
  '4x1',
  '1x4',
] as const;
export type RouteStructure = string;

export const DEFAULT_PROTECTIONS = [
  '5-Man',
  '6-Man',
  '7-Man',
  'Half-Slide (Boundary Default)',
  'Flip Slide',
  'Full-Slide',
  'Play-Action / Boot',
] as const;
export type Protection = string;

export const DEFAULT_READ_FILTERS = [
  'Split-Field (Numbers/H.B.R.)',
  'Split-Field (Man/Zone)',
  'Split-Field (Shell)',
  'Pure Progression',
  'Isolation',
] as const;
export type ReadFilter = string;

export const DEFAULT_DIRECTIONS = [
  'Base (Field)',
  'Flip (Boundary)',
] as const;
export type Direction = string;

export const DEFAULT_INSTALL_TOPICS = [
  'Formations & Motions',
  'Run Game',
  'Pass Game',
  'Pass Protection',
  'RPO & Screen',
  'Red Zone / Goal Line',
] as const;

export type EditableFilterGroupKey =
  | 'runSchemes'
  | 'runOptions'
  | 'motionTypes'
  | 'passTempos'
  | 'readFilters'
  | 'routeStructures'
  | 'protections'
  | 'personnel'
  | 'directions'
  | 'formationTags'
  | 'conceptTags'
  | 'installTeams'
  | 'installTopics';

export interface FilterOptionsConfig {
  runSchemes: string[];
  runOptions: string[];
  motionTypes: string[];
  passTempos: string[];
  readFilters: string[];
  routeStructures: string[];
  protections: string[];
  personnel: string[];
  directions: string[];
  formationTags: string[];
  conceptTags: string[];
  installTeams: string[];
  installTopics: string[];
}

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
  shape?: 'circle' | 'square';
  fill?: string;
  stroke?: string;
  textColor?: string;
}

export interface DefensePlayerSlot {
  id: string;
  label: string;
  dxFromBall: number;
  y: number;
  group: 'dl' | 'lb' | 'db';
  shape?: 'circle' | 'square';
  fill?: string;
  stroke?: string;
  textColor?: string;
}

export interface DefenseTemplate {
  schemaVersion: 1;
  id: string;
  name: string;
  frontLabel?: string;
  shellLabel?: string;
  players: DefensePlayerSlot[];
  createdAt: string;
  updatedAt?: string;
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
  formationId?: string;
  formationName: string;
  playCategory?: PlayCategory;
  tempoBucket: TempoBucket;
  runScheme?: RunScheme;
  runOption?: RunOptionConcept;
  runDetails?: PlayRunDetails;
  /** @deprecated Legacy field kept only so older JSON files load cleanly */
  formationFamily?: string;
  formationTags?: string[];
  conceptTags?: string[];
  motionType?: MotionType;
  formationDetails?: PlayFormationDetails;
  motionDetails?: PlayMotionDetails;
  protectionDetails?: PlayProtectionDetails;
  /** @deprecated Legacy field kept only so older JSON files load cleanly */
  tier?: string;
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
  activeDefenseTemplateId?: string;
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
  formationTags?: string[];
  personnel?: Personnel;
  routeStructure?: RouteStructure;
  strength?: string;
  direction?: Direction;
  alignmentRules?: string;
  hashAdjustments?: string;
  stressPoints?: string;
  players: FormationPlayerSlot[];
  createdAt: string;
  updatedAt?: string;
}

export interface RelativeRoutePoint {
  dx: number;
  dy: number;
}

export interface RelativeRouteSpec {
  points: RelativeRoutePoint[];
  lineType: RouteLineType;
  waggleStyle?: WaggleStyle;
  segmentStyles?: RouteSegmentStyle[];
  ending: LineEnding;
  color?: string;
  strokeWidth?: number;
}

export const TEMPLATE_POSITIONS = [
  'WR',
  'Slot',
  'Wing',
  'FB',
  'RB',
  'QB',
  'OL',
] as const;
export type TemplatePosition = (typeof TEMPLATE_POSITIONS)[number];

export interface RouteTemplate {
  schemaVersion: 1;
  kind: 'route';
  id: string;
  name: string;
  category: string;
  positions?: TemplatePosition[];
  autoMirrorBySide: boolean;
  route: RelativeRouteSpec;
  createdAt: string;
  updatedAt?: string;
}

export interface BlockingPlayerRule {
  roleKey: string;
  label?: string;
  routes: RelativeRouteSpec[];
}

export interface BlockingSchemeTemplate {
  schemaVersion: 1;
  kind: 'blocking';
  id: string;
  name: string;
  schemeType: string;
  rules: BlockingPlayerRule[];
  createdAt: string;
  updatedAt?: string;
}

export type PlayTemplate = RouteTemplate | BlockingSchemeTemplate;

export interface BrandProfile {
  id: string;
  name: string;
  logoFileName?: string;
  primaryColor: string;
  accentColor: string;
  slideBgColor: string;
}

export type SlideThemeVariant = 'brand' | 'light' | 'dark';
export type SlideTextScale = 'compact' | 'normal' | 'large';
export type SlideListStyle = 'bullets' | 'numbered' | 'paragraphs';
export type SlideSplitRatio = 'diagram-wide' | 'balanced' | 'notes-wide';
export type SlideColumnSplit = 'equal' | 'left-wide' | 'right-wide';

export interface SlideStyleOptions {
  themeVariant?: SlideThemeVariant;
  textScale?: SlideTextScale;
  listStyle?: SlideListStyle;
  showBadge?: boolean;
}

export interface InstallSlideCover {
  id: string;
  type: 'cover';
  title: string;
  teamLevel: string;
  subtitle: string;
  headerTagline?: string;
  footerLeft?: string;
  footerRight?: string;
  style?: Pick<SlideStyleOptions, 'themeVariant' | 'textScale'>;
}

export interface InstallSlideSectionDivider {
  id: string;
  type: 'section-divider';
  title: string;
  subtitle: string;
  badge?: string;
  style?: Pick<SlideStyleOptions, 'themeVariant' | 'textScale' | 'showBadge'>;
}

export interface InstallSlideConceptIntro {
  id: string;
  type: 'concept-intro';
  title: string;
  subtitle: string;
  badge?: string;
  overviewHeading?: string;
  overview: string;
  bulletPoints: string[];
  bulletColumns?: 'auto' | 1 | 2;
  calloutTitle?: string;
  calloutBody?: string;
  style?: SlideStyleOptions;
}

export interface InstallSlideTwoColumnNotes {
  id: string;
  type: 'two-column-notes';
  title: string;
  subtitle: string;
  badge?: string;
  introText?: string;
  columnSplit?: SlideColumnSplit;
  leftHeading: string;
  leftBody: string;
  rightHeading: string;
  rightBody: string;
  footerNote?: string;
  style?: SlideStyleOptions;
}

export interface SlideColumnCard {
  tag?: string;
  heading: string;
  body: string;
}

export interface InstallSlideThreeColumnCards {
  id: string;
  type: 'three-column-cards';
  title: string;
  subtitle: string;
  badge?: string;
  introText?: string;
  columns: [SlideColumnCard, SlideColumnCard, SlideColumnCard];
  footerNote?: string;
  style?: SlideStyleOptions;
}

export interface SlideAgendaStep {
  title: string;
  detail: string;
}

export interface InstallSlideAgendaChecklist {
  id: string;
  type: 'agenda-checklist';
  title: string;
  subtitle: string;
  badge?: string;
  leadHeading: string;
  leadBody: string;
  calloutHeading?: string;
  calloutBody?: string;
  stepsHeading: string;
  steps: SlideAgendaStep[];
  style?: SlideStyleOptions;
}

export interface InstallSlideDiagramNotes {
  id: string;
  type: 'diagram-notes';
  playId: string;
  title: string;
  subtitle: string;
  badge?: string;
  introText?: string;
  diagramPosition?: 'left' | 'right';
  splitRatio?: SlideSplitRatio;
  notesHeading: string;
  bodyText: string;
  highlightHeading?: string;
  highlightBox?: string;
  style?: SlideStyleOptions;
}

export interface InstallSlideDiagramSpotlight {
  id: string;
  type: 'diagram-spotlight';
  playId: string;
  title: string;
  subtitle: string;
  badge?: string;
  diagramPosition?: 'top' | 'bottom';
  diagramSize?: 'compact' | 'balanced' | 'tall';
  summaryHeading: string;
  summaryText: string;
  keysHeading: string;
  keysText: string;
  alertHeading?: string;
  alertText?: string;
  style?: SlideStyleOptions;
}

export interface InstallSlideDualDiagramNotes {
  id: string;
  type: 'dual-diagram-notes';
  title: string;
  subtitle: string;
  badge?: string;
  diagramsSide?: 'left' | 'right';
  splitRatio?: SlideSplitRatio;
  topPlayId: string;
  topTitleOverride?: string;
  topCaption: string;
  bottomPlayId: string;
  bottomTitleOverride?: string;
  bottomCaption: string;
  notesHeading: string;
  introText?: string;
  bodyText: string;
  highlightHeading?: string;
  highlightBox?: string;
  style?: SlideStyleOptions;
}

export type TripleDiagramLayout =
  | 'top-row'
  | 'bottom-row'
  | 'left-stack'
  | 'right-stack';

export interface InstallSlideTripleDiagramSlot {
  playId: string;
  titleOverride?: string;
  caption: string;
}

export interface InstallSlideTripleDiagramNotes {
  id: string;
  type: 'triple-diagram-notes';
  title: string;
  subtitle: string;
  badge?: string;
  layout?: TripleDiagramLayout;
  slots: [
    InstallSlideTripleDiagramSlot,
    InstallSlideTripleDiagramSlot,
    InstallSlideTripleDiagramSlot,
  ];
  notesHeading: string;
  introText?: string;
  bodyText: string;
  highlightHeading?: string;
  highlightBox?: string;
  style?: SlideStyleOptions;
}

export interface InstallSlidePlayCard {
  id: string;
  type: 'play-card';
  playId: string;
  titleOverride?: string;
  subtitleOverride?: string;
  badgeOverride?: string;
  panelTitleOverride?: string;
  panelBadgeOverride?: string;
  coachingPointsHeading?: string;
  coachingPointsOverride?: string;
  assignmentsHeading?: string;
  style?: Pick<SlideStyleOptions, 'themeVariant' | 'showBadge'>;
}

export interface InstallSlidePlayComparison {
  id: string;
  type: 'play-comparison';
  title: string;
  subtitle: string;
  badge?: string;
  leftPlayId: string;
  leftTitleOverride?: string;
  leftBadgeOverride?: string;
  leftCaption: string;
  rightPlayId: string;
  rightTitleOverride?: string;
  rightBadgeOverride?: string;
  rightCaption: string;
  notesHeading?: string;
  comparisonNotes: string;
  coachTipHeading?: string;
  coachTip?: string;
  style?: SlideStyleOptions;
}

export type PlayGridLayout = '2x2' | '3x2';

export interface InstallSlidePlayGrid {
  id: string;
  type: 'play-grid';
  title: string;
  subtitle?: string;
  badge?: string;
  gridLayout: PlayGridLayout;
  playIds: string[];
  cardBadgeOverrides?: Record<string, string>;
  notesHeading?: string;
  notesText?: string;
  style?: SlideStyleOptions;
}

export interface InstallSlideTable {
  id: string;
  type: 'table';
  title: string;
  subtitle: string;
  badge?: string;
  introText?: string;
  headers: string[];
  rows: string[][];
  highlightFirstColumn?: boolean;
  footerNote?: string;
  style?: Pick<SlideStyleOptions, 'themeVariant' | 'textScale' | 'showBadge'>;
}

export type InstallSlide =
  | InstallSlideCover
  | InstallSlideSectionDivider
  | InstallSlideConceptIntro
  | InstallSlideTwoColumnNotes
  | InstallSlideThreeColumnCards
  | InstallSlideAgendaChecklist
  | InstallSlideDiagramNotes
  | InstallSlideDiagramSpotlight
  | InstallSlideDualDiagramNotes
  | InstallSlideTripleDiagramNotes
  | InstallSlidePlayCard
  | InstallSlidePlayComparison
  | InstallSlidePlayGrid
  | InstallSlideTable;

export interface InstallManifest {
  schemaVersion: 1;
  id: string;
  title: string;
  teamLevel: string;
  brandId: string;
  teamLabels?: string[];
  topics?: string[];
  seasonDate: string;
  presentationId?: string;
  slides: InstallSlide[];
  createdAt: string;
  updatedAt: string;
}

export interface InstallFilterState {
  search: string;
  teams: string[];
  topics: string[];
}

export type PlaybookBucketCategory =
  | 'Package'
  | 'Formations'
  | 'Run'
  | 'Pass'
  | 'RPO / Screen'
  | 'Motion'
  | 'Protection'
  | 'Situational';

export const PLAYBOOK_BUCKET_CATEGORIES: readonly PlaybookBucketCategory[] = [
  'Package',
  'Formations',
  'Run',
  'Pass',
  'RPO / Screen',
  'Motion',
  'Protection',
  'Situational',
] as const;

export type PlaybookGroupSlideTemplate =
  | 'auto'
  | 'play-card'
  | 'diagram-notes'
  | 'diagram-spotlight'
  | 'play-comparison'
  | 'dual-diagram-notes'
  | 'triple-diagram-notes'
  | 'play-grid-2x2'
  | 'play-grid-3x2';

export interface PlaybookSection {
  id: string;
  name: string;
  /** Optional remembered concept tag/keyword for 1-click re-sync from Master Library */
  conceptFilter?: string;
  /** Slide template bound to this concept group (undefined/'auto' auto-fits 1, 2, 3, 4, 6 plays) */
  slideTemplate?: PlaybookGroupSlideTemplate;
  /** Optional slide teaching notes / coach tip emitted into generated slides & previews */
  notes?: string;
  playIds: string[];
}

export interface PlaybookPhase {
  id: string;
  name: string;
  bucketCategory?: PlaybookBucketCategory;
  subtitle?: string;
  targetDate?: string;
  notes?: string;
  linkedInstallId?: string;
  sections: PlaybookSection[];
}

export type PlaybookConceptGroup = PlaybookSection;
export type PlaybookConceptBucket = PlaybookPhase;

export interface PlaybookPlan {
  schemaVersion: 1;
  id: string;
  title: string;
  season: string;
  teamLevel: string;
  brandId: string;
  notes?: string;
  selectedFormations?: string[];
  organizationMode?: 'concept-buckets' | 'phases';
  fullPlaybookInstallId?: string;
  phases: PlaybookPhase[];
  createdAt: string;
  updatedAt: string;
}

export interface PlaybookConfig {
  schemaVersion: 1;
  activeBrandId: string;
  brands: BrandProfile[];
  googleOAuthClientId?: string;
  favoritePlayIds?: string[];
  filterOptions?: FilterOptionsConfig;
  seededDefaults?: {
    defenses?: boolean;
    templates?: boolean;
  };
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
  favoritesOnly: boolean;
  playCategory: PlayCategory[];
  runScheme: RunScheme[];
  runOption: ActiveRunOptionFilter[];
  formationTags: string[];
  conceptTags: string[];
  motionType: MotionType[];
  tempoBucket: TempoBucket[];
  personnel: Personnel[];
  routeStructure: RouteStructure[];
  protection: Protection[];
  readFilter: ReadFilter[];
  direction: Direction[];
}
