import type {
  BrandProfile,
  InstallFilterState,
  InstallManifest,
  InstallSlide,
  InstallSlideAgendaChecklist,
  InstallSlideConceptIntro,
  InstallSlideCover,
  InstallSlideDiagramNotes,
  InstallSlideDiagramSpotlight,
  InstallSlideDualDiagramNotes,
  InstallSlidePlayCard,
  InstallSlidePlayComparison,
  InstallSlidePlayGrid,
  InstallSlideSectionDivider,
  InstallSlideTable,
  InstallSlideThreeColumnCards,
  InstallSlideTripleDiagramNotes,
  InstallSlideTwoColumnNotes,
  PlayDocument,
  PlayGridLayout,
  PlaybookConfig,
  SlideListStyle,
  SlideSplitRatio,
  SlideTextScale,
  SlideThemeVariant,
  TripleDiagramLayout,
} from '../types/playbook';

export const DEFAULT_BRAND_COLORS = {
  primaryColor: '#0F223D',
  accentColor: '#B91C1C',
  slideBgColor: '#F3F4F6',
} as const;

export const DIAGRAM_ASPECT_RATIO = 1300 / 720;

export function fitDiagramHeightForWidth(innerWidth: number): number {
  return Math.round(innerWidth / DIAGRAM_ASPECT_RATIO);
}

export function fitDiagramWidthForHeight(innerHeight: number): number {
  return Math.round(innerHeight * DIAGRAM_ASPECT_RATIO);
}

export function computeDiagramNotesLayout(splitRatio: SlideSplitRatio = 'balanced') {
  const pad = 30;
  const gap = 26;
  const availW = 1920 - pad * 2 - gap; // 1834
  const availH = 1080 - 124 - pad * 2; // 896
  const diagW =
    splitRatio === 'diagram-wide'
      ? 1070
      : splitRatio === 'notes-wide'
        ? 804
        : 940;
  const notesW = availW - diagW;
  const diagCardPad = 12;
  const diagCardH = fitDiagramHeightForWidth(diagW - diagCardPad * 2) + diagCardPad * 2;
  const bottomGap = 20;
  const bottomBoxH = availH - diagCardH - bottomGap;
  return {
    pad,
    gap,
    availW,
    availH,
    diagW,
    notesW,
    diagCardPad,
    diagCardH,
    bottomGap,
    bottomBoxH,
  };
}

export function computeDiagramSpotlightLayout(
  diagramSize: 'compact' | 'balanced' | 'tall' = 'balanced',
) {
  const pad = 28;
  const gap = 22;
  const availW = 1920 - pad * 2; // 1864
  const availH = 1080 - 124 - pad * 2; // 900
  const heroH =
    diagramSize === 'compact' ? 430 : diagramSize === 'tall' ? 564 : 498;
  const diagCardPad = 12;
  const diagW = fitDiagramWidthForHeight(heroH - diagCardPad * 2) + diagCardPad * 2;
  const summaryW = availW - diagW - gap;
  const bottomH = availH - heroH - gap;
  return {
    pad,
    gap,
    availW,
    availH,
    heroH,
    diagCardPad,
    diagW,
    summaryW,
    bottomH,
  };
}

export function computeDualDiagramLayout(splitRatio: SlideSplitRatio = 'balanced') {
  const pad = 28;
  const gap = 24;
  const slotGap = 16;
  const availW = 1920 - pad * 2 - gap; // 1864 - 24 = 1840
  const availH = 1080 - 124 - pad * 2; // 900
  const baseSlotH = Math.floor((availH - slotGap) / 2); // 442

  if (splitRatio === 'diagram-wide') {
    const titleH = 36;
    const captionH = 28;
    const imgPad = 6;
    const slotH = baseSlotH;
    const innerH = slotH - titleH - captionH - imgPad * 2;
    const diagW = fitDiagramWidthForHeight(innerH) + imgPad * 2;
    const notesW = availW - diagW;
    return { pad, gap, slotGap, availW, availH, slotH, titleH, captionH, imgPad, diagW, notesW };
  }

  if (splitRatio === 'notes-wide') {
    const titleH = 38;
    const captionH = 30;
    const imgPad = 8;
    const diagW = 600;
    const notesW = availW - diagW;
    const slotH = Math.min(
      baseSlotH,
      fitDiagramHeightForWidth(diagW - imgPad * 2) + titleH + captionH + imgPad * 2,
    );
    return { pad, gap, slotGap, availW, availH, slotH, titleH, captionH, imgPad, diagW, notesW };
  }

  const titleH = 42;
  const captionH = 34;
  const imgPad = 8;
  const slotH = baseSlotH;
  const innerH = slotH - titleH - captionH - imgPad * 2;
  const diagW = fitDiagramWidthForHeight(innerH) + imgPad * 2;
  const notesW = availW - diagW;
  return { pad, gap, slotGap, availW, availH, slotH, titleH, captionH, imgPad, diagW, notesW };
}

