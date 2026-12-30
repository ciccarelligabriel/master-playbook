import { describe, expect, it } from 'vitest';
import {
  createDefaultConfig,
  createNewPlay,
  resolveAssignmentRoleLabel,
} from '../utils/defaults';
import {
  DIAGRAM_ASPECT_RATIO,
  MAX_TABLE_COLUMNS,
  MAX_TABLE_ROWS,
  MIN_TABLE_COLUMNS,
  MIN_TABLE_ROWS,
  collectInstallFilterOptions,
  computeBodyDensity,
  computeDiagramNotesLayout,
  computeDiagramSpotlightLayout,
  computeDualDiagramLayout,
  computeIntroBulletDensity,
  computePlayCardLayout,
  computePlayComparisonLayout,
  computePlayGridLayout,
  computeTableSlideLayout,
  computeTripleDiagramLayout,
  countActiveInstallFilters,
  createAgendaChecklistSlide,
  createBrandProfile,
  createConceptIntroSlide,
  createCoverSlide,
  createDiagramNotesSlide,
  createDiagramSpotlightSlide,
  createDualDiagramNotesSlide,
  createEmptyInstallFilterState,
  createNewInstallManifest,
  createPlayCardSlide,
  createPlayComparisonSlide,
  createPlayGridSlide,
  createSectionDividerSlide,
  createTableSlide,
  createThreeColumnCardsSlide,
  createTripleDiagramNotesSlide,
  createTwoColumnNotesSlide,
  filterInstalls,
  getContrastTextColor,
  getGridSlotCapacity,
  getPlayCardTitle,
  getSlideTextScaleMultiplier,
  getSlideTypeLabel,
  parseSlideBodyBlocks,
  parseSlideTextLines,
  reorderSlides,
  resizeTableSlide,
  resolveBrandForInstall,
  resolveSlideSurfacePalette,
  sanitizeBrandLogoFileName,
} from '../utils/installDeck';

