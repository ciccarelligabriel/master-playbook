import { describe, expect, it } from 'vitest';
import {
  createNewPlay,
  getPlayCategory,
  getShortMotionType,
  getShortRunScheme,
  isRunOptionPlay,
} from '../utils/defaults';
import {
  collectUsedTags,
  countActiveFilters,
  createEmptyFilterState,
  filterPlays,
  mergeUniqueOptions,
} from '../utils/filterPlays';

describe('filterPlays', () => {
  const play1 = createNewPlay();
  play1.id = 'p1';
  play1.metadata.name = '64 Stick';
  play1.metadata.family = 'Stick';
  play1.metadata.formationName = '3x2 Spread';
  play1.metadata.playCategory = 'Pass';
  play1.metadata.tempoBucket = 'Quick';
  play1.metadata.conceptTags = ['Stick', 'Quick Game'];
  play1.metadata.formationTags = ['Spread'];
  play1.metadata.personnel = '10P';
  play1.metadata.routeStructure = '3x2';
  play1.metadata.protection = 'Half-Slide (Boundary Default)';
  play1.metadata.readFilter = 'Split-Field (Numbers/H.B.R.)';
  play1.metadata.direction = 'Base (Field)';
  play1.metadata.coachingPoints = 'Read flat defender H.B.R. on wide side.';

  // Legacy run play with no explicit playCategory (infers Run from tempoBucket)
  const play2 = createNewPlay();
  play2.id = 'p2';
  play2.metadata.name = 'Inside Zone Read';
  play2.metadata.family = 'Zone';
  play2.metadata.formationName = '21P Pro';
  play2.metadata.playCategory = undefined;
  play2.metadata.tempoBucket = 'Run';
  play2.metadata.runScheme = 'Inside Zone (IZ)';
  play2.metadata.runOption = 'Zone Read';
  play2.metadata.runDetails = {
    aimingPoint: 'Play-side A-gap',
    blockingRule: 'Zone double to Mike',
    rbTrack: 'Press LOS, cut vertical',
    readKey: 'BSDE for pull',
  };
  play2.metadata.personnel = '21P';
  play2.metadata.routeStructure = '2x3';
  play2.metadata.protection = '5-Man';
  play2.metadata.readFilter = 'Isolation';
  play2.metadata.direction = 'Flip (Boundary)';
  play2.metadata.coachingPoints = 'Mesh with RB and read unblocked DE.';

  const play3 = createNewPlay();
  play3.id = 'p3';
  play3.metadata.name = 'Four Verticals Switch';
  play3.metadata.family = 'Verts';
  play3.metadata.formationName = '3x3 Trips';
  play3.metadata.playCategory = 'Pass';
  play3.metadata.tempoBucket = 'Deep';
  play3.metadata.conceptTags = ['Verts', 'Shot'];
  play3.metadata.personnel = '11P';
  play3.metadata.routeStructure = '3x3';
  play3.metadata.protection = '6-Man';
  play3.metadata.readFilter = 'Split-Field (Shell)';
  play3.metadata.direction = 'Base (Field)';

  const play4 = createNewPlay();
  play4.id = 'p4';
  play4.metadata.name = 'Counter GT';
  play4.metadata.family = 'Counter';
  play4.metadata.formationName = '12P Pistol';
  play4.metadata.playCategory = 'Run';
  play4.metadata.tempoBucket = 'Run';
  play4.metadata.runScheme = 'Gap Scheme (Gap)';
  play4.metadata.runOption = 'None (Base Run)';
  play4.metadata.runDetails = {
    aimingPoint: 'Inside hip of kick-out block',
    blockingRule: 'BSG kicks EMLOS, BST wraps PSLB',
    rbTrack: 'Downhill behind wrap',
    readKey: 'No read — base handoff',
  };
  play4.metadata.personnel = '12P';
  play4.metadata.routeStructure = '2x3';
  play4.metadata.direction = 'Base (Field)';

  const play5 = createNewPlay();
  play5.id = 'p5';
  play5.metadata.name = 'Quads Right Field';
  play5.metadata.family = 'Quads';
  play5.metadata.formationName = '4x2 Quads';
  play5.metadata.playCategory = 'Formation';
  play5.metadata.formationTags = ['Quads', 'Bunch'];
  play5.metadata.routeStructure = '4x2';
  play5.metadata.personnel = '10P';
  play5.metadata.direction = 'Base (Field)';
  play5.metadata.formationDetails = {
    strengthCall: 'Four receivers to wide field',
    alignmentRules: 'Stack #2 and #3 outside hash',
    hashAdjustments: 'Middle aligns right',
    stressPoints: 'Forces boundary solo coverage check',
  };

  const play6 = createNewPlay();
  play6.id = 'p6';
  play6.metadata.name = 'Slot Forward Waggle';
  play6.metadata.family = 'Waggle';
  play6.metadata.formationName = '3x2 Spread';
  play6.metadata.playCategory = 'Motion';
  play6.metadata.motionType = 'Waggle (Forward)';
  play6.metadata.personnel = '10P';
  play6.metadata.direction = 'Base (Field)';
  play6.metadata.motionDetails = {
    motionPlayer: 'Field Slot starts 3 yds off LOS',
    timingCue: 'Full-speed cross at cadence word Set',
    manZoneTell: 'DB chases horizontally equals Man',
    leverageGoal: 'Gain vertical head start into seam',
  };

  const play7 = createNewPlay();
  play7.id = 'p7';
  play7.metadata.name = 'Half-Slide 60 Boundary';
  play7.metadata.family = 'Half-Slide';
  play7.metadata.formationName = '3x2 Spread';
  play7.metadata.playCategory = 'Pass Protection';
  play7.metadata.protection = 'Half-Slide (Boundary Default)';
  play7.metadata.protectionCall = '60 Slide Left';
  play7.metadata.personnel = '10P';
  play7.metadata.direction = 'Base (Field)';
  play7.metadata.protectionDetails = {
    slideDirection: '3-man slide away from field',
    manSideRules: 'BOB play-side G/T, RB scans Will-Sam',
    hotSightRules: 'Edge pressure alerts slant/flare hot',
    blitzAdjustments: 'Odd front Center calls Mike',
  };

  const catalog = [play1, play2, play3, play4, play5, play6, play7];

  it('matches instant text search across pass, run, formation, motion, and protection details', () => {
    expect(
      filterPlays(catalog, { ...createEmptyFilterState(), search: 'mesh' }).map((p) => p.id),
    ).toEqual(['p2']);

    expect(
      filterPlays(catalog, { ...createEmptyFilterState(), search: '3x3 trips' }).map(
        (p) => p.id,
      ),
    ).toEqual(['p3']);

    expect(
      filterPlays(catalog, { ...createEmptyFilterState(), search: 'H.B.R.' }).map((p) => p.id),
    ).toEqual(['p1']);

    expect(
      filterPlays(catalog, { ...createEmptyFilterState(), search: 'bsde for pull' }).map(
        (p) => p.id,
      ),
    ).toEqual(['p2']);

    expect(
      filterPlays(catalog, { ...createEmptyFilterState(), search: 'bst wraps pslb' }).map(
        (p) => p.id,
      ),
    ).toEqual(['p4']);

    expect(
      filterPlays(catalog, {
        ...createEmptyFilterState(),
        search: 'boundary solo coverage',
      }).map((p) => p.id),
    ).toEqual(['p5']);

    expect(
      filterPlays(catalog, {
        ...createEmptyFilterState(),
        search: 'cadence word set',
      }).map((p) => p.id),
    ).toEqual(['p6']);

    expect(
      filterPlays(catalog, {
        ...createEmptyFilterState(),
        search: 'bob play-side g/t',
      }).map((p) => p.id),
    ).toEqual(['p7']);
  });

  it('filters all 5 play categories including legacy tempoBucket inference', () => {
    expect(getPlayCategory(play2.metadata)).toBe('Run');
    expect(getShortRunScheme('Inside Zone (IZ)')).toBe('IZ');
    expect(getShortRunScheme('Outside Zone (OZ)')).toBe('OZ');
    expect(getShortRunScheme('Gap Scheme (Gap)')).toBe('Gap');
    expect(getShortMotionType('Waggle (Forward)')).toBe('Waggle');
    expect(isRunOptionPlay('Zone Read')).toBe(true);
    expect(isRunOptionPlay('None (Base Run)')).toBe(false);

    expect(
      filterPlays(catalog, { ...createEmptyFilterState(), playCategory: ['Run'] }).map(
        (p) => p.id,
      ),
    ).toEqual(['p2', 'p4']);
    expect(
      filterPlays(catalog, { ...createEmptyFilterState(), playCategory: ['Pass'] }).map(
        (p) => p.id,
      ),
    ).toEqual(['p1', 'p3']);
    expect(
      filterPlays(catalog, {
        ...createEmptyFilterState(),
        playCategory: ['Formation'],
      }).map((p) => p.id),
    ).toEqual(['p5']);
    expect(
      filterPlays(catalog, {
        ...createEmptyFilterState(),
        playCategory: ['Motion'],
      }).map((p) => p.id),
    ).toEqual(['p6']);
    expect(
      filterPlays(catalog, {
        ...createEmptyFilterState(),
        playCategory: ['Pass Protection'],
      }).map((p) => p.id),
    ).toEqual(['p7']);
  });

  it('filters by runScheme, runOption, formationTags, conceptTags, and motionType', () => {
    expect(
      filterPlays(catalog, {
        ...createEmptyFilterState(),
        runScheme: ['Inside Zone (IZ)'],
      }).map((p) => p.id),
    ).toEqual(['p2']);

    expect(
      filterPlays(catalog, {
        ...createEmptyFilterState(),
        runScheme: ['Gap Scheme (Gap)'],
      }).map((p) => p.id),
    ).toEqual(['p4']);

    expect(
      filterPlays(catalog, {
        ...createEmptyFilterState(),
        runScheme: ['Outside Zone (OZ)'],
      }),
    ).toHaveLength(0);

    const optionOnly = {
      ...createEmptyFilterState(),
      runOption: ['Zone Read', 'Triple Option'],
    };
    expect(filterPlays(catalog, optionOnly).map((p) => p.id)).toEqual(['p2']);
    expect(countActiveFilters(optionOnly)).toBe(2);

    const formationTagFilter = {
      ...createEmptyFilterState(),
      formationTags: ['bunch'],
    };
    expect(filterPlays(catalog, formationTagFilter).map((p) => p.id)).toEqual(['p5']);
    expect(countActiveFilters(formationTagFilter)).toBe(1);

    const conceptTagFilter = {
      ...createEmptyFilterState(),
      conceptTags: ['stick'],
    };
    expect(filterPlays(catalog, conceptTagFilter).map((p) => p.id)).toEqual(['p1']);
    expect(countActiveFilters(conceptTagFilter)).toBe(1);

    const motionFilter = {
      ...createEmptyFilterState(),
      motionType: ['Waggle (Forward)'],
    };
    expect(filterPlays(catalog, motionFilter).map((p) => p.id)).toEqual(['p6']);
    expect(countActiveFilters(motionFilter)).toBe(1);

    // Search also matches tags
    expect(
      filterPlays(catalog, { ...createEmptyFilterState(), search: 'quick game' }).map(
        (p) => p.id,
      ),
    ).toEqual(['p1']);

    // mergeUniqueOptions deduplicates case-insensitively and preserves order
    expect(mergeUniqueOptions(['Bunch', 'Stack'], ['bunch', 'Empty'])).toEqual([
      'Bunch',
      'Stack',
      'Empty',
    ]);
    expect(collectUsedTags(catalog).formationTags).toEqual(['Bunch', 'Quads', 'Spread']);
  });

  it('scopes protection, tempoBucket, readFilter, and routeStructure to relevant categories', () => {
    // Half-Slide matches Pass (p1) and Pass Protection (p7), NOT Run/Formation/Motion defaults
    expect(
      filterPlays(catalog, {
        ...createEmptyFilterState(),
        protection: ['Half-Slide (Boundary Default)'],
      }).map((p) => p.id),
    ).toEqual(['p1', 'p7']);

    // Quick tempo matches Pass (p1), NOT Formation (p5), Motion (p6), or Pass Protection (p7)
    expect(
      filterPlays(catalog, {
        ...createEmptyFilterState(),
        tempoBucket: ['Quick'],
      }).map((p) => p.id),
    ).toEqual(['p1']);

    // routeStructure 3x2 matches Pass (p1), NOT Motion (p6) or Pass Protection (p7)
    expect(
      filterPlays(catalog, {
        ...createEmptyFilterState(),
        routeStructure: ['3x2'],
      }).map((p) => p.id),
    ).toEqual(['p1']);

    // readFilter matches Pass only (not default values on Formation/Motion/Protection)
    expect(
      filterPlays(catalog, {
        ...createEmptyFilterState(),
        readFilter: ['Split-Field (Numbers/H.B.R.)'],
      }).map((p) => p.id),
    ).toEqual(['p1']);
  });

  it('applies OR logic within a filter category and AND logic across categories', () => {
    const filters = {
      ...createEmptyFilterState(),
      tempoBucket: ['Quick', 'Deep'], // OR within category -> p1, p3
      direction: ['Base (Field)'], // AND with direction -> p1, p3
      personnel: ['10P'], // AND with personnel -> only p1
    };

    expect(filterPlays(catalog, filters).map((p) => p.id)).toEqual(['p1']);
    expect(countActiveFilters(filters)).toBe(4);
  });

  it('returns all plays when filters are cleared', () => {
    const empty = createEmptyFilterState();
    expect(countActiveFilters(empty)).toBe(0);
    expect(filterPlays(catalog, empty)).toHaveLength(7);
  });

  it('filters favoritesOnly using Set or array and combines with other filters', () => {
    const favFilters = {
      ...createEmptyFilterState(),
      favoritesOnly: true,
    };
    expect(countActiveFilters(favFilters)).toBe(1);
    expect(filterPlays(catalog, favFilters)).toEqual([]);
    expect(filterPlays(catalog, favFilters, new Set(['p1', 'p3'])).map((p) => p.id)).toEqual([
      'p1',
      'p3',
    ]);
    expect(filterPlays(catalog, favFilters, ['p2', 'p4']).map((p) => p.id)).toEqual([
      'p2',
      'p4',
    ]);

    const combined = {
      ...favFilters,
      playCategory: ['Pass' as const],
    };
    expect(countActiveFilters(combined)).toBe(2);
    expect(
      filterPlays(catalog, combined, new Set(['p1', 'p2', 'p3'])).map((p) => p.id),
    ).toEqual(['p1', 'p3']);
  });
});