export function computeTripleDiagramLayout(layout: TripleDiagramLayout = 'top-row') {
  const pad = 28;
  const availW = 1920 - pad * 2; // 1864
  const availH = 1080 - 124 - pad * 2; // 900

  if (layout === 'left-stack' || layout === 'right-stack') {
    const colGap = 24;
    const slotGap = 14;
    const slotH = Math.floor((availH - slotGap * 2) / 3); // 290
    const titleH = 34;
    const captionH = 26;
    const imgPad = 6;
    const innerH = slotH - titleH - captionH - imgPad * 2;
    const diagColW = fitDiagramWidthForHeight(innerH) + imgPad * 2;
    const notesColW = availW - diagColW - colGap;
    return {
      mode: 'stack' as const,
      pad,
      availW,
      availH,
      colGap,
      slotGap,
      slotH,
      titleH,
      captionH,
      imgPad,
      diagColW,
      notesColW,
    };
  }

  const gap = 20;
  const cardW = Math.floor((availW - gap * 2) / 3); // 608
  const titleH = 44;
  const captionH = 38;
  const imgPad = 10;
  const diagRowH = fitDiagramHeightForWidth(cardW - imgPad * 2) + imgPad * 2 + titleH + captionH;
  const notesRowH = availH - diagRowH - gap;
  return {
    mode: 'row' as const,
    pad,
    availW,
    availH,
    gap,
    cardW,
    titleH,
    captionH,
    imgPad,
    diagRowH,
    notesRowH,
  };
}

export function computePlayCardLayout() {
  const pad = 28;
  const gap = 24;
  const availW = 1920 - pad * 2 - gap; // 1840
  const availH = 1080 - 124 - pad * 2; // 900
  const leftW = 1136;
  const rightW = availW - leftW; // 704
  const diagPad = 12;
  const diagH = fitDiagramHeightForWidth(leftW - diagPad * 2) + diagPad * 2; // 640
  const notesGap = 18;
  const notesH = availH - diagH - notesGap; // 242
  return { pad, gap, availW, availH, leftW, rightW, diagPad, diagH, notesGap, notesH };
}

export function computePlayComparisonLayout() {
  const pad = 28;
  const gap = 22;
  const availW = 1920 - pad * 2; // 1864
  const availH = 1080 - 124 - pad * 2; // 900
  const cardW = Math.floor((availW - gap) / 2); // 921
  const headerH = 56;
  const footerH = 44;
  const imgPad = 10;
  const cardH = headerH + footerH + fitDiagramHeightForWidth(cardW - imgPad * 2) + imgPad * 2; // 619
  const notesGap = 20;
  const notesH = availH - cardH - notesGap; // 261
  return { pad, gap, availW, availH, cardW, headerH, footerH, imgPad, cardH, notesGap, notesH };
}

export function computePlayGridLayout(gridLayout: PlayGridLayout) {
  const pad = 24;
  const availW = 1920 - pad * 2; // 1872
  const availH = 1080 - 124 - pad * 2; // 908

  if (gridLayout === '3x2') {
    const gap = 16;
    const cellW = Math.floor((availW - gap * 2) / 3); // 613
    const headerH = 54;
    const imgPad = 8;
    const cellH = headerH + fitDiagramHeightForWidth(cellW - imgPad * 2) + imgPad * 2; // 401
    const gridH = cellH * 2 + gap; // 818
    const footerGap = 16;
    const footerH = availH - gridH - footerGap; // 74
    return {
      gridLayout: '3x2' as const,
      pad,
      availW,
      availH,
      gap,
      cellW,
      cellH,
      headerH,
      imgPad,
      gridH,
      footerGap,
      footerH,
    };
  }

  const gap = 18;
  const cellH = Math.floor((availH - gap) / 2); // 445
  const headerH = 56;
  const imgPad = 8;
  const innerH = cellH - headerH - imgPad * 2;
  const cellW = fitDiagramWidthForHeight(innerH) + imgPad * 2; // 689
  const gridW = cellW * 2 + gap; // 1396
  const notesGap = 20;
  const notesW = availW - gridW - notesGap; // 456
  return {
    gridLayout: '2x2' as const,
    pad,
    availW,
    availH,
    gap,
    cellW,
    cellH,
    headerH,
    imgPad,
    gridW,
    notesGap,
    notesW,
  };
}

const ALLOWED_LOGO_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'svg']);

/**
 * Creates a new BrandProfile initialized with the default dark navy studio palette.
 */
