import { describe, expect, it } from 'vitest';
import type { PlayDocument } from '../types/playbook';
import { createNewPlay } from '../utils/defaults';
import {
  addFormationDiagramsToPlaybook,
  addPhaseToPlaybook,
  addPlaysToPlaybookSection,
  addSectionToPhase,
  applyGatheredConceptsToPlaybook,
  buildFormationConceptMatrix,
  countUnsyncedPlaysForGroup,
  createNewPlaybookPlan,
  gatherConceptVariations,
  generateInstallManifestFromPhase,
  generateInstallManifestFromPlaybook,
  getPlaybookStats,
  inferCategoryForSectionName,
  movePlayBetweenSections,
  playMatchesConcept,
  playMatchesFormation,
  reorderPlaybookPhases,
  reorderPlaysInSection,
  syncConceptGroupFromLibrary,
} from '../utils/playbookBuilder';

function makePlay(opts: {
  id: string;
  name: string;
  formationName: string;
  category?: PlayDocument['metadata']['playCategory'];
  family?: string;
  conceptTags?: string[];
  formationTags?: string[];
  runScheme?: PlayDocument['metadata']['runScheme'];
  runOption?: PlayDocument['metadata']['runOption'];
  motionType?: PlayDocument['metadata']['motionType'];
}): PlayDocument {
  const play = createNewPlay();
  play.id = opts.id;
  play.metadata.name = opts.name;
  play.metadata.formationName = opts.formationName;
  play.metadata.playCategory = opts.category ?? 'Run';
  play.metadata.family = opts.family ?? '';
  play.metadata.conceptTags = opts.conceptTags ?? [];
  play.metadata.formationTags = opts.formationTags ?? [];
  if (opts.runScheme) play.metadata.runScheme = opts.runScheme;
  if (opts.runOption) play.metadata.runOption = opts.runOption;
  if (opts.motionType) play.metadata.motionType = opts.motionType;
  return play;
}

