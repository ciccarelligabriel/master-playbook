import { describe, expect, it } from 'vitest';
import {
  createNewPlay,
  getPlayCategory,
  getShortRunScheme,
  isRunOptionPlay,
} from '../utils/defaults';
import {
  countActiveFilters,
  createEmptyFilterState,
  filterPlays,
} from '../utils/filterPlays';

describe('filterPlays', () => {
  const play1 = createNewPlay();
  play1.id = 'p1';
  play1.metadata.name = '64 Stick';
  play1.metadata.family = 'Stick';
  play1.metadata.formationName = '3x2 Spread';
  play1.metadata.playCategory = 'Pass';
  play1.metadata.tempoBucket = 'Quick';
  play1.metadata.tier = 'Tier 1 (Foundation)';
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
  play2.metadata.tier = 'Tier 1 (Foundation)';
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
  play3.metadata.tier = 'Tier 2 (Expansion)';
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
  play4.metadata.tier = 'Tier 1 (Foundation)';
  play4.metadata.personnel = '12P';
  play4.metadata.direction = 'Base (Field)';

  const catalog = [play1, play2, play3, play4];

  it('matches instant text search across pass and run details', () => {
    const f1 = { ...createEmptyFilterState(), search: 'mesh' };
    expect(filterPlays(catalog, f1).map((p) => p.id)).toEqual(['p2']);

    const f2 = { ...createEmptyFilterState(), search: '3x3 trips' };
    expect(filterPlays(catalog, f2).map((p) => p.id)).toEqual(['p3']);

    const f3 = { ...createEmptyFilterState(), search: 'H.B.R.' };
    expect(filterPlays(catalog, f3).map((p) => p.id)).toEqual(['p1']);

    const f4 = { ...createEmptyFilterState(), search: 'bsde for pull' };
    expect(filterPlays(catalog, f4).map((p) => p.id)).toEqual(['p2']);

    const f5 = { ...createEmptyFilterState(), search: 'bst wraps pslb' };
    expect(filterPlays(catalog, f5).map((p) => p.id)).toEqual(['p4']);
  });

  it('filters Run vs Pass plays including legacy tempoBucket inference', () => {
    expect(getPlayCategory(play2.metadata)).toBe('Run');
    expect(getShortRunScheme('Inside Zone (IZ)')).toBe('IZ');
    expect(getShortRunScheme('Outside Zone (OZ)')).toBe('OZ');
    expect(getShortRunScheme('Gap Scheme (Gap)')).toBe('Gap');
    expect(isRunOptionPlay('Zone Read')).toBe(true);
    expect(isRunOptionPlay('None (Base Run)')).toBe(false);

    const runOnly = { ...createEmptyFilterState(), playCategory: ['Run' as const] };
    expect(filterPlays(catalog, runOnly).map((p) => p.id)).toEqual(['p2', 'p4']);

    const passOnly = { ...createEmptyFilterState(), playCategory: ['Pass' as const] };
    expect(filterPlays(catalog, passOnly).map((p) => p.id)).toEqual(['p1', 'p3']);
  });

  it('filters by runScheme and runOption and excludes base non-option runs', () => {
    const izOnly = {
      ...createEmptyFilterState(),
      runScheme: ['Inside Zone (IZ)' as const],
    };
    expect(filterPlays(catalog, izOnly).map((p) => p.id)).toEqual(['p2']);

    const gapOnly = {
      ...createEmptyFilterState(),
      runScheme: ['Gap Scheme (Gap)' as const],
    };
    expect(filterPlays(catalog, gapOnly).map((p) => p.id)).toEqual(['p4']);

    const ozOnly = {
      ...createEmptyFilterState(),
      runScheme: ['Outside Zone (OZ)' as const],
    };
    expect(filterPlays(catalog, ozOnly)).toHaveLength(0);

    const optionOnly = {
      ...createEmptyFilterState(),
      runOption: ['Zone Read' as const, 'Triple Option' as const],
    };
    expect(filterPlays(catalog, optionOnly).map((p) => p.id)).toEqual(['p2']);
    expect(countActiveFilters(optionOnly)).toBe(2);
  });

  it('applies OR logic within a filter category and AND logic across categories', () => {
    const filters = {
      ...createEmptyFilterState(),
      tempoBucket: ['Quick' as const, 'Deep' as const], // OR within category -> p1, p3
      direction: ['Base (Field)' as const], // AND with direction -> p1, p3
      tier: ['Tier 1 (Foundation)' as const], // AND with tier -> only p1
    };

    expect(filterPlays(catalog, filters).map((p) => p.id)).toEqual(['p1']);
    expect(countActiveFilters(filters)).toBe(4);
  });

  it('returns all plays when filters are cleared', () => {
    const empty = createEmptyFilterState();
    expect(countActiveFilters(empty)).toBe(0);
    expect(filterPlays(catalog, empty)).toHaveLength(4);
  });
});