export function createBrandProfile(name = 'New Team Profile'): BrandProfile {
  return {
    id: `brand-${crypto.randomUUID().slice(0, 8)}`,
    name,
    primaryColor: DEFAULT_BRAND_COLORS.primaryColor,
    accentColor: DEFAULT_BRAND_COLORS.accentColor,
    slideBgColor: DEFAULT_BRAND_COLORS.slideBgColor,
  };
}

/**
 * Produces a deterministic, filesystem-safe filename for a brand logo in `/brands/`.
 */
export function sanitizeBrandLogoFileName(
  brandId: string,
  originalName: string,
  timestamp = Date.now(),
): string {
  const safeBrand = brandId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'brand';
  const rawExt = originalName.split('.').pop()?.toLowerCase() ?? 'png';
  const ext = ALLOWED_LOGO_EXTENSIONS.has(rawExt) ? rawExt : 'png';
  return `${safeBrand}-${timestamp}.${ext}`;
}

/**
 * Creates a branded Cover slide for an install deck.
 */
export function createCoverSlide(
  title: string,
  teamLevel: string,
  subtitle = 'Canadian 12-Man Install Deck',
): InstallSlideCover {
  return {
    id: crypto.randomUUID(),
    type: 'cover',
    title: title.trim() || 'Untitled Install',
    teamLevel: teamLevel.trim() || 'Varsity',
    subtitle,
  };
}

/**
 * Splits multi-line slide notes into clean bullet/paragraph lines without leading markers.
 */
export function parseSlideTextLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
    .filter(Boolean);
}

/**
 * Splits body content according to the selected list/prose format.
 * Preserves prose wording when `listStyle === 'paragraphs'`.
 */
export function parseSlideBodyBlocks(
  text: string,
  listStyle: SlideListStyle = 'bullets',
): string[] {
  if (listStyle === 'paragraphs') {
    return text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  }
  return parseSlideTextLines(text);
}

/**
 * Returns the font-size scale multiplier for slide body typography customization.
 */
export function getSlideTextScaleMultiplier(scale?: SlideTextScale): number {
  switch (scale) {
    case 'compact':
      return 0.86;
    case 'large':
      return 1.14;
    default:
      return 1;
  }
}

export interface SlideSurfacePalette {
  isDark: boolean;
  slideBg: string;
  cardBg: string;
  cardSubBg: string;
  cardBorder: string;
  dividerColor: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  placeholderText: string;
  emptySlotBg: string;
  heroBg: string;
  heroText: '#FFFFFF' | '#0F172A';
}

/**
 * Resolves consistent surface, card, border, and text colors for both DOM and Canvas renderers.
 */
export function resolveSlideSurfacePalette(
  brand: BrandProfile,
  themeVariant: SlideThemeVariant = 'brand',
): SlideSurfacePalette {
  if (themeVariant === 'dark') {
    const heroBg = '#0B1424';
    return {
      isDark: true,
      slideBg: '#0B1424',
      cardBg: '#132036',
      cardSubBg: '#192944',
      cardBorder: '#2B3E5E',
      dividerColor: '#243552',
      textPrimary: '#F8FAFC',
      textSecondary: '#CBD5E1',
      textMuted: '#94A3B8',
      placeholderText: '#64748B',
      emptySlotBg: 'rgba(19, 32, 54, 0.72)',
      heroBg,
      heroText: getContrastTextColor(heroBg),
    };
  }

  if (themeVariant === 'light') {
    const heroBg = '#F8FAFC';
    return {
      isDark: false,
      slideBg: '#F8FAFC',
      cardBg: '#FFFFFF',
      cardSubBg: '#F1F5F9',
      cardBorder: '#CBD5E1',
      dividerColor: '#E2E8F0',
      textPrimary: '#0F172A',
      textSecondary: '#334155',
      textMuted: '#475569',
      placeholderText: '#94A3B8',
      emptySlotBg: 'rgba(255, 255, 255, 0.75)',
      heroBg,
      heroText: getContrastTextColor(heroBg),
    };
  }

  const heroBg = brand.primaryColor;
  return {
    isDark: false,
    slideBg: brand.slideBgColor,
    cardBg: '#FFFFFF',
    cardSubBg: '#F8FAFC',
    cardBorder: '#CBD5E1',
    dividerColor: '#E2E8F0',
    textPrimary: '#0F172A',
    textSecondary: '#334155',
    textMuted: '#475569',
    placeholderText: '#94A3B8',
    emptySlotBg: 'rgba(255, 255, 255, 0.65)',
    heroBg,
    heroText: getContrastTextColor(heroBg),
  };
}

/**
 * Creates a Section Divider banner slide.
 */
export function createSectionDividerSlide(
  title = 'Quick Game',
  subtitle = 'Half-Slide Protection',
): InstallSlideSectionDivider {
  return {
    id: crypto.randomUUID(),
    type: 'section-divider',
    title,
    subtitle,
  };
}

