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
  buildSlidesForPlaybookSection,
  chunkPlayIdsForSlideSizes,
  collectAvailableFormations,
  collectUnlockedCombinedFormations,
  countUnsyncedPlaysForGroup,
  createNewPlaybookPlan,
  describeGroupSlidePlan,
  gatherConceptVariations,
  generateInstallManifestFromPhase,
  generateInstallManifestFromPlaybook,
  getPlayRequiredFormations,
  getPlaybookStats,
  inferCategoryForSectionName,
  movePlayBetweenSections,
  playMatchesConcept,
  playMatchesFormation,
  playMatchesSelectedFormations,
  reorderPlaybookPhases,
  reorderPlaysInSection,
  setSectionNotes,
  setSectionSlideTemplate,
  splitFormationComponents,
  splitSectionToMatchSlideTemplate,
  stripDirectionalSuffix,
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
      formationTags: ['Trips'],
    });
    expect(playMatchesFormation(tripsRight, 'Trips')).toBe(true);
    expect(playMatchesFormation(tripsRight, 'Trips Right')).toBe(true);
    expect(playMatchesFormation(tripsRight, 'Trips Left')).toBe(false);
    expect(playMatchesFormation(tripsRight, 'Twins')).toBe(false);
  });

  it('applies exclusionary compositional formation rules for base & combined formations', () => {
    expect(stripDirectionalSuffix('King Right')).toBe('King');
    expect(stripDirectionalSuffix('King-Bunch Left')).toBe('King-Bunch');
    expect(splitFormationComponents('King-Bunch Left')).toEqual(['King', 'Bunch']);

    // formationTags takes precedence over untouched default formationName ("3x2 Spread")
    const kingPlay = makePlay({
      id: 'k1',
      name: 'King Stretch',
      formationName: '3x2 Spread',
      formationTags: ['King'],
      conceptTags: ['Stretch'],
    });
    const kingRightPlay = makePlay({
      id: 'k2',
      name: 'King Right Stretch',
      formationName: 'King Right',
      formationTags: ['King'],
      conceptTags: ['Stretch'],
    });
    const bunchPlay = makePlay({
      id: 'b1',
      name: 'Bunch Stretch',
      formationName: '3x2 Spread',
      formationTags: ['Bunch'],
      conceptTags: ['Stretch'],
    });
    const kingBunchPlay = makePlay({
      id: 'kb1',
      name: 'King-Bunch Stretch',
      formationName: '3x2 Spread',
      formationTags: ['King', 'Bunch'],
      conceptTags: ['Stretch'],
    });
    const bunchKingPlay = makePlay({
      id: 'bk1',
      name: 'Bunch-King Toss',
      formationName: '3x2 Spread',
      formationTags: ['Bunch', 'King'],
      conceptTags: ['Toss'],
    });
    const kingOpenPlay = makePlay({
      id: 'ko1',
      name: 'King-Open Stretch',
      formationName: '3x2 Spread',
      formationTags: ['King', 'Open'],
      conceptTags: ['Stretch'],
    });
    const openPlay = makePlay({
      id: 'o1',
      name: 'Open Stretch',
      formationName: '3x2 Spread',
      formationTags: ['Open'],
      conceptTags: ['Stretch'],
    });

    // Formation-category diagrams named with hyphens (no tags)
    const kingDiagram = makePlay({
      id: 'fd-k',
      name: 'King',
      formationName: 'King',
      category: 'Formation',
    });
    const bunchDiagram = makePlay({
      id: 'fd-b',
      name: 'Bunch',
      formationName: 'Bunch',
      category: 'Formation',
    });
    const kingBunchDiagram = makePlay({
      id: 'fd-kb',
      name: 'King-Bunch Left',
      formationName: '3x2 Spread',
      category: 'Formation',
    });
    const kingOpenDiagram = makePlay({
      id: 'fd-ko',
      name: 'King-Open',
      formationName: '3x2 Spread',
      category: 'Formation',
    });

    const allPlays = [
      kingPlay,
      kingRightPlay,
      bunchPlay,
      kingBunchPlay,
      bunchKingPlay,
      kingOpenPlay,
      openPlay,
      kingDiagram,
      bunchDiagram,
      kingBunchDiagram,
      kingOpenDiagram,
    ];

    expect(getPlayRequiredFormations(kingPlay)).toEqual(['King']);
    expect(getPlayRequiredFormations(kingBunchPlay)).toEqual(['King', 'Bunch']);
    expect(getPlayRequiredFormations(kingBunchDiagram)).toEqual(['King', 'Bunch']);
    expect(getPlayRequiredFormations(kingOpenDiagram)).toEqual(['King', 'Open']);

    // Exclusionary subset eligibility when installing King + Bunch
    expect(playMatchesSelectedFormations(kingPlay, ['King', 'Bunch'])).toBe(true);
    expect(playMatchesSelectedFormations(kingRightPlay, ['King', 'Bunch'])).toBe(true);
    expect(playMatchesSelectedFormations(bunchPlay, ['King', 'Bunch'])).toBe(true);
    expect(playMatchesSelectedFormations(kingBunchPlay, ['King', 'Bunch'])).toBe(true);
    expect(playMatchesSelectedFormations(bunchKingPlay, ['King', 'Bunch'])).toBe(true);
    expect(playMatchesSelectedFormations(kingOpenPlay, ['King', 'Bunch'])).toBe(false);
    expect(playMatchesSelectedFormations(openPlay, ['King', 'Bunch'])).toBe(false);

    // Only King installed excludes King-Bunch too
    expect(playMatchesSelectedFormations(kingBunchPlay, ['King'])).toBe(false);

    // Base formation picker lists ONLY base formations (not King-Bunch or King-Open)
    const availableBases = collectAvailableFormations(allPlays);
    expect(availableBases.map((f) => f.label).sort()).toEqual(['Bunch', 'King', 'Open']);

    // Unlocked combos shows King-Bunch only (not King-Open)
    const unlocked = collectUnlockedCombinedFormations(allPlays, ['King', 'Bunch']);
    expect(unlocked.map((c) => c.label)).toEqual(['King-Bunch']);
    expect(unlocked[0].playCount).toBe(3);

    // Gather concepts pulls base formations first, then King-Bunch, excluding King-Open & Open
    const gathered = gatherConceptVariations({
      plays: allPlays,
      formations: ['King', 'Bunch'],
      concepts: ['Stretch'],
    });
    expect(gathered.groups[0].plays.map((p) => p.id)).toEqual([
      'k2',
      'k1',
      'b1',
      'kb1',
    ]);

    // Formation diagrams add King, Bunch, and King-Bunch, excluding King-Open
    const basePlan = createNewPlaybookPlan({
      title: 'King & Bunch Playbook',
      selectedFormations: ['King', 'Bunch'],
      starterPreset: 'empty',
    });
    const withDiagrams = addFormationDiagramsToPlaybook(basePlan, allPlays);
    expect(withDiagrams.addedCount).toBe(3);
    const addedDiagramIds = withDiagrams.plan.phases[0].sections[0].playIds;
    expect(addedDiagramIds).toEqual(['fd-k', 'fd-b', 'fd-kb']);
    expect(addedDiagramIds).not.toContain('fd-ko');

    // Matrix shows 3 distinct rows (King, Bunch, King-Bunch) without duplicating combos into base rows
    const withConcepts = addSectionToPhase(
      withDiagrams.plan,
      withDiagrams.plan.phases[0].id,
      'Stretch',
      'Stretch',
    );
    const stretchSecId = withConcepts.phases[0].sections[1].id;
    const populated = addPlaysToPlaybookSection(
      withConcepts,
      withConcepts.phases[0].id,
      stretchSecId,
      ['k1', 'b1', 'kb1', 'bk1'],
    );
    const playsById = Object.fromEntries(allPlays.map((p) => [p.id, p]));
    const matrix = buildFormationConceptMatrix(populated, playsById);
    expect(matrix.formations).toEqual(['King', 'Bunch', 'King-Bunch']);
    expect(
      matrix.getPlaysForGroupCell('King', populated.phases[0].id, stretchSecId).map((p) => p.id),
    ).toEqual(['k1']);
    expect(
      matrix.getPlaysForGroupCell('Bunch', populated.phases[0].id, stretchSecId).map((p) => p.id),
    ).toEqual(['b1']);
    expect(
      matrix
        .getPlaysForGroupCell('King-Bunch', populated.phases[0].id, stretchSecId)
        .map((p) => p.id),
    ).toEqual(['kb1', 'bk1']);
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
      makePlay({ id: 'form-trips', name: 'Trips Base', formationName: 'Trips Right', formationTags: ['Trips'], category: 'Formation' }),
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
    // Stretch originally got play-comparison (2 slots); syncing a 3rd play splits it into 2+1 slides
    expect(matrix.totalSlides).toBe(4);
    expect(matrix.buckets[0].slideCount).toBe(4);
    expect(matrix.buckets[0].groups[0].slidePlan.status).toBe('splits');
    expect(matrix.buckets[0].groups[0].slidePlan.slideChunks).toEqual([2, 1]);
    expect(matrix.getFormationPlayCount('Trips')).toBe(2);
    expect(matrix.getFormationPlayCount('Twins')).toBe(1);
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

  it('partitions play counts into supported slide template sizes (1, 2, 3, 4, 6) and describes group plans', () => {
    const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
    expect(chunkPlayIdsForSlideSizes(ids(0)).map((c) => c.length)).toEqual([]);
    expect(chunkPlayIdsForSlideSizes(ids(1)).map((c) => c.length)).toEqual([1]);
    expect(chunkPlayIdsForSlideSizes(ids(2)).map((c) => c.length)).toEqual([2]);
    expect(chunkPlayIdsForSlideSizes(ids(3)).map((c) => c.length)).toEqual([3]);
    expect(chunkPlayIdsForSlideSizes(ids(4)).map((c) => c.length)).toEqual([4]);
    expect(chunkPlayIdsForSlideSizes(ids(5)).map((c) => c.length)).toEqual([3, 2]);
    expect(chunkPlayIdsForSlideSizes(ids(6)).map((c) => c.length)).toEqual([6]);
    expect(chunkPlayIdsForSlideSizes(ids(7)).map((c) => c.length)).toEqual([4, 3]);
    expect(chunkPlayIdsForSlideSizes(ids(8)).map((c) => c.length)).toEqual([4, 4]);
    expect(chunkPlayIdsForSlideSizes(ids(9)).map((c) => c.length)).toEqual([6, 3]);
    expect(chunkPlayIdsForSlideSizes(ids(10)).map((c) => c.length)).toEqual([6, 4]);
    expect(chunkPlayIdsForSlideSizes(ids(11)).map((c) => c.length)).toEqual([6, 3, 2]);
    expect(chunkPlayIdsForSlideSizes(ids(12)).map((c) => c.length)).toEqual([6, 6]);

    // Fixed capacity chunking
    expect(chunkPlayIdsForSlideSizes(ids(6), 3).map((c) => c.length)).toEqual([3, 3]);
    expect(chunkPlayIdsForSlideSizes(ids(5), 4).map((c) => c.length)).toEqual([4, 1]);

    expect(
      describeGroupSlidePlan({ id: 's1', name: 'Stretch', playIds: [] }, 0).status,
    ).toBe('empty');
    expect(
      describeGroupSlidePlan(
        { id: 's2', name: 'Stretch', slideTemplate: 'triple-diagram-notes', playIds: ids(3) },
        3,
      ).status,
    ).toBe('exact');
    expect(
      describeGroupSlidePlan(
        { id: 's3', name: 'Stretch', slideTemplate: 'triple-diagram-notes', playIds: ids(2) },
        2,
      ).status,
    ).toBe('under');
    const fivePlan = describeGroupSlidePlan(
      { id: 's4', name: 'Stretch', playIds: ids(5) },
      5,
    );
    expect(fivePlan.status).toBe('splits');
    expect(fivePlan.canSplitGroup).toBe(true);
    expect(fivePlan.slideChunks).toEqual([3, 2]);
  });

  it('splits oversized groups and auto-splits gathered concepts to match slide capacities', () => {
    let plan = createNewPlaybookPlan({ title: 'Templates', starterPreset: 'single-bucket' });
    const bucketId = plan.phases[0].id;
    plan = addSectionToPhase(plan, bucketId, 'Stretch', 'Stretch');
    const secId = plan.phases[0].sections[0].id;
    plan = addPlaysToPlaybookSection(plan, bucketId, secId, [
      'p1',
      'p2',
      'p3',
      'p4',
      'p5',
    ]);

    // Auto split 5 -> 3 (triple-diagram-notes) + 2 (play-comparison)
    const splitAuto = splitSectionToMatchSlideTemplate(plan, bucketId, secId);
    expect(splitAuto.phases[0].sections.map((s) => s.name)).toEqual([
      'Stretch (1/2)',
      'Stretch (2/2)',
    ]);
    expect(splitAuto.phases[0].sections.map((s) => s.slideTemplate)).toEqual([
      'triple-diagram-notes',
      'play-comparison',
    ]);
    expect(splitAuto.phases[0].sections.map((s) => s.playIds.length)).toEqual([3, 2]);

    // Re-split does not double-append suffix; fixed 3-diagram template splits 6 -> 3 + 3
    let sixPlan = setSectionSlideTemplate(plan, bucketId, secId, 'triple-diagram-notes');
    sixPlan = addPlaysToPlaybookSection(sixPlan, bucketId, secId, ['p6']);
    const splitSix = splitSectionToMatchSlideTemplate(sixPlan, bucketId, secId);
    expect(splitSix.phases[0].sections.map((s) => s.playIds.length)).toEqual([3, 3]);
    expect(splitSix.phases[0].sections.map((s) => s.slideTemplate)).toEqual([
      'triple-diagram-notes',
      'triple-diagram-notes',
    ]);

    // Gather concepts with auto-split enabled
    const gathered5 = applyGatheredConceptsToPlaybook(
      createNewPlaybookPlan({ title: 'Gather Split', starterPreset: 'empty' }),
      {
        mode: 'new-combined-bucket',
        bucketName: 'Run Series',
        autoSplitToTemplates: true,
        groups: [{ concept: 'Stretch', playIds: ['p1', 'p2', 'p3', 'p4', 'p5'] }],
      },
    );
    expect(gathered5.plan.phases[0].sections.map((s) => s.name)).toEqual([
      'Stretch (1/2)',
      'Stretch (2/2)',
    ]);
    expect(gathered5.plan.phases[0].sections.map((s) => s.playIds.length)).toEqual([3, 2]);

    // Gather concepts with fixed triple-diagram-notes on 6 plays -> 3 + 3
    const gathered6 = applyGatheredConceptsToPlaybook(
      createNewPlaybookPlan({ title: 'Gather Fixed', starterPreset: 'empty' }),
      {
        mode: 'new-combined-bucket',
        bucketName: 'Run Series',
        slideTemplate: 'triple-diagram-notes',
        autoSplitToTemplates: true,
        groups: [{ concept: 'Jet', playIds: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'] }],
      },
    );
    expect(gathered6.plan.phases[0].sections.map((s) => s.playIds.length)).toEqual([3, 3]);
    expect(gathered6.plan.phases[0].sections.every((s) => s.slideTemplate === 'triple-diagram-notes')).toBe(true);
  });

  it('emits unified slide templates (1, 2, 3, 4, 6) with formation captions and notes', () => {
    const plays = ['Trips', 'Twins', 'Bunch', 'Empty', 'Ace', 'Pistol'].map((fmt, idx) =>
      makePlay({
        id: `u${idx + 1}`,
        name: `${fmt} Stretch`,
        formationName: fmt,
        conceptTags: ['Stretch'],
      }),
    );
    const playsById = Object.fromEntries(plays.map((p) => [p.id, p]));
    let plan = createNewPlaybookPlan({ title: 'Unified Slides', starterPreset: 'single-bucket' });
    const bucket = plan.phases[0];

    // 1 play -> play-card, diagram-notes, diagram-spotlight
    const s1Card = buildSlidesForPlaybookSection({
      bucket,
      section: { id: 's1', name: 'Single', playIds: ['u1'], notes: 'Edge track' },
      playsById,
    });
    expect(s1Card).toHaveLength(1);
    expect(s1Card[0].type).toBe('play-card');

    const s1Notes = buildSlidesForPlaybookSection({
      bucket,
      section: { id: 's1n', name: 'Single Notes', slideTemplate: 'diagram-notes', playIds: ['u1'], notes: 'Hit C gap' },
      playsById,
    });
    expect(s1Notes[0].type).toBe('diagram-notes');
    if (s1Notes[0].type === 'diagram-notes') {
      expect(s1Notes[0].bodyText).toBe('Hit C gap');
    }

    const s1Spot = buildSlidesForPlaybookSection({
      bucket,
      section: { id: 's1s', name: 'Spotlight', slideTemplate: 'diagram-spotlight', playIds: ['u1'], notes: 'Key rule' },
      playsById,
    });
    expect(s1Spot[0].type).toBe('diagram-spotlight');

    // 2 plays -> play-comparison & dual-diagram-notes
    const s2Comp = buildSlidesForPlaybookSection({
      bucket,
      section: { id: 's2', name: 'Compare', playIds: ['u1', 'u2'], notes: 'Same block rule' },
      playsById,
    });
    expect(s2Comp[0].type).toBe('play-comparison');
    if (s2Comp[0].type === 'play-comparison') {
      expect(s2Comp[0].leftCaption).toBe('Trips');
      expect(s2Comp[0].rightCaption).toBe('Twins');
      expect(s2Comp[0].comparisonNotes).toBe('Same block rule');
    }

    const s2Dual = buildSlidesForPlaybookSection({
      bucket,
      section: { id: 's2d', name: 'Dual', slideTemplate: 'dual-diagram-notes', playIds: ['u1', 'u2'], notes: 'Stacked notes' },
      playsById,
    });
    expect(s2Dual[0].type).toBe('dual-diagram-notes');

    // 3 plays -> triple-diagram-notes
    plan = addSectionToPhase(plan, bucket.id, 'Triple Stretch');
    const sec3Id = plan.phases[0].sections[0].id;
    plan = addPlaysToPlaybookSection(plan, bucket.id, sec3Id, ['u1', 'u2', 'u3']);
    plan = setSectionNotes(plan, bucket.id, sec3Id, 'All 3 run outside zone');
    const s3 = buildSlidesForPlaybookSection({
      bucket: plan.phases[0],
      section: plan.phases[0].sections[0],
      playsById,
    });
    expect(s3).toHaveLength(1);
    expect(s3[0].type).toBe('triple-diagram-notes');
    if (s3[0].type === 'triple-diagram-notes') {
      expect(s3[0].slots.map((slot) => slot.caption)).toEqual(['Trips', 'Twins', 'Bunch']);
      expect(s3[0].bodyText).toBe('All 3 run outside zone');
    }

    // 4 plays -> play-grid 2x2
    const s4 = buildSlidesForPlaybookSection({
      bucket,
      section: { id: 's4', name: 'Four Pack', playIds: ['u1', 'u2', 'u3', 'u4'], notes: '2x2 notes' },
      playsById,
    });
    expect(s4[0].type).toBe('play-grid');
    if (s4[0].type === 'play-grid') {
      expect(s4[0].gridLayout).toBe('2x2');
      expect(s4[0].cardBadgeOverrides).toEqual({
        u1: 'Trips',
        u2: 'Twins',
        u3: 'Bunch',
        u4: 'Empty',
      });
      expect(s4[0].notesText).toBe('2x2 notes');
    }

    // 6 plays -> play-grid 3x2
    const s6 = buildSlidesForPlaybookSection({
      bucket,
      section: {
        id: 's6',
        name: 'Six Pack',
        playIds: ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'],
      },
      playsById,
    });
    expect(s6[0].type).toBe('play-grid');
    if (s6[0].type === 'play-grid') {
      expect(s6[0].gridLayout).toBe('3x2');
      expect(Object.keys(s6[0].cardBadgeOverrides ?? {})).toHaveLength(6);
    }

    // Verify manifest uses unified slide template instead of flat 1-play cards
    const manifest = generateInstallManifestFromPhase({
      plan,
      phase: plan.phases[0],
      playsById,
    });
    expect(manifest.slides.map((s) => s.type)).toEqual([
      'cover',
      'section-divider',
      'triple-diagram-notes',
    ]);
  });
});