describe('playbookBuilder', () => {
  it('supports concept-starter, single-bucket, empty, and legacy phaseCount presets', () => {
    const starter = createNewPlaybookPlan({
      title: '2026 Offense',
      selectedFormations: ['Trips', 'Twins', 'trips'],
    });
    expect(starter.organizationMode).toBe('concept-buckets');
    expect(starter.selectedFormations).toEqual(['Trips', 'Twins']);
    expect(starter.phases.map((p) => p.name)).toEqual([
      'Base Formations',
      'Run Concepts',
      'Pass Concepts',
      'Protection & Motion',
    ]);

    const single = createNewPlaybookPlan({
      title: 'Single Package',
      starterPreset: 'single-bucket',
    });
    expect(single.phases).toHaveLength(1);
    expect(single.phases[0].name).toBe('Core Package');
    expect(single.phases[0].sections).toEqual([]);

    const empty = createNewPlaybookPlan({
      title: 'Blank',
      starterPreset: 'empty',
    });
    expect(empty.phases).toEqual([]);

    const legacy = createNewPlaybookPlan({
      title: 'Legacy',
      phaseCount: 4,
    });
    expect(legacy.phases).toHaveLength(4);
    expect(legacy.phases.map((p) => p.name)).toEqual([
      'Install 1',
      'Install 2',
      'Install 3',
      'Install 4',
    ]);
    expect(legacy.phases[0].sections.map((s) => s.name)).toEqual([
      'Formations',
      'Motion',
      'Run',
      'Pass',
      'Protection',
    ]);
  });

  it('infers picker categories from section names', () => {
    expect(inferCategoryForSectionName('Formations')).toBe('Formation');
    expect(inferCategoryForSectionName('Motion & Shifts')).toBe('Motion');
    expect(inferCategoryForSectionName('Run Game')).toBe('Run');
    expect(inferCategoryForSectionName('Stretch Variations')).toBe('Run');
    expect(inferCategoryForSectionName('Pass Concepts')).toBe('Pass');
    expect(inferCategoryForSectionName('Pass Protection')).toBe('Pass Protection');
    expect(inferCategoryForSectionName('Red Zone Specials')).toBe('All');
  });

  it('supports adding/reordering buckets, groups, and moving/reordering plays', () => {
    let plan = createNewPlaybookPlan({ title: 'Base', phaseCount: 4 });
    plan = addPhaseToPlaybook(plan, 'Install 5');
    expect(plan.phases).toHaveLength(5);

    plan = reorderPlaybookPhases(plan, 4, 0);
    expect(plan.phases[0].name).toBe('Install 5');

    const p1 = plan.phases[1];
    plan = addSectionToPhase(plan, p1.id, 'Screens');
    expect(plan.phases[1].sections.at(-1)?.name).toBe('Screens');

    const runSec = p1.sections.find((s) => s.name === 'Run')!;
    const passSec = p1.sections.find((s) => s.name === 'Pass')!;
    plan = addPlaysToPlaybookSection(plan, p1.id, runSec.id, ['p1', 'p2', 'p1']);
    expect(plan.phases[1].sections.find((s) => s.id === runSec.id)?.playIds).toEqual([
      'p1',
      'p2',
    ]);

    plan = reorderPlaysInSection(plan, p1.id, runSec.id, 1, 0);
    expect(plan.phases[1].sections.find((s) => s.id === runSec.id)?.playIds).toEqual([
      'p2',
      'p1',
    ]);

    plan = movePlayBetweenSections(plan, {
      playId: 'p1',
      fromPhaseId: p1.id,
      fromSectionId: runSec.id,
      toPhaseId: p1.id,
      toSectionId: passSec.id,
    });
    expect(plan.phases[1].sections.find((s) => s.id === runSec.id)?.playIds).toEqual(['p2']);
    expect(plan.phases[1].sections.find((s) => s.id === passSec.id)?.playIds).toEqual(['p1']);
  });

  it('matches formations accurately without cross-matching directional variants', () => {
    const tripsRight = makePlay({
      id: 'p1',
      name: 'Trips Right Stretch',
      formationName: 'Trips Right',
      formationTags: ['3x1'],
    });
    expect(playMatchesFormation(tripsRight, 'Trips')).toBe(true);
    expect(playMatchesFormation(tripsRight, 'Trips Right')).toBe(true);
    expect(playMatchesFormation(tripsRight, '3x1')).toBe(true);
    expect(playMatchesFormation(tripsRight, 'Trips Left')).toBe(false);
    expect(playMatchesFormation(tripsRight, 'Twins')).toBe(false);
  });

  it('matches concepts across tags, family, run scheme/option, motion, and name while excluding untagged formations', () => {
    const stretchRun = makePlay({
      id: 'r1',
      name: 'Trips OZ Wide',
      formationName: 'Trips',
      category: 'Run',
      conceptTags: ['Stretch'],
      runScheme: 'Outside Zone (OZ)',
    });
    const jetMotion = makePlay({
      id: 'm1',
      name: 'Bunch Fly Sweep',
      formationName: 'Bunch',
      category: 'Motion',
      motionType: 'Jet',
    });
    const untaggedFormation = makePlay({
      id: 'f1',
      name: 'Trips Stretch Alignment',
      formationName: 'Trips',
      category: 'Formation',
    });

    expect(playMatchesConcept(stretchRun, 'Stretch')).toBe(true);
    expect(playMatchesConcept(stretchRun, 'Outside Zone')).toBe(true);
    expect(playMatchesConcept(jetMotion, 'Jet')).toBe(true);
    expect(playMatchesConcept(untaggedFormation, 'Stretch')).toBe(false);
  });

  it('gathers Stretch, Jet, and Toss variations across selected formations and applies all grouping modes', () => {
    const plays = [
      makePlay({ id: 'trips-stretch', name: 'Trips Stretch', formationName: 'Trips Right', conceptTags: ['Stretch'] }),
      makePlay({ id: 'twins-stretch', name: 'Twins Stretch', formationName: 'Twins', conceptTags: ['Stretch'] }),
      makePlay({ id: 'trips-jet', name: 'Trips Jet', formationName: 'Trips Right', category: 'Motion', motionType: 'Jet', conceptTags: ['Jet'] }),
      makePlay({ id: 'bunch-toss', name: 'Bunch Toss', formationName: 'Bunch', conceptTags: ['Toss'] }),
      makePlay({ id: 'empty-stretch', name: 'Empty Stretch', formationName: 'Empty', conceptTags: ['Stretch'] }),
      makePlay({ id: 'trips-stick', name: 'Trips Stick', formationName: 'Trips Right', category: 'Pass', conceptTags: ['Stick'] }),
      makePlay({ id: 'form-trips', name: 'Trips Base', formationName: 'Trips Right', category: 'Formation' }),
    ];

    const gathered = gatherConceptVariations({
      plays,
      formations: ['Trips', 'Twins', 'Bunch'],
      concepts: ['Stretch', 'Jet', 'Toss'],
    });
    expect(gathered.groups.map((g) => g.concept)).toEqual(['Stretch', 'Jet', 'Toss']);
    expect(gathered.groups[0].plays.map((p) => p.id)).toEqual([
      'trips-stretch',
      'twins-stretch',
    ]);
    expect(gathered.groups[1].plays.map((p) => p.id)).toEqual(['trips-jet']);
    expect(gathered.groups[2].plays.map((p) => p.id)).toEqual(['bunch-toss']);
    expect(gathered.uniquePlayIds).not.toContain('empty-stretch');
    expect(gathered.uniquePlayIds).not.toContain('trips-stick');

    const groupPayload = gathered.groups.map((g) => ({
      concept: g.concept,
      playIds: g.plays.map((p) => p.id),
    }));

    // 1. new-combined-bucket
    const base = createNewPlaybookPlan({
      title: 'Team Plan',
      selectedFormations: ['Trips', 'Twins', 'Bunch'],
      starterPreset: 'empty',
    });
    const combined = applyGatheredConceptsToPlaybook(base, {
      mode: 'new-combined-bucket',
      bucketName: 'Perimeter Run Package',
      bucketCategory: 'Package',
      groups: groupPayload,
    });
    expect(combined.createdBucketIds).toHaveLength(1);
    expect(combined.addedPlayCount).toBe(4);
    expect(combined.plan.phases[0].sections.map((s) => s.name)).toEqual([
      'Stretch',
      'Jet',
      'Toss',
    ]);

    // 2. into-bucket-grouped (idempotent merge)
    const bucketId = combined.createdBucketIds[0];
    const mergedAgain = applyGatheredConceptsToPlaybook(combined.plan, {
      mode: 'into-bucket-grouped',
      targetBucketId: bucketId,
      groups: groupPayload,
    });
    expect(mergedAgain.addedPlayCount).toBe(0);

    // 3. into-bucket-combined
    const mergedSingle = applyGatheredConceptsToPlaybook(combined.plan, {
      mode: 'into-bucket-combined',
      targetBucketId: bucketId,
      combinedGroupName: 'All Perimeter',
      groups: groupPayload,
    });
    expect(mergedSingle.plan.phases[0].sections.at(-1)?.name).toBe('All Perimeter');
    expect(mergedSingle.plan.phases[0].sections.at(-1)?.playIds).toHaveLength(4);

    // 4. new-buckets-per-concept
    const separate = applyGatheredConceptsToPlaybook(base, {
      mode: 'new-buckets-per-concept',
      bucketCategory: 'Run',
      groups: groupPayload,
    });
    expect(separate.createdBucketIds).toHaveLength(3);
    expect(separate.plan.phases.map((p) => p.name)).toEqual(['Stretch', 'Jet', 'Toss']);

    // Formation diagrams auto-add
    const withDiagrams = addFormationDiagramsToPlaybook(combined.plan, plays);
    expect(withDiagrams.addedCount).toBe(1);
    expect(withDiagrams.plan.phases[0].name).toBe('Base Formations');

    // Sync unsynced plays for conceptFilter group
    const extraBunchStretch = makePlay({
      id: 'bunch-stretch',
      name: 'Bunch Stretch',
      formationName: 'Bunch',
      conceptTags: ['Stretch'],
    });
    const stretchSection = combined.plan.phases[0].sections[0];
    expect(
      countUnsyncedPlaysForGroup(
        stretchSection,
        [...plays, extraBunchStretch],
        ['Trips', 'Twins', 'Bunch'],
      ),
    ).toBe(1);

    const synced = syncConceptGroupFromLibrary(combined.plan, {
      bucketId,
      sectionId: stretchSection.id,
      plays: [...plays, extraBunchStretch],
    });
    expect(synced.addedCount).toBe(1);
    expect(synced.plan.phases[0].sections[0].playIds).toContain('bunch-stretch');

    // Matrix check (Trips Right maps cleanly to Trips row without duplicate row)
    const playsById = Object.fromEntries(
      [...plays, extraBunchStretch].map((p) => [p.id, p]),
    );
    const matrix = buildFormationConceptMatrix(synced.plan, playsById);
    expect(matrix.formations).toEqual(['Trips', 'Twins', 'Bunch']);
    const tripsStretchCell = matrix.getPlaysForGroupCell(
      'Trips',
      bucketId,
      stretchSection.id,
    );
    expect(tripsStretchCell.map((p) => p.id)).toEqual(['trips-stretch']);
    const tripsBucketCell = matrix.getPlaysForBucketCell('Trips', bucketId);
    expect(tripsBucketCell.map((p) => p.id)).toEqual(['trips-stretch', 'trips-jet']);
  });

  it('computes stats and generates synced bucket and full-playbook install manifests', () => {
    const play1 = createNewPlay();
    play1.id = 'play-1';
    play1.metadata.name = '3x2 Spread';
    const play2 = createNewPlay();
    play2.id = 'play-2';
    play2.metadata.name = 'Inside Zone';
    const playsById = { [play1.id]: play1, [play2.id]: play2 };

    let plan = createNewPlaybookPlan({ title: 'Varsity Playbook', phaseCount: 2 });
    const phase1 = plan.phases[0];
    const phase2 = plan.phases[1];
    plan = addPlaysToPlaybookSection(
      plan,
      phase1.id,
      phase1.sections.find((s) => s.name === 'Formations')!.id,
      ['play-1'],
    );
    plan = addPlaysToPlaybookSection(
      plan,
      phase2.id,
      phase2.sections.find((s) => s.name === 'Run')!.id,
      ['play-2', 'missing-play'],
    );

    const stats = getPlaybookStats(plan, playsById);
    expect(stats.totalScheduledPlays).toBe(2);
    expect(stats.uniquePlayCount).toBe(2);
    expect(stats.playScheduleMap['play-1']).toEqual(['Install 1']);
    expect(stats.playScheduleMap['play-2']).toEqual(['Install 2']);

    const phaseManifest = generateInstallManifestFromPhase({
      plan,
      phase: plan.phases[0],
      playsById,
    });
    expect(phaseManifest.slides.map((s) => s.type)).toEqual([
      'cover',
      'section-divider',
      'play-card',
    ]);

    const synced = generateInstallManifestFromPhase({
      plan,
      phase: plan.phases[0],
      playsById,
      existingManifest: { ...phaseManifest, presentationId: 'slides-123' },
    });
    expect(synced.id).toBe(phaseManifest.id);
    expect(synced.presentationId).toBe('slides-123');

    const fullManifest = generateInstallManifestFromPlaybook({ plan, playsById });
    expect(fullManifest.slides).toHaveLength(7);
  });
});