/**
 * Creates a text-forward Concept Introduction slide with overview, key points, and callout.
 */
export function createConceptIntroSlide(
  title = 'Concept Introduction',
  subtitle = 'Install Foundation & Key Rules',
  badge = 'Concept Intro',
): InstallSlideConceptIntro {
  return {
    id: crypto.randomUUID(),
    type: 'concept-intro',
    title,
    subtitle,
    badge,
    overview:
      'Summarize why we run this concept, the defensive problem it solves, and what every unit must execute with urgency.',
    bulletPoints: [
      'Pre-snap picture: identify shell, front, and leverage before the snap.',
      'Core rule: execute base landmarks first, then layer adjustments.',
      'Tempo & finish: stay on schedule and play fast with clear eyes.',
    ],
    calloutTitle: 'Coach Emphasis',
    calloutBody: 'Keep rules simple so players execute at full speed.',
  };
}

/**
 * Creates a 2-Column Notes / Rules comparison text slide.
 */
export function createTwoColumnNotesSlide(
  title = 'Rules & Adjustments',
  subtitle = 'Side-by-Side Breakdown',
): InstallSlideTwoColumnNotes {
  return {
    id: crypto.randomUUID(),
    type: 'two-column-notes',
    title,
    subtitle,
    leftHeading: 'Base Rules',
    leftBody:
      '- Alignment and base landmark\n- Primary assignment vs. 4-down\n- Key coaching cue on snap',
    rightHeading: 'Adjustments & Checks',
    rightBody:
      '- Blitz / overloaded front check\n- Hash or field/boundary adjustment\n- Alert / kill option if outnumbered',
    footerNote: '',
  };
}

/**
 * Creates a 3-Column Cards slide for organizing rules across phases or position groups.
 */
export function createThreeColumnCardsSlide(
  title = 'Concept Pillars',
  subtitle = 'Key Rules Across Every Phase',
): InstallSlideThreeColumnCards {
  return {
    id: crypto.randomUUID(),
    type: 'three-column-cards',
    title,
    subtitle,
    badge: '3-Col Cards',
    introText: '',
    columns: [
      {
        tag: '01',
        heading: 'Pre-Snap Picture',
        body: '- Identify front and box count\n- Confirm safety shell leverage\n- Check motion or alert cue',
      },
      {
        tag: '02',
        heading: 'Post-Snap Execution',
        body: '- Hit base landmarks on time\n- Keep eyes on primary read key\n- Execute assignment at full speed',
      },
      {
        tag: '03',
        heading: 'Checks & Finish',
        body: '- Know hot/check rule vs. blitz\n- Protect ball and strain to finish\n- Communicate adjustments on sideline',
      },
    ],
    footerNote: '',
  };
}

/**
 * Creates an Agenda / Checklist roadmap slide pairing objectives with numbered steps.
 */
export function createAgendaChecklistSlide(
  title = 'Install Agenda & Objectives',
  subtitle = 'Meeting Roadmap & Key Focus',
): InstallSlideAgendaChecklist {
  return {
    id: crypto.randomUUID(),
    type: 'agenda-checklist',
    title,
    subtitle,
    badge: 'Agenda',
    leadHeading: 'Install Objectives',
    leadBody:
      'Establish the big-picture goal of today’s install so every position group leaves with clear alignment, landmarks, and tempo expectations.',
    calloutHeading: 'Non-Negotiable',
    calloutBody: 'Know your rule, align fast, and execute with zero hesitation.',
    stepsHeading: 'Teaching Sequence',
    steps: [
      {
        title: 'Base Picture & Personnel',
        detail: 'Confirm huddle call, grouping, and strength declaration.',
      },
      {
        title: 'Formation & Motion Rules',
        detail: 'Align landmarks cleanly against field and boundary hashes.',
      },
      {
        title: 'Core Concept Walkthrough',
        detail: 'Review blocking rules, route depths, and primary progression.',
      },
      {
        title: 'Alerts, Checks & Film Cuts',
        detail: 'Lock in blitz answers and watch two game-speed reps.',
      },
    ],
  };
}

/**
 * Creates a split Diagram + Custom Notes teaching slide linked to a master play/diagram.
 */
export function createDiagramNotesSlide(
  playId = '',
  title = '',
): InstallSlideDiagramNotes {
  return {
    id: crypto.randomUUID(),
    type: 'diagram-notes',
    playId,
    title,
    subtitle: '',
    notesHeading: 'Concept Teaching Points',
    bodyText: '',
    highlightBox: '',
  };
}

/**
 * Creates a stacked Hero Diagram + Explanatory Cards slide for wide diagrams with explanations.
 */