describe('installDeck utilities', () => {
  it('creates all 13 slide layouts and install manifests cleanly', () => {
    const cover = createCoverSlide('Week 1 Install', 'Varsity', 'Base Offense');
    const divider = createSectionDividerSlide('Quick Game', 'Half-Slide');
    const agenda = createAgendaChecklistSlide('Day 1 Agenda', 'Roadmap');
    const intro = createConceptIntroSlide('Formations Intro', 'Base Alignments', 'Formations');
    const twoCol = createTwoColumnNotesSlide('Base vs Flip', 'Rules');
    const threeCol = createThreeColumnCardsSlide('Concept Pillars', 'All Units');
    const diagNotes = createDiagramNotesSlide('play-1', '3x2 Spread Breakdown');
    const spotlight = createDiagramSpotlightSlide('play-1', 'Hero Look');
    const dualDiag = createDualDiagramNotesSlide('play-1', 'play-2', 'Look vs Adj');
    const tripleDiag = createTripleDiagramNotesSlide('play-1', 'play-2', 'play-3', '3-Look Progression');
    const card = createPlayCardSlide('play-1', '64 Stick (Alert)');
    const compare = createPlayComparisonSlide('play-1', 'play-2', 'Base vs Adjustment');
    const grid = createPlayGridSlide('3x2', 'Pass Concepts', [
      'p1',
      'p2',
      'p3',
      'p4',
      'p5',
      'p6',
      'p7',
    ]);

    expect(cover.type).toBe('cover');
    expect(divider.type).toBe('section-divider');
    expect(agenda.type).toBe('agenda-checklist');
    expect(agenda.steps).toHaveLength(4);
    expect(intro.type).toBe('concept-intro');
    expect(intro.badge).toBe('Formations');
    expect(twoCol.type).toBe('two-column-notes');
    expect(threeCol.type).toBe('three-column-cards');
    expect(threeCol.columns).toHaveLength(3);
    expect(diagNotes.type).toBe('diagram-notes');
    expect(diagNotes.playId).toBe('play-1');
    expect(spotlight.type).toBe('diagram-spotlight');
    expect(spotlight.diagramPosition).toBe('top');
    expect(spotlight.diagramSize).toBe('balanced');
    expect(dualDiag.type).toBe('dual-diagram-notes');
    expect(dualDiag.topPlayId).toBe('play-1');
    expect(dualDiag.bottomPlayId).toBe('play-2');
    expect(tripleDiag.type).toBe('triple-diagram-notes');
    expect(tripleDiag.layout).toBe('top-row');
    expect(tripleDiag.slots.map((s) => s.playId)).toEqual(['play-1', 'play-2', 'play-3']);
    expect(card.type).toBe('play-card');
    expect(card.titleOverride).toBe('64 Stick (Alert)');
    expect(compare.type).toBe('play-comparison');
    expect(compare.leftPlayId).toBe('play-1');
    expect(compare.rightPlayId).toBe('play-2');
    expect(grid.type).toBe('play-grid');
    expect(grid.playIds).toHaveLength(6);

    expect(getSlideTypeLabel(cover)).toBe('Cover');
    expect(getSlideTypeLabel(divider)).toBe('Divider');
    expect(getSlideTypeLabel(agenda)).toBe('Agenda / Steps');
    expect(getSlideTypeLabel(intro)).toBe('Concept Intro');
    expect(getSlideTypeLabel(twoCol)).toBe('2-Col Notes');
    expect(getSlideTypeLabel(threeCol)).toBe('3-Col Cards');
    expect(getSlideTypeLabel(diagNotes)).toBe('Diagram + Notes');
    expect(getSlideTypeLabel(spotlight)).toBe('Hero Diag + Txt');
    expect(getSlideTypeLabel(dualDiag)).toBe('2 Diag + Notes');
    expect(getSlideTypeLabel(tripleDiag)).toBe('3 Diag + Notes');
    expect(getSlideTypeLabel(card)).toBe('1-Play Card');
    expect(getSlideTypeLabel(compare)).toBe('2-Play Compare');
    expect(getSlideTypeLabel(grid)).toBe('3×2 Grid');
    expect(getSlideTypeLabel(createPlayGridSlide('2x2'))).toBe('2×2 Grid');

    const manifest = createNewInstallManifest({
      title: 'Week 2',
      teamLevel: 'Bantam',
      brandId: 'brand-bantam',
      playIds: ['p1', 'p2'],
      includeCover: true,
    });
    expect(manifest.slides).toHaveLength(3);
    expect(manifest.slides[0].type).toBe('cover');
    expect(manifest.slides[1].type).toBe('play-card');
    expect(manifest.brandId).toBe('brand-bantam');
  });

  it('parses multi-line slide notes by stripping bullet and number markers', () => {
    const raw = `
      - First rule
      * Second rule
      • Third rule

      1. Fourth rule
      2) Fifth rule
      Plain line
    `;
    expect(parseSlideTextLines(raw)).toEqual([
      'First rule',
      'Second rule',
      'Third rule',
      'Fourth rule',
      'Fifth rule',
      'Plain line',
    ]);
    expect(parseSlideTextLines('   \n\n  ')).toEqual([]);
  });

  it('resolves text scale multipliers, body blocks, and surface theme palettes', () => {
    expect(getSlideTextScaleMultiplier('compact')).toBe(0.86);
    expect(getSlideTextScaleMultiplier('normal')).toBe(1);
    expect(getSlideTextScaleMultiplier('large')).toBe(1.14);
    expect(getSlideTextScaleMultiplier(undefined)).toBe(1);

    const prose = '1. First sentence keeps number.\n- Keep dash in prose.\n\nLast paragraph.';
    expect(parseSlideBodyBlocks(prose, 'paragraphs')).toEqual([
      '1. First sentence keeps number.',
      '- Keep dash in prose.',
      'Last paragraph.',
    ]);
    expect(parseSlideBodyBlocks(prose, 'bullets')).toEqual([
      'First sentence keeps number.',
      'Keep dash in prose.',
      'Last paragraph.',
    ]);

    const brand = createBrandProfile('Test Team');
    const brandPal = resolveSlideSurfacePalette(brand, 'brand');
    const lightPal = resolveSlideSurfacePalette(brand, 'light');
    const darkPal = resolveSlideSurfacePalette(brand, 'dark');

    expect(brandPal.isDark).toBe(false);
    expect(brandPal.slideBg).toBe(brand.slideBgColor);
    expect(lightPal.isDark).toBe(false);
    expect(lightPal.slideBg).toBe('#F8FAFC');
    expect(darkPal.isDark).toBe(true);
    expect(darkPal.slideBg).toBe('#0B1424');
    expect(darkPal.textPrimary).toBe('#F8FAFC');
  });

  it('reorders slides immutably without losing elements', () => {
    const input = ['a', 'b', 'c', 'd'];
    expect(reorderSlides(input, 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(reorderSlides(input, 3, 1)).toEqual(['a', 'd', 'b', 'c']);
    expect(reorderSlides(input, -1, 2)).toEqual(['a', 'b', 'c', 'd']);
    expect(input).toEqual(['a', 'b', 'c', 'd']);
  });

  it('applies per-install titleOverride without mutating the master play', () => {
    const play = createNewPlay();
    play.metadata.name = '64 Stick';
    const slideWithOverride = createPlayCardSlide(play.id, '64 Stick (Boundary)');
    const slideDefault = createPlayCardSlide(play.id);

    expect(getPlayCardTitle(slideWithOverride, play)).toBe('64 Stick (Boundary)');
    expect(getPlayCardTitle(slideDefault, play)).toBe('64 Stick');
    expect(play.metadata.name).toBe('64 Stick');
    expect(getPlayCardTitle(slideDefault, undefined)).toBe('Missing Play');
  });

  it('computes grid capacity, logo filenames, brand resolution, and contrast text', () => {
    expect(getGridSlotCapacity('2x2')).toBe(4);
    expect(getGridSlotCapacity('3x2')).toBe(6);

    expect(sanitizeBrandLogoFileName('barons varsity!', 'crest.svg', 1000)).toBe(
      'baronsvarsity-1000.svg',
    );
    expect(sanitizeBrandLogoFileName('team1', 'bad.exe', 2000)).toBe('team1-2000.png');

    const config = createDefaultConfig();
    const bantam = createBrandProfile('Barons Bantam');
    config.brands.push(bantam);
    config.activeBrandId = bantam.id;

    expect(resolveBrandForInstall(config, 'default-studio').id).toBe('default-studio');
    expect(resolveBrandForInstall(config, 'missing-id').id).toBe(bantam.id);
    expect(resolveBrandForInstall(null).primaryColor).toBe('#0F223D');

    expect(getContrastTextColor('#0F223D')).toBe('#FFFFFF');
    expect(getContrastTextColor('#F3F4F6')).toBe('#0F172A');
  });

  it('resolves custom canvas player labels for roles and install slides', () => {
    const play = createNewPlay();
    // Simulate coach renaming W -> X, F -> W, RB -> B, H -> S, Slot -> Y
    play.canvas.offense = play.canvas.offense.map((p) => {
      if (p.roleKey === 'W') return { ...p, label: 'X' };
      if (p.roleKey === 'F') return { ...p, label: 'W' };
      if (p.roleKey === 'RB') return { ...p, label: 'B' };
      if (p.roleKey === 'H') return { ...p, label: 'S' };
      if (p.roleKey === 'Slot') return { ...p, label: 'y' };
      return p;
    });

    expect(resolveAssignmentRoleLabel('OL', play.canvas.offense, 'OL')).toBe('OL');
    expect(resolveAssignmentRoleLabel('W', play.canvas.offense, 'W')).toBe('X');
    expect(resolveAssignmentRoleLabel('F', play.canvas.offense, 'F')).toBe('W');
    expect(resolveAssignmentRoleLabel('RB', play.canvas.offense, 'RB')).toBe('B');
    // Unchanged roleKey returns clean player label without parenthetical suffixes
    expect(resolveAssignmentRoleLabel('Z', play.canvas.offense, 'Z')).toBe('Z');
    // Uppercase formatting for 1-Play Install Cards
    expect(
      resolveAssignmentRoleLabel('Slot', play.canvas.offense, 'SLOT', {
        uppercase: true,
      }),
    ).toBe('Y');
    // Missing offense falls back to clean default label
    expect(resolveAssignmentRoleLabel('W', undefined, 'W')).toBe('W');
  });

  it('stores team/topic labels and filters installs accurately', () => {
    const brands = [
      {
        id: 'b-barons',
        name: 'Saint-Bruno Barons',
        primaryColor: '#0F223D',
        accentColor: '#B91C1C',
        slideBgColor: '#F3F4F6',
      },
      {
        id: 'b-lions',
        name: 'Lions U18',
        primaryColor: '#1E293B',
        accentColor: '#2563EB',
        slideBgColor: '#F8FAFC',
      },
    ];

    const i1 = createNewInstallManifest({
      title: 'Day 1 — Base Formations',
      teamLevel: 'Varsity',
      brandId: 'b-barons',
      teamLabels: ['Barons', 'barons', ' Offense '],
      topics: ['Formations & Motions', 'Pass Game', 'pass game'],
      includeCover: true,
    });
    expect(i1.teamLabels).toEqual(['Barons', 'Offense']);
    expect(i1.topics).toEqual(['Formations & Motions', 'Pass Game']);

    const i2 = createNewInstallManifest({
      title: 'Day 2 — Ground Attack',
      teamLevel: 'U18',
      brandId: 'b-lions',
      teamLabels: ['Junior'],
      topics: ['Run Game'],
      includeCover: true,
    });

    const catalog = [i1, i2];
    const opts = collectInstallFilterOptions(
      catalog,
      brands,
      ['Barons'],
      ['Run Game', 'Red Zone / Goal Line'],
    );
    expect(opts.teams).toContain('Saint-Bruno Barons');
    expect(opts.teams).toContain('Barons');
    expect(opts.teams).toContain('Offense');
    expect(opts.teams).toContain('Junior');
    expect(opts.topics).toEqual([
      'Run Game',
      'Red Zone / Goal Line',
      'Formations & Motions',
      'Pass Game',
    ]);

    // Filter by brand name (OR team label)
    const teamFilter = {
      ...createEmptyInstallFilterState(),
      teams: ['saint-bruno barons'],
    };
    expect(filterInstalls(catalog, teamFilter, brands).map((i) => i.id)).toEqual([
      i1.id,
    ]);
    expect(countActiveInstallFilters(teamFilter)).toBe(1);

    // Filter by topic
    const topicFilter = {
      ...createEmptyInstallFilterState(),
      topics: ['Run Game'],
    };
    expect(filterInstalls(catalog, topicFilter, brands).map((i) => i.id)).toEqual([
      i2.id,
    ]);

    // Search matches title, team, topic, or slide title (including new slide types)
    i2.slides.push(createThreeColumnCardsSlide('Three Phase Matrix', 'Special Install'));
    expect(
      filterInstalls(
        catalog,
        { ...createEmptyInstallFilterState(), search: 'formations & motions' },
        brands,
      ).map((i) => i.id),
    ).toEqual([i1.id]);
    expect(
      filterInstalls(
        catalog,
        { ...createEmptyInstallFilterState(), search: 'three phase matrix' },
        brands,
      ).map((i) => i.id),
    ).toEqual([i2.id]);

    // AND across team and topic
    expect(
      filterInstalls(
        catalog,
        { search: '', teams: ['Barons'], topics: ['Run Game'] },
        brands,
      ),
    ).toHaveLength(0);
  });

  it('sizes every diagram slot within <=3% of 1300x720 aspect ratio and inside 1920x956 bounds', () => {
    const assertAspectFit = (innerW: number, innerH: number, label: string) => {
      const boxRatio = innerW / innerH;
      const waste = Math.abs(boxRatio - DIAGRAM_ASPECT_RATIO) / DIAGRAM_ASPECT_RATIO;
      expect(waste, `${label} waste (${innerW}x${innerH})`).toBeLessThanOrEqual(0.03);
    };

    // 1. diagram-notes
    for (const ratio of ['diagram-wide', 'balanced', 'notes-wide'] as const) {
      const g = computeDiagramNotesLayout(ratio);
      expect(g.pad * 2 + g.diagW + g.gap + g.notesW).toBeLessThanOrEqual(1920);
      expect(g.pad * 2 + g.diagCardH + g.bottomGap + g.bottomBoxH).toBeLessThanOrEqual(956);
      assertAspectFit(
        g.diagW - g.diagCardPad * 2,
        g.diagCardH - g.diagCardPad * 2,
        `diagram-notes:${ratio}`,
      );
    }

    // 2. diagram-spotlight
    for (const size of ['compact', 'balanced', 'tall'] as const) {
      const g = computeDiagramSpotlightLayout(size);
      expect(g.pad * 2 + g.diagW + g.gap + g.summaryW).toBeLessThanOrEqual(1920);
      expect(g.pad * 2 + g.heroH + g.gap + g.bottomH).toBeLessThanOrEqual(956);
      assertAspectFit(
        g.diagW - g.diagCardPad * 2,
        g.heroH - g.diagCardPad * 2,
        `diagram-spotlight:${size}`,
      );
    }

    // 3. dual-diagram-notes
    for (const ratio of ['diagram-wide', 'balanced', 'notes-wide'] as const) {
      const g = computeDualDiagramLayout(ratio);
      expect(g.pad * 2 + g.diagW + g.gap + g.notesW).toBeLessThanOrEqual(1920);
      expect(g.pad * 2 + g.slotH * 2 + g.slotGap).toBeLessThanOrEqual(956);
      assertAspectFit(
        g.diagW - g.imgPad * 2,
        g.slotH - g.titleH - g.captionH - g.imgPad * 2,
        `dual-diagram-notes:${ratio}`,
      );
    }

    // 4. triple-diagram-notes (row + stack)
    for (const mode of ['top-row', 'bottom-row'] as const) {
      const g = computeTripleDiagramLayout(mode);
      if (g.mode !== 'row') throw new Error('Expected row mode');
      expect(g.pad * 2 + g.cardW * 3 + g.gap * 2).toBeLessThanOrEqual(1920);
      expect(g.pad * 2 + g.diagRowH + g.gap + g.notesRowH).toBeLessThanOrEqual(956);
      assertAspectFit(
        g.cardW - g.imgPad * 2,
        g.diagRowH - g.titleH - g.captionH - g.imgPad * 2,
        `triple-diagram-notes:${mode}`,
      );
    }
    for (const mode of ['left-stack', 'right-stack'] as const) {
      const g = computeTripleDiagramLayout(mode);
      if (g.mode !== 'stack') throw new Error('Expected stack mode');
      expect(g.pad * 2 + g.diagColW + g.colGap + g.notesColW).toBeLessThanOrEqual(1920);
      expect(g.pad * 2 + g.slotH * 3 + g.slotGap * 2).toBeLessThanOrEqual(956);
      assertAspectFit(
        g.diagColW - g.imgPad * 2,
        g.slotH - g.titleH - g.captionH - g.imgPad * 2,
        `triple-diagram-notes:${mode}`,
      );
    }

    // 5. play-card
    const pc = computePlayCardLayout();
    expect(pc.pad * 2 + pc.leftW + pc.gap + pc.rightW).toBeLessThanOrEqual(1920);
    expect(pc.pad * 2 + pc.diagH + pc.notesGap + pc.notesH).toBeLessThanOrEqual(956);
    assertAspectFit(pc.leftW - pc.diagPad * 2, pc.diagH - pc.diagPad * 2, 'play-card');

    // 6. play-comparison
    const cmp = computePlayComparisonLayout();
    expect(cmp.pad * 2 + cmp.cardW * 2 + cmp.gap).toBeLessThanOrEqual(1920);
    expect(cmp.pad * 2 + cmp.cardH + cmp.notesGap + cmp.notesH).toBeLessThanOrEqual(956);
    assertAspectFit(
      cmp.cardW - cmp.imgPad * 2,
      cmp.cardH - cmp.headerH - cmp.footerH - cmp.imgPad * 2,
      'play-comparison',
    );

    // 7. play-grid
    const g2 = computePlayGridLayout('2x2');
    if (g2.gridLayout !== '2x2') throw new Error('Expected 2x2');
    expect(g2.pad * 2 + g2.gridW + g2.notesGap + g2.notesW).toBeLessThanOrEqual(1920);
    expect(g2.pad * 2 + g2.cellH * 2 + g2.gap).toBeLessThanOrEqual(956);
    assertAspectFit(
      g2.cellW - g2.imgPad * 2,
      g2.cellH - g2.headerH - g2.imgPad * 2,
      'play-grid:2x2',
    );

    const g3 = computePlayGridLayout('3x2');
    if (g3.gridLayout !== '3x2') throw new Error('Expected 3x2');
    expect(g3.pad * 2 + g3.cellW * 3 + g3.gap * 2).toBeLessThanOrEqual(1920);
    expect(g3.pad * 2 + g3.gridH + g3.footerGap + g3.footerH).toBeLessThanOrEqual(956);
    assertAspectFit(
      g3.cellW - g3.imgPad * 2,
      g3.cellH - g3.headerH - g3.imgPad * 2,
      'play-grid:3x2',
    );
  });

  it('creates, resizes, clamps, labels, and lays out table slides cleanly', () => {
    const table = createTableSlide();
    expect(table.type).toBe('table');
    expect(table.headers.length).toBe(4);
    expect(table.rows.length).toBe(4);
    expect(table.highlightFirstColumn).toBe(true);
    expect(getSlideTypeLabel(table)).toBe('Table');

    // Expand preserving existing data
    const expanded = resizeTableSlide(table, 6, 7);
    expect(expanded.headers.length).toBe(6);
    expect(expanded.headers[0]).toBe(table.headers[0]);
    expect(expanded.headers[4]).toBe('Column 5');
    expect(expanded.rows.length).toBe(7);
    expect(expanded.rows[0][1]).toBe(table.rows[0][1]);
    expect(expanded.rows[6]).toEqual(['', '', '', '', '', '']);

    // Shrink + clamp below minimum and above maximum
    const minClamped = resizeTableSlide(expanded, 1, 0);
    expect(minClamped.headers.length).toBe(MIN_TABLE_COLUMNS);
    expect(minClamped.rows.length).toBe(MIN_TABLE_ROWS);
    const maxClamped = resizeTableSlide(table, 20, 30);
    expect(maxClamped.headers.length).toBe(MAX_TABLE_COLUMNS);
    expect(maxClamped.rows.length).toBe(MAX_TABLE_ROWS);

    // Normalize ragged rows
    const ragged = createTableSlide({
      headers: ['A', 'B', 'C'],
      rows: [['only-a']],
    });
    expect(ragged.rows[0]).toEqual(['only-a', '', '']);

    // Layout fits inside 1920x1080 across small and maximum tables
    const small = computeTableSlideLayout({
      colCount: 2,
      rowCount: 2,
      hasIntro: false,
      hasFooter: false,
      scale: 1,
    });
    const large = computeTableSlideLayout({
      colCount: 8,
      rowCount: 12,
      hasIntro: true,
      hasFooter: true,
      scale: 1,
    });
    expect(small.bodyRowH).toBeGreaterThan(large.bodyRowH);
    expect(large.bodyRowH).toBeGreaterThanOrEqual(36);
    expect(large.headerFontSize).toBeGreaterThanOrEqual(15);
    expect(large.bodyFontSize).toBeGreaterThanOrEqual(14);
    expect(large.tableTop + large.tableH + large.footerGap + large.footerH + large.padBottom).toBeLessThanOrEqual(1080);
  });

  it('scales body and intro bullet densities smoothly for high line counts', () => {
    const d4 = computeBodyDensity(4, 24);
    const d8 = computeBodyDensity(8, 24);
    const d12 = computeBodyDensity(12, 24);
    const d18 = computeBodyDensity(18, 24);
    expect(d4.fontSize).toBe(24);
    expect(d8.fontSize).toBeLessThan(d4.fontSize);
    expect(d12.fontSize).toBeLessThan(d8.fontSize);
    expect(d18.fontSize).toBeLessThanOrEqual(d12.fontSize);
    expect(d18.fontSize).toBeGreaterThanOrEqual(14);

    const i3 = computeIntroBulletDensity(3, true, 1);
    const i5 = computeIntroBulletDensity(5, true, 1);
    const i7 = computeIntroBulletDensity(7, true, 1);
    expect(i5.fontSize).toBeLessThan(i3.fontSize);
    expect(i7.fontSize).toBeLessThan(i5.fontSize);
    expect(i7.gap).toBeLessThan(i3.gap);
  });
});