export function createDiagramSpotlightSlide(
  playId = '',
  title = '',
): InstallSlideDiagramSpotlight {
  return {
    id: crypto.randomUUID(),
    type: 'diagram-spotlight',
    playId,
    title,
    subtitle: '',
    diagramPosition: 'top',
    diagramSize: 'balanced',
    summaryHeading: 'Concept Overview',
    summaryText: '',
    keysHeading: 'Landmarks & Rules',
    keysText: '',
    alertHeading: 'Alerts & Checks',
    alertText: '',
  };
}

/**
 * Creates a Dual Diagram + Teaching Notes slide pairing 2 stacked diagrams with an explanation column.
 */
export function createDualDiagramNotesSlide(
  topPlayId = '',
  bottomPlayId = '',
  title = 'Dual Diagram Breakdown',
): InstallSlideDualDiagramNotes {
  return {
    id: crypto.randomUUID(),
    type: 'dual-diagram-notes',
    title,
    subtitle: 'Look vs. Adjustment',
    diagramsSide: 'left',
    splitRatio: 'balanced',
    topPlayId,
    topCaption: '',
    bottomPlayId,
    bottomCaption: '',
    notesHeading: 'Concept Breakdown',
    introText: '',
    bodyText: '',
    highlightHeading: 'Coaching Emphasis',
    highlightBox: '',
  };
}

/**
 * Creates a Triple Diagram + Teaching Notes slide pairing 3 diagrams with notes & coach tip.
 */
export function createTripleDiagramNotesSlide(
  playId1 = '',
  playId2 = '',
  playId3 = '',
  title = '3-Diagram Concept Progression',
): InstallSlideTripleDiagramNotes {
  return {
    id: crypto.randomUUID(),
    type: 'triple-diagram-notes',
    title,
    subtitle: 'Base, Variation & Adjustment',
    badge: '3 Diag + Notes',
    layout: 'top-row',
    slots: [
      { playId: playId1, caption: '' },
      { playId: playId2, caption: '' },
      { playId: playId3, caption: '' },
    ],
    notesHeading: 'Concept Progression & Keys',
    introText: '',
    bodyText: '',
    highlightHeading: 'Coach Tip & Emphasis',
    highlightBox: '',
  };
}

export const MIN_TABLE_COLUMNS = 2;
export const MAX_TABLE_COLUMNS = 8;
export const MIN_TABLE_ROWS = 1;
export const MAX_TABLE_ROWS = 12;

export function createTableSlide(
  opts?: Partial<Omit<InstallSlideTable, 'id' | 'type'>> & { id?: string },
): InstallSlideTable {
  const defaultHeaders = ['Position', 'Base Rule', 'vs Blitz / Press', 'Alert / Tag'];
  const defaultRows = [
    ['OL / Protection', 'Slide to Mike / stay firm', 'Pick up edge pressure', 'Echo front call'],
    ['QB', 'Base footwork & key read', 'Hot to built-in answer', 'Eyes to conflict defender'],
    ['RB', 'Check-release or insert', 'Scan edge to A-gap', 'Protect inside-out'],
    ['Receivers', 'Win leverage & tempo', 'Convert vs press / zero', 'Respect spacing landmark'],
  ];
  const headers = opts?.headers && opts.headers.length > 0 ? [...opts.headers] : defaultHeaders;
  const rows =
    opts?.rows && opts.rows.length > 0
      ? opts.rows.map((r) => headers.map((_, c) => r[c] ?? ''))
      : defaultRows;

  return {
    id: opts?.id ?? crypto.randomUUID(),
    type: 'table',
    title: opts?.title ?? 'Assignment Matrix',
    subtitle: opts?.subtitle ?? 'Position Rules & Adjustments',
    badge: opts?.badge ?? 'Rules Table',
    introText: opts?.introText ?? '',
    headers,
    rows,
    highlightFirstColumn: opts?.highlightFirstColumn ?? true,
    footerNote: opts?.footerNote ?? '',
    ...(opts?.style ? { style: opts.style } : {}),
  };
}

export function resizeTableSlide(
  slide: InstallSlideTable,
  nextCols: number,
  nextRows: number,
): InstallSlideTable {
  const cols = Math.max(MIN_TABLE_COLUMNS, Math.min(MAX_TABLE_COLUMNS, Math.round(nextCols)));
  const rowsCount = Math.max(MIN_TABLE_ROWS, Math.min(MAX_TABLE_ROWS, Math.round(nextRows)));
  const headers = Array.from({ length: cols }, (_, c) =>
    c < slide.headers.length ? slide.headers[c] : `Column ${c + 1}`,
  );
  const rows = Array.from({ length: rowsCount }, (_, r) => {
    const existingRow = r < slide.rows.length ? slide.rows[r] : [];
    return Array.from({ length: cols }, (_, c) =>
      c < existingRow.length ? existingRow[c] : '',
    );
  });
  return {
    ...slide,
    headers,
    rows,
  };
}

export function computeTableSlideLayout(opts: {
  colCount: number;
  rowCount: number;
  hasIntro: boolean;
  hasFooter: boolean;
  scale: number;
}) {
  const headerBarH = 120;
  const padX = 48;
  const padTop = 26;
  const padBottom = 26;
  const contentW = 1920 - padX * 2;
  const introH = opts.hasIntro ? Math.round(58 * Math.min(1.15, opts.scale)) : 0;
  const introGap = opts.hasIntro ? 16 : 0;
  const footerH = opts.hasFooter ? Math.round(50 * Math.min(1.15, opts.scale)) : 0;
  const footerGap = opts.hasFooter ? 16 : 0;
  const tableTop = headerBarH + padTop + introH + introGap;
  const tableH = 1080 - tableTop - padBottom - footerH - footerGap;

  const colCount = Math.max(1, opts.colCount);
  const rowCount = Math.max(1, opts.rowCount);
  const colFactor =
    colCount <= 4 ? 1.0 : colCount === 5 ? 0.92 : colCount === 6 ? 0.84 : colCount === 7 ? 0.78 : 0.72;
  const rowFactor =
    rowCount <= 5 ? 1.0 : rowCount <= 7 ? 0.92 : rowCount <= 9 ? 0.84 : 0.76;
  const density = Math.min(colFactor, rowFactor);

  const headerFontSize = Math.max(15, Math.min(28, Math.round(23 * density * opts.scale)));
  const bodyFontSize = Math.max(14, Math.min(26, Math.round(21 * density * opts.scale)));
  const headerRowH = Math.max(48, Math.min(76, Math.round(64 * rowFactor)));
  const bodyRowH = Math.max(36, Math.floor((tableH - headerRowH) / rowCount));
  const cellPadX = colCount >= 7 ? 12 : colCount >= 5 ? 16 : 22;
  const cellPadY = rowCount >= 10 ? 6 : rowCount >= 7 ? 10 : 14;

  return {
    padX,
    padTop,
    padBottom,
    contentW,
    introH,
    introGap,
    footerH,
    footerGap,
    tableTop,
    tableH,
    headerRowH,
    bodyRowH,
    headerFontSize,
    bodyFontSize,
    cellPadX,
    cellPadY,
  };
}

export function computeBodyDensity(itemCount: number, baseFontSize: number) {
  const factor =
    itemCount <= 6
      ? 1.0
      : itemCount <= 9
        ? 0.9
        : itemCount <= 13
          ? 0.8
          : itemCount <= 18
            ? 0.72
            : 0.66;
  const fontSize = Math.max(14, Math.round(baseFontSize * factor));
  const gap = Math.max(5, Math.round(fontSize * (itemCount > 9 ? 0.36 : 0.52)));
  const dividerGap = Math.max(6, Math.round(fontSize * (itemCount > 9 ? 0.4 : 0.58)));
  const dividerPad = Math.max(5, Math.round(fontSize * (itemCount > 9 ? 0.34 : 0.48)));
  const badgeSize = Math.max(22, Math.round(fontSize * 1.32));
  const badgeFontSize = Math.max(13, Math.round(fontSize * 0.74));
  const bulletDotSize = Math.max(7, Math.round(fontSize * 0.36));

  return {
    fontSize,
    gap,
    dividerGap,
    dividerPad,
    badgeSize,
    badgeFontSize,
    bulletDotSize,
  };
}

export function computeIntroBulletDensity(
  rowCount: number,
  useTwoCols: boolean,
  scale: number,
) {
  if (rowCount <= 3) {
    return {
      fontSize: Math.round((useTwoCols ? 25 : 27) * scale),
      padY: useTwoCols ? 20 : 24,
      padX: useTwoCols ? 26 : 30,
      gap: 18,
      badgeSize: 42,
      badgeFontSize: 20,
      innerGap: 20,
    };
  }
  if (rowCount === 4) {
    return {
      fontSize: Math.round((useTwoCols ? 22 : 24) * scale),
      padY: 16,
      padX: 22,
      gap: 14,
      badgeSize: 36,
      badgeFontSize: 18,
      innerGap: 16,
    };
  }
  if (rowCount === 5) {
    return {
      fontSize: Math.round((useTwoCols ? 20 : 21) * scale),
      padY: 12,
      padX: 20,
      gap: 12,
      badgeSize: 32,
      badgeFontSize: 16,
      innerGap: 14,
    };
  }
  return {
    fontSize: Math.max(15, Math.round((useTwoCols ? 18 : 19) * scale)),
    padY: 9,
    padX: 16,
    gap: 10,
    badgeSize: 28,
    badgeFontSize: 15,
    innerGap: 12,
  };
}

/**
 * Creates a side-by-side 2-Play Comparison slide for showing base vs. adjustment or variation.
 */
export function createPlayComparisonSlide(
  leftPlayId = '',
  rightPlayId = '',
  title = 'Concept Comparison',
): InstallSlidePlayComparison {
  return {
    id: crypto.randomUUID(),
    type: 'play-comparison',
    title,
    subtitle: 'Base vs. Adjustment',
    leftPlayId,
    leftCaption: '',
    rightPlayId,
    rightCaption: '',
    comparisonNotes: '',
  };
}

/**
 * Creates a 1-Play Install Card slide referencing a master play.
 */
export function createPlayCardSlide(
  playId: string,
  titleOverride?: string,
): InstallSlidePlayCard {
  const trimmed = titleOverride?.trim();
  return {
    id: crypto.randomUUID(),
    type: 'play-card',
    playId,
    ...(trimmed ? { titleOverride: trimmed } : {}),
  };
}

/**
 * Creates a Multi-Play Grid slide (`2x2` or `3x2`).
 */
export function createPlayGridSlide(
  gridLayout: PlayGridLayout = '2x2',
  title = 'Concept Overview',
  playIds: string[] = [],
): InstallSlidePlayGrid {
  const capacity = getGridSlotCapacity(gridLayout);
  return {
    id: crypto.randomUUID(),
    type: 'play-grid',
    title,
    subtitle: '',
    gridLayout,
    playIds: playIds.slice(0, capacity),
  };
}

/**
 * Trims and deduplicates a list of labels while preserving order and original casing.
 */
export function normalizeLabelList(labels?: readonly string[]): string[] {
  if (!labels) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of labels) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

/**
 * Creates a new InstallManifest optionally pre-populated with a Cover slide and play cards.
 */
export function createNewInstallManifest(opts: {
  title: string;
  teamLevel: string;
  brandId: string;
  teamLabels?: string[];
  topics?: string[];
  playIds?: string[];
  includeCover?: boolean;
}): InstallManifest {
  const now = new Date().toISOString();
  const title = opts.title.trim() || 'Untitled Install';
  const teamLevel = opts.teamLevel.trim() || 'Varsity';
  const teamLabels = normalizeLabelList(opts.teamLabels);
  const topics = normalizeLabelList(opts.topics);
  const slides: InstallSlide[] = [];

  if (opts.includeCover) {
    slides.push(createCoverSlide(title, teamLevel));
  }

  for (const playId of opts.playIds ?? []) {
    slides.push(createPlayCardSlide(playId));
  }

  return {
    schemaVersion: 1,
    id: crypto.randomUUID(),
    title,
    teamLevel,
    brandId: opts.brandId || 'default-studio',
    ...(teamLabels.length > 0 ? { teamLabels } : {}),
    ...(topics.length > 0 ? { topics } : {}),
    seasonDate: now.slice(0, 10),
    slides,
    createdAt: now,
    updatedAt: now,
  };
}

export function createEmptyInstallFilterState(): InstallFilterState {
  return {
    search: '',
    teams: [],
    topics: [],
  };
}

export function countActiveInstallFilters(filters: InstallFilterState): number {
  let count = 0;
  if (filters.search.trim().length > 0) count += 1;
  count += filters.teams.length;
  count += filters.topics.length;
  return count;
}

/**
 * Returns all team identifiers associated with an install deck (custom team labels,
 * matched brand name, and teamLevel), deduplicated case-insensitively.
 */
export function getInstallTeamNames(
  install: InstallManifest,
  brands: readonly BrandProfile[],
): string[] {
  const brandName = brands.find((b) => b.id === install.brandId)?.name;
  return normalizeLabelList([
    ...(install.teamLabels ?? []),
    ...(brandName ? [brandName] : []),
    install.teamLevel,
  ]);
}

/**
 * Builds deduplicated filter chip options for the Installs Library.
 */
export function collectInstallFilterOptions(
  installs: readonly InstallManifest[],
  brands: readonly BrandProfile[],
  configuredTeams: readonly string[],
  configuredTopics: readonly string[],
): { teams: string[]; topics: string[] } {
  const teamSources: string[] = [...configuredTeams, ...brands.map((b) => b.name)];
  const topicSources: string[] = [...configuredTopics];

  for (const inst of installs) {
    for (const lbl of inst.teamLabels ?? []) teamSources.push(lbl);
    if (inst.teamLevel) teamSources.push(inst.teamLevel);
    for (const topic of inst.topics ?? []) topicSources.push(topic);
  }

  return {
    teams: normalizeLabelList(teamSources),
    topics: normalizeLabelList(topicSources),
  };
}

/**
 * Filters install decks using AND across groups (search, teams, topics)
 * and OR within each chip group.
 */
export function filterInstalls(
  installs: readonly InstallManifest[],
  filters: InstallFilterState,
  brands: readonly BrandProfile[],
): InstallManifest[] {
  const query = filters.search.trim().toLowerCase();

  return installs.filter((install) => {
    const teamNames = getInstallTeamNames(install, brands);
    const topicNames = normalizeLabelList(install.topics);

    if (query.length > 0) {
      const slideText: string[] = [];
      for (const slide of install.slides) {
        if ('title' in slide && slide.title) slideText.push(slide.title);
        if ('subtitle' in slide && slide.subtitle) slideText.push(slide.subtitle);
        if ('titleOverride' in slide && slide.titleOverride) {
          slideText.push(slide.titleOverride);
        }
      }
      const haystack = [
        install.title,
        install.teamLevel,
        install.seasonDate,
        ...teamNames,
        ...topicNames,
        ...slideText,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }

    if (filters.teams.length > 0) {
      const lowerTeams = teamNames.map((t) => t.toLowerCase());
      const matchesTeam = filters.teams.some((t) =>
        lowerTeams.includes(t.trim().toLowerCase()),
      );
      if (!matchesTeam) {
        return false;
      }
    }

    if (filters.topics.length > 0) {
      const lowerTopics = topicNames.map((t) => t.toLowerCase());
      const matchesTopic = filters.topics.some((t) =>
        lowerTopics.includes(t.trim().toLowerCase()),
      );
      if (!matchesTopic) {
        return false;
      }
    }

    return true;
  });
}

/**
 * Returns a new array with the item at `fromIndex` moved to `toIndex`.
 */
export function reorderSlides<T>(slides: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= slides.length ||
    toIndex >= slides.length
  ) {
    return [...slides];
  }
  const next = [...slides];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

/**
 * Resolves the display title for a 1-play install card without mutating the master play.
 */
export function getPlayCardTitle(slide: InstallSlidePlayCard, play?: PlayDocument): string {
  const override = slide.titleOverride?.trim();
  if (override) return override;
  return play?.metadata.name ?? 'Missing Play';
}

/**
 * Returns maximum number of plays displayed by a grid layout.
 */
export function getGridSlotCapacity(layout: PlayGridLayout): number {
  return layout === '3x2' ? 6 : 4;
}

/**
 * Resolves the BrandProfile for an install deck, falling back to activeBrand or defaults.
 */
export function resolveBrandForInstall(
  config: PlaybookConfig | null,
  brandId?: string,
): BrandProfile {
  const brands = config?.brands ?? [];
  if (brandId) {
    const byId = brands.find((b) => b.id === brandId);
    if (byId) return byId;
  }
  if (config?.activeBrandId) {
    const active = brands.find((b) => b.id === config.activeBrandId);
    if (active) return active;
  }
  if (brands[0]) return brands[0];
  return {
    id: 'default-studio',
    name: 'Default Studio',
    ...DEFAULT_BRAND_COLORS,
  };
}

/**
 * Returns a human-readable label for a slide type.
 */
export function getSlideTypeLabel(slide: InstallSlide): string {
  switch (slide.type) {
    case 'cover':
      return 'Cover';
    case 'section-divider':
      return 'Divider';
    case 'concept-intro':
      return 'Concept Intro';
    case 'two-column-notes':
      return '2-Col Notes';
    case 'three-column-cards':
      return '3-Col Cards';
    case 'agenda-checklist':
      return 'Agenda / Steps';
    case 'diagram-notes':
      return 'Diagram + Notes';
    case 'diagram-spotlight':
      return 'Hero Diag + Txt';
    case 'dual-diagram-notes':
      return '2 Diag + Notes';
    case 'triple-diagram-notes':
      return '3 Diag + Notes';
    case 'play-card':
      return '1-Play Card';
    case 'play-comparison':
      return '2-Play Compare';
    case 'play-grid':
      return slide.gridLayout === '3x2' ? '3×2 Grid' : '2×2 Grid';
    case 'table':
      return 'Table';
  }
}

/**
 * Computes legible foreground text color ('#FFFFFF' or '#0F172A') for any 6-digit hex background.
 */
export function getContrastTextColor(hexColor: string): '#FFFFFF' | '#0F172A' {
  const cleaned = hexColor.replace('#', '');
  if (!/^[0-9A-Fa-f]{6}$/.test(cleaned)) return '#FFFFFF';
  const r = Number.parseInt(cleaned.slice(0, 2), 16);
  const g = Number.parseInt(cleaned.slice(2, 4), 16);
  const b = Number.parseInt(cleaned.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#0F172A' : '#FFFFFF';
}
